import { inngest } from "./client";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendDraft, sendEmail, checkForReplies } from "@/lib/gmail/client";
import { checkEmailSafety } from "@/lib/security/email-safety";
import { checkRateLimit, RATE_LIMITS } from "@/lib/security/rate-limiter";
import { isWeekend, nextMonday, setHours, setMinutes } from "date-fns";
import type { User, UserPreferences } from "@/types/database";

function isDraftNotFoundError(error: unknown): boolean {
  const err = error as {
    code?: number;
    status?: number;
    message?: string;
    errors?: Array<{ reason?: string; message?: string }>;
    response?: {
      status?: number;
      data?: {
        error?: {
          errors?: Array<{ reason?: string; message?: string }>;
          message?: string;
        };
      };
    };
  };

  const statusCode = err.code ?? err.status ?? err.response?.status;
  const baseMessage = (err.message || "").toLowerCase();
  const apiMessage = (err.response?.data?.error?.message || "").toLowerCase();
  const reasons = [
    ...(err.errors || []),
    ...(err.response?.data?.error?.errors || []),
  ]
    .map((item) => `${item.reason || ""} ${item.message || ""}`.toLowerCase())
    .join(" ");

  const combined = `${baseMessage} ${apiMessage} ${reasons}`;
  const mentionsDraft = combined.includes("draft");
  const notFoundLike =
    combined.includes("not found") ||
    combined.includes("notfound") ||
    combined.includes("invalid draft");

  return mentionsDraft && (statusCode === 404 || notFoundLike);
}

// Send pre-approved follow-up emails
export const sendScheduledFollowUps = inngest.createFunction(
  { id: "send-scheduled-followups", name: "Send Scheduled Follow-ups" },
  { cron: "*/10 * * * *" }, // Run every 10 minutes
  async ({ step }) => {
    // Find approved emails that are due to be sent
    const emailsToSend = await step.run("find-due-emails", async () => {
      const now = new Date().toISOString();

      const { data, error } = await supabaseAdmin
        .from("emails")
        .select(`
          *,
          sequence:sequences(*),
          contact:contacts(*)
        `)
        .eq("status", "approved")
        .lte("scheduled_send_at", now)
        .order("scheduled_send_at", { ascending: true })
        .order("step_number", { ascending: true });

      if (error) {
        console.error("Error fetching scheduled emails:", error);
        return [];
      }

      return data || [];
    });

    let sent = 0;
    let skipped = 0;

    for (const email of emailsToSend) {
      const result = await step.run(`process-email-${email.id}`, async () => {
        // Check if sequence is still active
        if (email.sequence.status !== "active") {
          return { action: "skip", reason: "sequence_not_active" };
        }

        // Weekend guard: reschedule to Monday instead of sending on weekends
        // Skip for test mode (follow_up_delay_days === 0) so test sequences send immediately
        const now = new Date();
        if (isWeekend(now) && email.sequence.follow_up_delay_days !== 0) {
          const hour = new Date(email.scheduled_send_at).getHours();
          const minute = new Date(email.scheduled_send_at).getMinutes();
          let mondayDate = nextMonday(now);
          mondayDate = setHours(mondayDate, hour ?? 9);
          mondayDate = setMinutes(mondayDate, minute ?? 0);
          mondayDate.setSeconds(0, 0);

          await supabaseAdmin
            .from("emails")
            .update({ scheduled_send_at: mondayDate.toISOString() })
            .eq("id", email.id);

          return { action: "skip", reason: "rescheduled_to_monday" };
        }

        // Get user
        const { data: user } = await supabaseAdmin
          .from("users")
          .select("*")
          .eq("id", email.user_id)
          .single();

        if (!user || !user.google_access_token) {
          return { action: "skip", reason: "no_gmail_connection" };
        }

        // Check for reply before sending
        if (email.gmail_thread_id) {
          try {
            // Get the last sent email in this sequence to check for replies after it
            const { data: lastSentEmail } = await supabaseAdmin
              .from("emails")
              .select("gmail_message_id")
              .eq("sequence_id", email.sequence_id)
              .eq("status", "sent")
              .order("step_number", { ascending: false })
              .limit(1)
              .single();

            if (lastSentEmail?.gmail_message_id) {
              const hasReply = await checkForReplies(
                user as User,
                email.gmail_thread_id,
                lastSentEmail.gmail_message_id
              );

              if (hasReply) {
                // Reply detected! Stop the sequence
                await supabaseAdmin
                  .from("sequences")
                  .update({ status: "completed" })
                  .eq("id", email.sequence_id);

                await supabaseAdmin
                  .from("contacts")
                  .update({ status: "replied" })
                  .eq("id", email.contact_id);

                // Mark all pending emails as cancelled
                await supabaseAdmin
                  .from("emails")
                  .update({ status: "reply_detected" })
                  .eq("sequence_id", email.sequence_id)
                  .eq("status", "approved");

                return { action: "skip", reason: "reply_detected" };
              }
            }
          } catch (error) {
            console.error("Error checking for replies:", error);
            // Continue with sending if reply check fails
          }
        }

        const rescheduleByMs = async (delayMs: number, reason: string) => {
          const nextAttempt = new Date(Date.now() + Math.max(delayMs, 30_000));
          await supabaseAdmin
            .from("emails")
            .update({ scheduled_send_at: nextAttempt.toISOString() })
            .eq("id", email.id);
          return { action: "skip", reason };
        };

        // Re-apply the same send guardrails as interactive send endpoints.
        const hourlyLimit = await checkRateLimit(user.id, RATE_LIMITS.EMAIL_SEND_HOURLY);
        if (!hourlyLimit.allowed) {
          return rescheduleByMs(
            hourlyLimit.retryAfterMs || 60 * 60 * 1000,
            hourlyLimit.reason === "backend_error" ? "rate_limiter_unavailable" : "hourly_limit_reached"
          );
        }

        const dailyLimit = await checkRateLimit(user.id, RATE_LIMITS.EMAIL_SEND_DAILY);
        if (!dailyLimit.allowed) {
          return rescheduleByMs(
            dailyLimit.retryAfterMs || 24 * 60 * 60 * 1000,
            dailyLimit.reason === "backend_error" ? "rate_limiter_unavailable" : "daily_limit_reached"
          );
        }

        const safetyCheck = await checkEmailSafety(
          user.id,
          email.contact.email,
          email.contact_id
        );
        if (!safetyCheck.canSend) {
          const retryAfterMs = safetyCheck.reason?.includes("few seconds")
            ? 30_000
            : 5 * 60 * 1000;
          return rescheduleByMs(retryAfterMs, "email_safety_guard");
        }

        // SECURITY: Do not log email body content. Only log metadata (IDs, step numbers, status).
        // Send the email
        try {
          const preferences = user.preferences as UserPreferences | null;
          const signature = preferences?.email_signature;
          const storedBody = (email.body_final || email.body_draft || "").trim();
          const sendAttemptAt = new Date();

          // Claim the email before any send call to prevent duplicate sends
          // across overlapping cron runs.
          const { data: claimedEmail, error: claimError } = await supabaseAdmin
            .from("emails")
            .update({ status: "generating" })
            .eq("id", email.id)
            .eq("status", "approved")
            .select("id")
            .maybeSingle();

          if (claimError) {
            console.error("Failed to claim approved email for send:", {
              emailId: email.id,
              error: claimError,
            });
            return { action: "skip", reason: "claim_failed" };
          }

          if (!claimedEmail) {
            return { action: "skip", reason: "already_claimed" };
          }

          if (!email.gmail_draft_id && !storedBody) {
            console.error("Approved follow-up is missing both gmail_draft_id and stored body", {
              emailId: email.id,
              sequenceId: email.sequence_id,
            });
            await supabaseAdmin
              .from("emails")
              .update({ status: "failed" })
              .eq("id", email.id)
              .eq("status", "generating");
            return { action: "skip", reason: "missing_message_content" };
          }

          // Look up the previous sent email's gmail_message_id for In-Reply-To header
          let inReplyToMessageId: string | undefined;
          if (email.gmail_thread_id) {
            const { data: prevEmail } = await supabaseAdmin
              .from("emails")
              .select("gmail_message_id")
              .eq("sequence_id", email.sequence_id)
              .eq("status", "sent")
              .lt("step_number", email.step_number)
              .order("step_number", { ascending: false })
              .limit(1)
              .single();

            if (prevEmail?.gmail_message_id) {
              inReplyToMessageId = prevEmail.gmail_message_id;
            }
          }

          const result = email.gmail_draft_id
            ? await sendDraft(user as User, email.gmail_draft_id)
            : await sendEmail(user as User, {
                to: email.contact.email,
                subject: email.subject,
                body: storedBody,
                signature,
                threadId: email.gmail_thread_id,
                inReplyToMessageId,
              });

          // Persist "sent" first. If this fails after a successful Gmail send,
          // keep it out of "approved" so cron cannot double-send it.
          const { data: sentRecord, error: sentUpdateError } = await supabaseAdmin
            .from("emails")
            .update({
              status: "sent",
              actual_sent_at: sendAttemptAt.toISOString(),
              gmail_message_id: result.messageId,
              gmail_thread_id: result.threadId,
            })
            .eq("id", email.id)
            .eq("status", "generating")
            .select("id")
            .maybeSingle();

          if (sentUpdateError || !sentRecord) {
            console.error("Gmail send succeeded but email status persistence failed:", {
              emailId: email.id,
              sequenceId: email.sequence_id,
              error: sentUpdateError || "row_not_updated",
            });
            return { action: "skip", reason: "post_send_persistence_failed" };
          }

          // Update sequence current step
          const { error: sequenceStepError } = await supabaseAdmin
            .from("sequences")
            .update({ current_step: email.step_number })
            .eq("id", email.sequence_id);
          if (sequenceStepError) {
            console.error("Failed to update sequence step after send:", {
              emailId: email.id,
              sequenceId: email.sequence_id,
              error: sequenceStepError,
            });
          }

          // Update contact status
          const { error: contactStatusError } = await supabaseAdmin
            .from("contacts")
            .update({ status: "follow_up_sent" })
            .eq("id", email.contact_id);
          if (contactStatusError) {
            console.error("Failed to update contact status after send:", {
              emailId: email.id,
              contactId: email.contact_id,
              error: contactStatusError,
            });
          }

          // Check if this was the last follow-up
          if (email.step_number >= email.sequence.max_follow_ups) {
            const { error: sequenceCompleteError } = await supabaseAdmin
              .from("sequences")
              .update({ status: "completed" })
              .eq("id", email.sequence_id);
            if (sequenceCompleteError) {
              console.error("Failed to complete sequence after final follow-up send:", {
                emailId: email.id,
                sequenceId: email.sequence_id,
                error: sequenceCompleteError,
              });
            }
          }

          return { action: "sent" };
        } catch (error) {
          const draftDeleted = email.gmail_draft_id && isDraftNotFoundError(error);
          if (draftDeleted) {
            const { error: markFailedError } = await supabaseAdmin
              .from("emails")
              .update({ status: "failed" })
              .eq("id", email.id)
              .eq("status", "generating");

            if (markFailedError) {
              console.error("Failed to mark email as failed after missing Gmail draft:", {
                emailId: email.id,
                sequenceId: email.sequence_id,
                error: markFailedError,
              });
            }

            return { action: "skip", reason: "gmail_draft_missing" };
          }

          const retryAt = new Date(Date.now() + 15 * 60 * 1000);
          const { error: requeueError } = await supabaseAdmin
            .from("emails")
            .update({
              status: "approved",
              scheduled_send_at: retryAt.toISOString(),
            })
            .eq("id", email.id)
            .eq("status", "generating");

          if (requeueError) {
            console.error("Failed to requeue email after send error:", {
              emailId: email.id,
              sequenceId: email.sequence_id,
              error: requeueError,
            });
          }

          console.error("Error sending email:", error);
          return { action: "skip", reason: "send_failed_requeued" };
        }
      });

      if (result.action === "sent") {
        sent++;
      } else {
        skipped++;
      }
    }

    return { processed: emailsToSend.length, sent, skipped };
  }
);

// Clean up expired rate limits and old audit logs
export const cleanupExpiredData = inngest.createFunction(
  { id: "cleanup-expired-data", name: "Cleanup Expired Data" },
  { cron: "0 3 * * *" }, // Daily at 3 AM UTC
  async ({ step }) => {
    await step.run("cleanup-old-data", async () => {
      // Uses existing Postgres function that deletes:
      // - rate_limits older than 1 day
      // - email_audit_log older than 90 days
      const { error } = await supabaseAdmin.rpc("cleanup_old_audit_logs");
      if (error) {
        console.error("Failed to cleanup expired data:", error);
        throw error;
      }
    });
  }
);

// Check for email replies (runs more frequently)
export const checkReplies = inngest.createFunction(
  { id: "check-replies", name: "Check for Replies" },
  { cron: "*/15 * * * *" }, // Run every 15 minutes
  async ({ step }) => {
    // Find active sequences to check for replies
    const sequences = await step.run("find-active-sequences", async () => {
      const { data, error } = await supabaseAdmin
        .from("sequences")
        .select(`
          *,
          emails(id, gmail_thread_id, gmail_message_id, status, step_number)
        `)
        .eq("status", "active");

      if (error) {
        console.error("Error fetching sequences:", error);
        return [];
      }

      return data || [];
    });

    let repliesFound = 0;

    for (const sequence of sequences) {
      const hasReply = await step.run(`check-sequence-${sequence.id}`, async () => {
        // Get the last sent email
        const sentEmails = sequence.emails
          .filter((e: { status: string }) => e.status === "sent")
          .sort((a: { step_number: number }, b: { step_number: number }) => b.step_number - a.step_number);

        if (sentEmails.length === 0) return false;

        const lastSentEmail = sentEmails[0];
        if (!lastSentEmail.gmail_thread_id || !lastSentEmail.gmail_message_id) {
          return false;
        }

        // Get user
        const { data: user } = await supabaseAdmin
          .from("users")
          .select("*")
          .eq("id", sequence.user_id)
          .single();

        if (!user || !user.google_access_token) return false;

        try {
          return await checkForReplies(
            user as User,
            lastSentEmail.gmail_thread_id,
            lastSentEmail.gmail_message_id
          );
        } catch (error) {
          console.error("Error checking replies:", error);
          return false;
        }
      });

      if (hasReply) {
        await step.run(`handle-reply-${sequence.id}`, async () => {
          // Update sequence
          await supabaseAdmin
            .from("sequences")
            .update({ status: "completed" })
            .eq("id", sequence.id);

          // Update contact
          await supabaseAdmin
            .from("contacts")
            .update({ status: "replied" })
            .eq("id", sequence.contact_id);

          // Cancel any pending approved emails
          await supabaseAdmin
            .from("emails")
            .update({ status: "reply_detected" })
            .eq("sequence_id", sequence.id)
            .eq("status", "approved");

          repliesFound++;
        });
      }
    }

    return { sequencesChecked: sequences.length, repliesFound };
  }
);

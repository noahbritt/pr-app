import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { createDraft, deleteDraft, sendEmail } from "@/lib/gmail/client";
import {
  checkEmailSafety,
  isValidEmail,
  logEmailAudit,
  sanitizeEmailContent,
} from "@/lib/security/email-safety";
import { isTokenDecryptionError } from "@/lib/security/token-encryption";
import { checkRateLimit, RATE_LIMITS } from "@/lib/security/rate-limiter";
import { z } from "zod";
import {
  addBusinessDays,
  addMinutes,
  isWeekend,
  nextMonday,
  setHours,
  setMinutes,
} from "date-fns";
import {
  isMinuteTestDelay,
  TEST_FOLLOW_UP_DELAY_MINUTES,
} from "@/lib/scheduling";
import type { UserPreferences } from "@/types/database";

const startSequenceSchema = z
  .object({
    contactId: z.string().uuid(),
    followUpDelayDays: z.number().int().min(0).max(30),
    maxFollowUps: z.number().int().min(1).max(5),
    emails: z.array(
      z.object({
        stepNumber: z.number().int().min(0),
        subject: z
          .string()
          .min(1)
          .max(500)
          .refine((value) => !/[\r\n]/.test(value), {
            message: "Subject cannot contain newlines",
          }),
        body: z.string().min(1).max(10000),
        scheduledSendAt: z.string().datetime().optional(),
      })
    ).min(1).max(6),
  })
  .superRefine((data, ctx) => {
    const stepNumbers = data.emails.map((email) => email.stepNumber);
    const uniqueSteps = new Set(stepNumbers);

    if (uniqueSteps.size !== stepNumbers.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Each email step number must be unique",
        path: ["emails"],
      });
    }

    const expectedSteps = Array.from({ length: data.maxFollowUps + 1 }, (_, i) => i);

    for (const step of stepNumbers) {
      if (step > data.maxFollowUps) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Step ${step} exceeds maxFollowUps (${data.maxFollowUps})`,
          path: ["emails"],
        });
      }
    }

    for (const expectedStep of expectedSteps) {
      if (!uniqueSteps.has(expectedStep)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Missing required email step ${expectedStep}`,
          path: ["emails"],
        });
      }
    }
  });

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if Gmail is connected
    if (!user.google_access_token) {
      return NextResponse.json(
        { error: "Gmail not connected. Please connect your Gmail account in Settings." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validationResult = startSequenceSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { contactId, followUpDelayDays, maxFollowUps, emails } = validationResult.data;

    // Anti-abuse send ceilings (hourly + daily). These are not pricing/plan limits.
    const hourlyLimit = await checkRateLimit(user.id, RATE_LIMITS.EMAIL_SEND_HOURLY);
    if (!hourlyLimit.allowed) {
      if (hourlyLimit.reason === "backend_error") {
        return NextResponse.json(
          { error: "Send guard temporarily unavailable. Please try again shortly." },
          { status: 503 }
        );
      }

      const retryAfter = Math.ceil((hourlyLimit.retryAfterMs || 3600000) / 1000);
      return NextResponse.json(
        { error: "Too many emails sent this hour. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const dailyLimit = await checkRateLimit(user.id, RATE_LIMITS.EMAIL_SEND_DAILY);
    if (!dailyLimit.allowed) {
      if (dailyLimit.reason === "backend_error") {
        return NextResponse.json(
          { error: "Send guard temporarily unavailable. Please try again shortly." },
          { status: 503 }
        );
      }

      const retryAfter = Math.ceil((dailyLimit.retryAfterMs || 86400000) / 1000);
      return NextResponse.json(
        { error: "Daily outbound email safety limit reached. Please try again tomorrow." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    // Verify contact belongs to user and has no active sequence
    const { data: contact, error: contactError } = await supabaseAdmin
      .from("contacts")
      .select("*, sequences(id, status)")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (contactError || !contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Check for existing active sequence
    const activeSequence = contact.sequences?.find(
      (s: { status: string }) => s.status === "active"
    );
    if (activeSequence) {
      return NextResponse.json(
        { error: "Contact already has an active sequence" },
        { status: 400 }
      );
    }

    // Send the initial email (step 0) immediately
    const initialEmail = emails.find((e) => e.stepNumber === 0);
    if (!initialEmail) {
      return NextResponse.json(
        { error: "Initial email is required" },
        { status: 400 }
      );
    }
    const followUpEmails = emails.filter((e) => e.stepNumber > 0);

    // Validate recipient email
    if (!isValidEmail(contact.email)) {
      return NextResponse.json(
        { error: "Invalid recipient email address" },
        { status: 400 }
      );
    }

    // Email safety checks
    const safetyCheck = await checkEmailSafety(user.id, contact.email, contact.id);
    if (!safetyCheck.canSend) {
      await logEmailAudit(user.id, "cancelled", {
        contactId,
        recipientEmail: contact.email,
        subject: initialEmail.subject,
        errorMessage: safetyCheck.reason,
      });
      return NextResponse.json(
        { error: safetyCheck.reason },
        { status: 429 }
      );
    }

    // Create the sequence only after all request-level validations pass.
    const { data: sequence, error: sequenceError } = await supabaseAdmin
      .from("sequences")
      .insert({
        user_id: user.id,
        contact_id: contactId,
        status: "active",
        follow_up_delay_days: followUpDelayDays,
        max_follow_ups: maxFollowUps,
        current_step: 0,
      })
      .select()
      .single();

    if (sequenceError || !sequence) {
      console.error("Error creating sequence:", sequenceError);
      return NextResponse.json(
        { error: "Failed to create sequence" },
        { status: 500 }
      );
    }

    // Get user preferences for signature
    const preferences = user.preferences as UserPreferences | null;
    const signature = preferences?.email_signature;

    // Log send attempt
    await logEmailAudit(user.id, "send_attempted", {
      contactId,
      recipientEmail: contact.email,
      subject: initialEmail.subject,
    });

    let gmailMessageId: string;
    let gmailThreadId: string;

    try {
      const result = await sendEmail(user, {
        to: contact.email,
        subject: initialEmail.subject,
        body: sanitizeEmailContent(initialEmail.body),
        signature,
      });
      gmailMessageId = result.messageId;
      gmailThreadId = result.threadId;

      // Log successful send
      await logEmailAudit(user.id, "send_success", {
        contactId,
        recipientEmail: contact.email,
        subject: initialEmail.subject,
      });
    } catch (gmailError) {
      console.error("Gmail API error:", gmailError);

      // Log failed send
      await logEmailAudit(user.id, "send_failed", {
        contactId,
        recipientEmail: contact.email,
        subject: initialEmail.subject,
        errorMessage: gmailError instanceof Error ? gmailError.message : "Unknown error",
      });

      // Delete the sequence since we couldn't send
      await supabaseAdmin
        .from("sequences")
        .delete()
        .eq("id", sequence.id)
        .eq("user_id", user.id);

      if (isTokenDecryptionError(gmailError)) {
        return NextResponse.json(
          { error: "Your Gmail connection needs to be reconnected in Settings." },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: "Failed to send email. Please check your Gmail connection." },
        { status: 500 }
      );
    }

    // Save the initial email as sent
    const { error: initialEmailPersistError } = await supabaseAdmin.from("emails").insert({
      sequence_id: sequence.id,
      contact_id: contactId,
      user_id: user.id,
      step_number: 0,
      subject: initialEmail.subject,
      body_draft: sanitizeEmailContent(initialEmail.body),
      body_final: null,
      status: "sent",
      actual_sent_at: new Date().toISOString(),
      gmail_message_id: gmailMessageId,
      gmail_thread_id: gmailThreadId,
    });

    if (initialEmailPersistError) {
      console.error("Initial email sent but failed to persist metadata:", {
        sequenceId: sequence.id,
        contactId,
        error: initialEmailPersistError,
      });

      await supabaseAdmin
        .from("sequences")
        .update({ status: "paused" })
        .eq("id", sequence.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error:
            "Initial email was sent, but CoffeePing could not save the send record. The sequence has been paused to prevent follow-up drift.",
          sequenceId: sequence.id,
          messageId: gmailMessageId,
          threadId: gmailThreadId,
        },
        { status: 500 }
      );
    }

    // Save follow-up emails as "approved" (ready to auto-send)
    let previousScheduledDate = new Date(); // initial email was just sent
    try {
      for (const email of followUpEmails) {
        let scheduledDate: Date;

        if (email.scheduledSendAt) {
          // Use client-provided date (computed with business days in user's timezone)
          scheduledDate = new Date(email.scheduledSendAt);
        } else if (isMinuteTestDelay(followUpDelayDays)) {
          scheduledDate = addMinutes(
            new Date(),
            email.stepNumber * TEST_FOLLOW_UP_DELAY_MINUTES
          );
          scheduledDate.setSeconds(0, 0);
        } else {
          // Fallback: server-side business day calculation
          scheduledDate = addBusinessDays(new Date(), followUpDelayDays * email.stepNumber);
          scheduledDate = setHours(scheduledDate, 9);
          scheduledDate = setMinutes(scheduledDate, 0);
          scheduledDate.setSeconds(0, 0);
        }

        // Weekend safety check: push to Monday if it lands on a weekend
        if (!isMinuteTestDelay(followUpDelayDays) && isWeekend(scheduledDate)) {
          const hour = scheduledDate.getHours();
          const minute = scheduledDate.getMinutes();
          scheduledDate = nextMonday(scheduledDate);
          scheduledDate = setHours(scheduledDate, hour);
          scheduledDate = setMinutes(scheduledDate, minute);
          scheduledDate.setSeconds(0, 0);
        }

        // Enforce ordering: each follow-up must be after the previous one
        if (scheduledDate <= previousScheduledDate) {
          scheduledDate = addMinutes(previousScheduledDate, isMinuteTestDelay(followUpDelayDays) ? TEST_FOLLOW_UP_DELAY_MINUTES : 60);
          scheduledDate.setSeconds(0, 0);
        }
        previousScheduledDate = scheduledDate;

        const draft = await createDraft(user, {
          to: contact.email,
          subject: email.subject,
          body: sanitizeEmailContent(email.body),
          signature,
          threadId: gmailThreadId,
          inReplyToMessageId: gmailMessageId,
        });

        const { error: insertError } = await supabaseAdmin.from("emails").insert({
          sequence_id: sequence.id,
          contact_id: contactId,
          user_id: user.id,
          step_number: email.stepNumber,
          subject: email.subject,
          body_draft: sanitizeEmailContent(email.body),
          body_final: null,
          status: "approved", // Pre-approved, ready to auto-send
          scheduled_send_at: scheduledDate.toISOString(),
          gmail_thread_id: gmailThreadId, // Use same thread
          gmail_draft_id: draft.draftId,
        });

        if (insertError) {
          try {
            await deleteDraft(user, draft.draftId);
          } catch (cleanupError) {
            console.error("Failed to cleanup orphaned Gmail draft:", cleanupError);
          }
          throw new Error("Failed to persist scheduled follow-up");
        }
      }
    } catch (followUpError) {
      console.error("Error scheduling follow-up drafts:", followUpError);
      await supabaseAdmin
        .from("sequences")
        .update({ status: "paused" })
        .eq("id", sequence.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error:
            "Initial email sent, but follow-up scheduling failed. Sequence was paused; please review and resume from Sequences.",
          sequenceId: sequence.id,
        },
        { status: 500 }
      );
    }

    // Update contact status
    await supabaseAdmin
      .from("contacts")
      .update({ status: "emailed" })
      .eq("id", contactId)
      .eq("user_id", user.id);

    return NextResponse.json({
      success: true,
      sequenceId: sequence.id,
      emailsSent: 1,
      emailsScheduled: followUpEmails.length,
    });
  } catch (error) {
    console.error("Error starting sequence:", error);
    return NextResponse.json(
      { error: "Failed to start sequence" },
      { status: 500 }
    );
  }
}

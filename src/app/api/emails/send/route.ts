import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { sendEmail } from "@/lib/gmail/client";
import {
  checkEmailSafety,
  isValidEmail,
  logEmailAudit,
  sanitizeEmailContent,
} from "@/lib/security/email-safety";
import { isTokenDecryptionError } from "@/lib/security/token-encryption";
import { checkRateLimit, RATE_LIMITS } from "@/lib/security/rate-limiter";
import { z } from "zod";
import type { UserPreferences } from "@/types/database";

const sendEmailSchema = z.object({
  contactId: z.string().uuid(),
  subject: z
    .string()
    .min(1, "Subject is required")
    .max(500)
    .refine((value) => !/[\r\n]/.test(value), {
      message: "Subject cannot contain newlines",
    }),
  body: z.string().min(1, "Email body is required").max(10000),
  stepNumber: z.number().int().min(0).default(0),
  sequenceId: z.string().uuid().optional(),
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
    const validationResult = sendEmailSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { contactId, subject, body: emailBody, stepNumber, sequenceId } = validationResult.data;
    const sanitizedBody = sanitizeEmailContent(emailBody);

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

    // Fetch contact
    const { data: contact, error: contactError } = await supabaseAdmin
      .from("contacts")
      .select("*")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (contactError || !contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Validate recipient email
    if (!isValidEmail(contact.email)) {
      return NextResponse.json(
        { error: "Invalid recipient email address" },
        { status: 400 }
      );
    }

    // Email safety checks (rate limiting + duplicate prevention)
    const safetyCheck = await checkEmailSafety(user.id, contact.email, contact.id);
    if (!safetyCheck.canSend) {
      await logEmailAudit(user.id, "cancelled", {
        contactId,
        recipientEmail: contact.email,
        subject,
        errorMessage: safetyCheck.reason,
      });
      return NextResponse.json(
        { error: safetyCheck.reason },
        { status: 429 }
      );
    }

    // Get user preferences for signature
    const preferences = user.preferences as UserPreferences | null;
    const signature = preferences?.email_signature;

    // Verify sequence ownership if sequenceId provided
    let currentSequenceId = sequenceId;
    if (currentSequenceId) {
      const { data: ownedSequence, error: seqError } = await supabaseAdmin
        .from("sequences")
        .select("id, contact_id")
        .eq("id", currentSequenceId)
        .eq("user_id", user.id)
        .single();

      if (seqError || !ownedSequence) {
        return NextResponse.json({ error: "Sequence not found" }, { status: 404 });
      }

      if (ownedSequence.contact_id !== contactId) {
        return NextResponse.json(
          { error: "Sequence does not belong to this contact" },
          { status: 400 }
        );
      }
    }

    // Get or create sequence
    if (!currentSequenceId) {
      // Check for existing active sequence
      const { data: existingSequence } = await supabaseAdmin
        .from("sequences")
        .select("id")
        .eq("contact_id", contactId)
        .eq("user_id", user.id)
        .eq("status", "active")
        .single();

      if (existingSequence) {
        currentSequenceId = existingSequence.id;
      } else {
        // Create new sequence
        const { data: newSequence, error: sequenceError } = await supabaseAdmin
          .from("sequences")
          .insert({
            user_id: user.id,
            contact_id: contactId,
            status: "active",
            follow_up_delay_days: preferences?.default_follow_up_delay || 5,
            max_follow_ups: preferences?.max_follow_ups || 2,
            current_step: stepNumber,
          })
          .select()
          .single();

        if (sequenceError || !newSequence) {
          console.error("Error creating sequence:", sequenceError);
          return NextResponse.json(
            { error: "Failed to create sequence" },
            { status: 500 }
          );
        }
        currentSequenceId = newSequence.id;
      }
    }

    // Get previous thread ID if this is a follow-up
    let threadId: string | undefined;
    if (stepNumber > 0) {
      const { data: previousEmail } = await supabaseAdmin
        .from("emails")
        .select("gmail_thread_id")
        .eq("sequence_id", currentSequenceId)
        .eq("step_number", stepNumber - 1)
        .single();

      if (previousEmail?.gmail_thread_id) {
        threadId = previousEmail.gmail_thread_id;
      }
    }

    // SECURITY: Log metadata only — never log email body content.
    // Log send attempt
    await logEmailAudit(user.id, "send_attempted", {
      contactId,
      recipientEmail: contact.email,
      subject,
    });

    // Send the email via Gmail API
    let gmailMessageId: string;
    let gmailThreadId: string;

    try {
      const result = await sendEmail(user, {
        to: contact.email,
        subject,
        body: sanitizedBody,
        signature,
        threadId,
      });
      gmailMessageId = result.messageId;
      gmailThreadId = result.threadId;

      await logEmailAudit(user.id, "send_success", {
        contactId,
        recipientEmail: contact.email,
        subject,
      });
    } catch (gmailError) {
      console.error("Gmail API error:", gmailError);

      if (isTokenDecryptionError(gmailError)) {
        return NextResponse.json(
          { error: "Your Gmail connection needs to be reconnected in Settings." },
          { status: 400 }
        );
      }
      await logEmailAudit(user.id, "send_failed", {
        contactId,
        recipientEmail: contact.email,
        subject,
        errorMessage: gmailError instanceof Error ? gmailError.message : "Unknown error",
      });
      return NextResponse.json(
        { error: "Failed to send email. Please check your Gmail connection." },
        { status: 500 }
      );
    }

    // Save the email to database
    const { data: savedEmail, error: emailError } = await supabaseAdmin
      .from("emails")
      .insert({
        sequence_id: currentSequenceId,
        contact_id: contactId,
        user_id: user.id,
        step_number: stepNumber,
        subject,
        body_draft: sanitizedBody,
        body_final: null,
        status: "sent",
        actual_sent_at: new Date().toISOString(),
        gmail_message_id: gmailMessageId,
        gmail_thread_id: gmailThreadId,
      })
      .select()
      .single();

    const metadataPersisted = !emailError;
    if (emailError) {
      console.error("Error saving email:", emailError);
    }

    // Update contact status
    const newStatus = stepNumber === 0 ? "emailed" : "follow_up_sent";
    await supabaseAdmin
      .from("contacts")
      .update({ status: newStatus })
      .eq("id", contactId)
      .eq("user_id", user.id);

    // Update sequence current step
    await supabaseAdmin
      .from("sequences")
      .update({ current_step: stepNumber })
      .eq("id", currentSequenceId)
      .eq("user_id", user.id);

    return NextResponse.json({
      success: true,
      metadataPersisted,
      warning: metadataPersisted
        ? undefined
        : "Email sent successfully, but CoffeePing could not persist metadata. Please refresh before sending another follow-up.",
      emailId: savedEmail?.id,
      messageId: gmailMessageId,
      threadId: gmailThreadId,
    }, {
      status: metadataPersisted ? 200 : 202,
    });
  } catch (error) {
    console.error("Error sending email:", error);
    return NextResponse.json(
      { error: "Failed to send email" },
      { status: 500 }
    );
  }
}

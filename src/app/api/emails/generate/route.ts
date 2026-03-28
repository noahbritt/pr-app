import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { generateEmail } from "@/lib/ai/email-generator";
import { checkRateLimit, RATE_LIMITS } from "@/lib/security/rate-limiter";
import { z } from "zod";
import type { UserPreferences } from "@/types/database";

const generateEmailSchema = z.object({
  contactId: z.string().uuid(),
  stepNumber: z.number().int().min(0).max(10).default(0),
  feedback: z.string().max(2000).optional(),
  previousEmails: z
    .array(z.object({ subject: z.string().max(500), body: z.string().max(10000) }))
    .max(10)
    .optional(),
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

    // Abuse guard (not a plan/usage cap): blocks high-frequency scripted generation bursts.
    const burstGuard = await checkRateLimit(user.id, RATE_LIMITS.EMAIL_GENERATE_BURST);
    if (!burstGuard.allowed) {
      if (burstGuard.reason === "backend_error") {
        return NextResponse.json(
          { error: "Generation service temporarily unavailable. Please try again shortly." },
          { status: 503 }
        );
      }

      const retryAfter = Math.ceil((burstGuard.retryAfterMs || 60000) / 1000);
      return NextResponse.json(
        { error: "Too many rapid generation requests. Please slow down and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        }
      );
    }

    const body = await request.json();
    const validationResult = generateEmailSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { contactId, stepNumber, feedback, previousEmails: clientPreviousEmails } = validationResult.data;

    // Fetch contact with context flags
    const { data: contact, error: contactError } = await supabaseAdmin
      .from("contacts")
      .select("*, context_flags(*)")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (contactError || !contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Use client-provided previous emails if available (during drafting, emails aren't in DB yet)
    // Fall back to DB query for resuming sequences where emails already exist
    let previousEmails: { subject: string; body: string }[] = [];
    if (clientPreviousEmails && clientPreviousEmails.length > 0) {
      previousEmails = clientPreviousEmails;
    } else if (stepNumber > 0) {
      const { data: emails } = await supabaseAdmin
        .from("emails")
        .select("subject")
        .eq("contact_id", contactId)
        .eq("user_id", user.id)
        .lt("step_number", stepNumber)
        .order("step_number", { ascending: true });

      if (emails) {
        previousEmails = emails.map((email) => ({
          subject: email.subject,
          body: "[Prior body unavailable in privacy mode; follow-up should rely on subject/thread context only.]",
        }));
      }
    }

    // Generate the email
    const userPreferences = (user.preferences as UserPreferences) || {
      school: "",
      graduation_year: "",
      major: "",
      background_summary: "",
      default_follow_up_delay: 5,
      max_follow_ups: 2,
    };

    const generatedEmail = await generateEmail({
      contact,
      contextFlags: contact.context_flags || [],
      userPreferences,
      userName: user.full_name || "the sender",
      stepNumber,
      previousEmails,
      feedback,
    });

    return NextResponse.json({
      subject: generatedEmail.subject,
      body: generatedEmail.body,
      contactId,
      stepNumber,
    });
  } catch (error) {
    console.error("Error generating email:", error);
    const message = error instanceof Error ? error.message : "";
    if (message.includes("ANTHROPIC_API_KEY")) {
      return NextResponse.json(
        { error: "AI generation is not configured. Please try again later." },
        { status: 503 }
      );
    }

    if (message.includes("Failed to parse AI response")) {
      return NextResponse.json(
        { error: "AI returned an invalid draft format. Please click regenerate." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { error: "Failed to generate email" },
      { status: 500 }
    );
  }
}

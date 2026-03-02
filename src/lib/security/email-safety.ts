import { supabaseAdmin } from "@/lib/supabase/server";

const MIN_SEND_INTERVAL_MS = 5000; // 5 seconds between sends

interface EmailSafetyCheck {
  canSend: boolean;
  reason?: string;
}

/**
 * Comprehensive email safety checks before sending
 */
export async function checkEmailSafety(
  userId: string,
  recipientEmail: string,
  contactId?: string
): Promise<EmailSafetyCheck> {
  const now = new Date();

  // Check for recent send to same recipient (prevent duplicate sends)
  const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
  const { data: matchingContacts } = await supabaseAdmin
    .from("contacts")
    .select("id")
    .eq("user_id", userId)
    .eq("email", recipientEmail);

  let contactIds: string[] = [];
  if (matchingContacts && matchingContacts.length > 0) {
    contactIds = matchingContacts.map((c) => c.id);
  } else if (contactId) {
    // Fallback when email lookup misses due to casing/data inconsistencies
    contactIds = [contactId];
  }

  if (contactIds.length > 0) {
    const { count: recentSendCount } = await supabaseAdmin
      .from("emails")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("contact_id", contactIds)
      .eq("status", "sent")
      .gte("actual_sent_at", fiveMinutesAgo.toISOString());

    if ((recentSendCount || 0) > 0) {
      return {
        canSend: false,
        reason: "An email was recently sent to this contact. Please wait at least 5 minutes.",
      };
    }
  }

  // Check for rapid successive sends (any recipient)
  const { data: lastSent } = await supabaseAdmin
    .from("emails")
    .select("actual_sent_at")
    .eq("user_id", userId)
    .eq("status", "sent")
    .order("actual_sent_at", { ascending: false })
    .limit(1)
    .single();

  if (lastSent?.actual_sent_at) {
    const timeSinceLastSend = now.getTime() - new Date(lastSent.actual_sent_at).getTime();
    if (timeSinceLastSend < MIN_SEND_INTERVAL_MS) {
      return {
        canSend: false,
        reason: "Please wait a few seconds between sending emails.",
      };
    }
  }

  return {
    canSend: true,
  };
}

// SECURITY: Audit log stores subject for traceability but never stores email body content.
/**
 * Log email send attempt for audit trail
 */
export async function logEmailAudit(
  userId: string,
  action: "send_attempted" | "send_success" | "send_failed" | "cancelled",
  details: {
    emailId?: string;
    contactId?: string;
    recipientEmail: string;
    subject?: string;
    errorMessage?: string;
  }
) {
  try {
    await supabaseAdmin.from("email_audit_log").insert({
      user_id: userId,
      email_id: details.emailId,
      contact_id: details.contactId,
      action,
      recipient_email: details.recipientEmail,
      subject: details.subject,
      error_message: details.errorMessage,
    });
  } catch (error) {
    // Don't fail the operation if audit logging fails
    console.error("Failed to log email audit:", error);
  }
}

/**
 * Validate email address format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Sanitize email content to prevent injection
 */
export function sanitizeEmailContent(content: string): string {
  // Remove any potential HTML/script tags
  return content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

import { google } from "googleapis";
import { updateUserGoogleTokens } from "@/lib/auth";
import { decryptToken, tokenNeedsReEncryption } from "@/lib/security/token-encryption";
import { validateEnvironment } from "@/lib/env";
import type { User } from "@/types/database";

function sanitizeHeaderValue(value: string): string {
  // Prevent header injection by stripping CRLF and other control characters.
  return value.replace(/[\r\n]+/g, " ").replace(/[\x00-\x1F\x7F]/g, "").trim();
}

function encodeMimeHeader(value: string): string {
  const sanitized = sanitizeHeaderValue(value);
  if (/^[\x20-\x7E]*$/.test(sanitized)) {
    return sanitized;
  }

  return `=?UTF-8?B?${Buffer.from(sanitized, "utf8").toString("base64")}?=`;
}

function extractEmailAddress(fromHeaderValue: string): string | null {
  const angleMatch = fromHeaderValue.match(/<([^>]+)>/);
  const raw = angleMatch?.[1] ?? fromHeaderValue;
  const emailMatch = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return emailMatch ? emailMatch[0].toLowerCase() : null;
}

function getOAuth2Client() {
  validateEnvironment("server");

  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`
  );
}

// SECURITY: Never log decrypted tokens, email bodies, or raw OAuth credentials.
// Get the Gmail client for a user
export async function getGmailClient(user: User) {
  if (!user.google_access_token) {
    throw new Error("User has not connected Gmail");
  }

  const decryptedAccessToken = await decryptToken(user.google_access_token);
  const decryptedRefreshToken = user.google_refresh_token
    ? await decryptToken(user.google_refresh_token)
    : undefined;

  if (
    tokenNeedsReEncryption(user.google_access_token) ||
    tokenNeedsReEncryption(user.google_refresh_token)
  ) {
    try {
      const saved = await updateUserGoogleTokens(
        user.id,
        decryptedAccessToken,
        decryptedRefreshToken
      );

      if (!saved) {
        console.error("Failed to migrate Google OAuth tokens to managed encryption", {
          userId: user.id,
        });
      }
    } catch (error) {
      console.error("Unexpected error migrating Google OAuth tokens to managed encryption", {
        userId: user.id,
        error,
      });
    }
  }

  const client = getOAuth2Client();
  client.setCredentials({
    access_token: decryptedAccessToken,
    refresh_token: decryptedRefreshToken,
  });

  // Set up token refresh handler — encrypts via updateUserGoogleTokens
  client.on("tokens", async (tokens) => {
    if (!tokens.access_token) return;

    try {
      const saved = await updateUserGoogleTokens(
        user.id,
        tokens.access_token,
        tokens.refresh_token || undefined
      );

      if (!saved) {
        console.error("Failed to persist refreshed Google OAuth tokens", {
          userId: user.id,
        });
      }
    } catch (error) {
      console.error("Unexpected error persisting refreshed Google OAuth tokens", {
        userId: user.id,
        error,
      });
    }
  });

  return google.gmail({ version: "v1", auth: client });
}

// Create the email content in RFC 2822 format
function createEmailContent(
  to: string,
  from: string,
  subject: string,
  body: string,
  signature?: string,
  inReplyToMessageId?: string
): string {
  const fullBody = signature ? `${body}\n\n${signature}` : body;
  const safeTo = sanitizeHeaderValue(to);
  const safeFrom = sanitizeHeaderValue(from);
  const safeSubject = encodeMimeHeader(subject);

  const headers = [
    `To: ${safeTo}`,
    `From: ${safeFrom}`,
    `Subject: ${safeSubject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
  ];

  // Use RFC 2822-compliant Message-ID format for In-Reply-To/References
  if (inReplyToMessageId) {
    const rfc2822Id = `<${inReplyToMessageId}@mail.gmail.com>`;
    headers.push(`In-Reply-To: ${rfc2822Id}`);
    headers.push(`References: ${rfc2822Id}`);
  }

  const email = headers.join("\r\n") + "\r\n\r\n" + fullBody;

  // Encode to base64url
  return Buffer.from(email)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

interface SendEmailParams {
  to: string;
  subject: string;
  body: string;
  signature?: string;
  threadId?: string;
  inReplyToMessageId?: string;
}

interface SendEmailResult {
  messageId: string;
  threadId: string;
}

interface DraftEmailResult {
  draftId: string;
}

// SECURITY: Do not log email body, subject, or recipient PII in production logs.
// Send an email
export async function sendEmail(
  user: User,
  params: SendEmailParams
): Promise<SendEmailResult> {
  const gmail = await getGmailClient(user);

  const rawEmail = createEmailContent(
    params.to,
    user.email,
    params.subject,
    params.body,
    params.signature,
    params.inReplyToMessageId
  );

  const response = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: rawEmail,
      threadId: params.threadId,
    },
  });

  if (!response.data.id || !response.data.threadId) {
    throw new Error("Failed to send email");
  }

  return {
    messageId: response.data.id,
    threadId: response.data.threadId,
  };
}

// Create a Gmail draft in the user's mailbox so CoffeePing does not persist message bodies.
export async function createDraft(
  user: User,
  params: SendEmailParams
): Promise<DraftEmailResult> {
  const gmail = await getGmailClient(user);

  const rawEmail = createEmailContent(
    params.to,
    user.email,
    params.subject,
    params.body,
    params.signature,
    params.inReplyToMessageId
  );

  const response = await gmail.users.drafts.create({
    userId: "me",
    requestBody: {
      message: {
        raw: rawEmail,
        threadId: params.threadId,
      },
    },
  });

  if (!response.data.id) {
    throw new Error("Failed to create draft");
  }

  return { draftId: response.data.id };
}

// Send a previously-created Gmail draft.
export async function sendDraft(
  user: User,
  draftId: string
): Promise<SendEmailResult> {
  const gmail = await getGmailClient(user);

  const response = await gmail.users.drafts.send({
    userId: "me",
    requestBody: { id: draftId },
  });

  if (!response.data.id || !response.data.threadId) {
    throw new Error("Failed to send draft");
  }

  return {
    messageId: response.data.id,
    threadId: response.data.threadId,
  };
}

// Delete a Gmail draft (best-effort cleanup path when DB persistence fails).
export async function deleteDraft(user: User, draftId: string): Promise<void> {
  const gmail = await getGmailClient(user);
  await gmail.users.drafts.delete({
    userId: "me",
    id: draftId,
  });
}

// SECURITY: Uses format:"metadata" — only fetches headers, never email content.
// Get messages in a thread
export async function getThreadMessages(user: User, threadId: string) {
  const gmail = await getGmailClient(user);

  const response = await gmail.users.threads.get({
    userId: "me",
    id: threadId,
    format: "metadata",
    metadataHeaders: ["From"],
  });

  return response.data.messages || [];
}

// Check for new replies in a thread
export async function checkForReplies(
  user: User,
  threadId: string,
  lastKnownMessageId: string
): Promise<boolean> {
  const messages = await getThreadMessages(user, threadId);
  const userEmail = user.email.toLowerCase();

  // If there are messages after our last known message, there's a reply
  const lastKnownIndex = messages.findIndex((m) => m.id === lastKnownMessageId);
  if (lastKnownIndex === -1) {
    return false;
  }

  // Check if any messages after ours are from a different sender
  const laterMessages = messages.slice(lastKnownIndex + 1);
  for (const message of laterMessages) {
    const fromHeader = message.payload?.headers?.find(
      (h) => h.name?.toLowerCase() === "from"
    );
    const senderEmail = fromHeader?.value
      ? extractEmailAddress(fromHeader.value)
      : null;
    if (senderEmail && senderEmail !== userEmail) {
      return true;
    }
  }

  return false;
}

// Generate OAuth URL for connecting Gmail
export function getGoogleAuthUrl(state: string): string {
  const scopes = [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.compose",
    "https://www.googleapis.com/auth/gmail.metadata",
    "https://www.googleapis.com/auth/userinfo.email",
  ];

  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: scopes,
    prompt: "consent",
    state,
  });
}

// Exchange auth code for tokens
export async function exchangeCodeForTokens(code: string) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

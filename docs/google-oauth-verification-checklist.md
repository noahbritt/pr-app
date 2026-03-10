# Google OAuth Verification Checklist

This runbook is the source of truth for CoffeePing's Google OAuth verification packet.

## 1. Google Cloud Console Setup

- Verify `coffeeping.io` as an authorized domain in Google Cloud.
- Set the OAuth app home page, privacy policy, terms, and support email.
- Set the application name exactly as users see it in product and marketing.
- Add the production redirect URI:
  - `https://coffeeping.io/api/auth/google/callback`
- Keep the development redirect URI separate:
  - `http://localhost:3000/api/auth/google/callback`

## 2. Scope Justification

CoffeePing currently requests:

- `gmail.send`
  - Used to send user-approved outreach from the user's Gmail account.
- `gmail.compose`
  - Used to create Gmail drafts for scheduled follow-ups so message content remains in Gmail.
- `gmail.metadata`
  - Used to read reply metadata such as thread IDs and headers in order to detect replies and stop sequences.
- `userinfo.email`
  - Used to verify the connected Google account email address.

## 3. Required Product Evidence

Prepare screenshots or screen recordings of:

- The Gmail connect step in onboarding
- The Gmail connect card in settings
- The privacy policy page
- The security page
- Sending an email from CoffeePing
- A follow-up draft being created in Gmail
- A reply being detected from metadata and the sequence stopping

## 4. Reviewer Demo Video

The demo should clearly show:

- A user signs in to CoffeePing
- The product explains exactly what Gmail access is used for
- The user connects Gmail
- The user sends outreach
- CoffeePing creates a draft follow-up in Gmail
- CoffeePing detects a reply using metadata only
- The user can export and delete their data

## 5. Security Artifacts

- Document token encryption and key management
- Document retention and deletion behavior
- Document incident response contact: `security@coffeeping.io`
- Document production access controls for Supabase, Vercel, Google Cloud, and Clerk

## 6. Production Key Management

Recommended production configuration:

- `TOKEN_ENCRYPTION_PROVIDER=gcp-kms`
- `GOOGLE_KMS_KEY_NAME=projects/.../locations/.../keyRings/.../cryptoKeys/...`
- Store KMS service account credentials in a managed secret:
  - `GOOGLE_KMS_CREDENTIALS_JSON_BASE64`

Notes:

- Existing legacy `TOKEN_ENCRYPTION_KEY` ciphertext remains decryptable for backward compatibility.
- Once KMS is configured, newly saved tokens will use the KMS-backed encryption path.
- Existing users can be re-encrypted gradually on reconnect/token refresh, or explicitly backfilled.

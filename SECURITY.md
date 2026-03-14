# CoffeePing Security

Internal security documentation for the CoffeePing development team.

## Encryption

### Token Encryption
- **File:** `src/lib/security/token-encryption.ts`
- Google OAuth access and refresh tokens are encrypted before storage.
- Production deployments can use Google Cloud KMS via `TOKEN_ENCRYPTION_PROVIDER=gcp-kms`.
- Local development can fall back to AES-256-GCM via `TOKEN_ENCRYPTION_PROVIDER=env`.
- Formats:
  - `gcp-kms:v1:...` for Cloud KMS-backed ciphertext
  - `env:v1:...` for local AES-256-GCM ciphertext
  - legacy `enc:...` remains decryptable for backward compatibility
- Backward compatibility: plaintext tokens (without a prefix) are returned as-is during decryption.

### Key Rotation
- **File:** `src/lib/security/encryption.ts`
- `encryption_key_version` column tracks which key version encrypted each user's tokens.
- `token_encryption_provider` tracks whether current ciphertext is `env` or `gcp-kms`.
- `token_last_reencrypted_at` records the last successful token rewrite.
- `npm run tokens:health` reports provider/version drift and unreadable token rows before a rotation.
- To rotate keys:
  1. Create or rotate the Google Cloud KMS crypto key (preferred) or local env key.
  2. Bump `CURRENT_KEY_VERSION` in `encryption.ts`.
  3. Run `npm run tokens:backfill -- --apply` with the legacy `TOKEN_ENCRYPTION_KEY` still present.
  4. Re-encrypt tokens where `encryption_key_version < CURRENT_KEY_VERSION` or `token_encryption_provider` is not the target provider.
- Existing legacy tokens are also re-encrypted opportunistically when Gmail clients are loaded under the KMS-backed provider, but the backfill script should be treated as the primary migration path.

### OAuth State Signing
- **File:** `src/lib/security/oauth-state.ts`
- OAuth state parameter is HMAC-SHA256 signed to prevent CSRF during the Google OAuth flow.

## Data Handling

### Gmail API Scopes
| Scope | Purpose | Justification |
|-------|---------|---------------|
| `gmail.send` | Send emails on behalf of users | Core app feature |
| `gmail.compose` | Create scheduled Gmail drafts | Required for privacy-preserving scheduled follow-ups |
| `gmail.metadata` | Check thread headers for reply detection | Uses `format: "metadata"` only — zero email content accessed |
| `userinfo.email` | Verify user's email address | Needed for From header |

### What We Store
- User profile (name, email, preferences)
- Contacts and context flags
- Email subjects and send metadata (status/timestamps/thread IDs)
- Gmail draft IDs for scheduled follow-ups
- Gmail thread/message IDs for threading
- Audit log of send attempts (subject + metadata, never body content)

### What We Never Store
- Content of emails the user receives
- Email bodies from the user's inbox
- Outbound email body content in CoffeePing application tables
- Passwords (auth handled by Clerk)

## Authentication & Authorization

- **Clerk** handles all user authentication (sign-up, sign-in, session management).
- `clerkMiddleware` protects all routes except explicitly public ones.
- **Row Level Security (RLS)** is enabled on all Supabase tables. Users can only access their own data.
- API routes additionally verify `user_id` ownership before any data mutation.

## Rate Limiting

### Persistent Rate Limits
- **File:** `src/lib/security/rate-limiter.ts`
- Uses Postgres `increment_rate_limit()` function for atomic, race-condition-free counting.
- `EMAIL_GENERATE_BURST`: 20 requests per minute (burst guard)
- `EMAIL_SEND_HOURLY`: 20 sends per hour (anti-abuse guard)
- `EMAIL_SEND_DAILY`: 100 sends per day (anti-abuse guard)

### Email Safety Limits
- **File:** `src/lib/security/email-safety.ts`
- 5-minute cooldown per contact
- 5-second minimum interval between any sends

## Input Validation

- All API routes use Zod schemas with `.max()` constraints.
- PostgREST filter injection is prevented by stripping metacharacters from search params.
- Contact search capped at 100 characters.

## Security Headers

Configured in `next.config.ts`:
- `Content-Security-Policy` (static policy with Clerk-compatible `unsafe-inline` allowance on auth pages)
- `Strict-Transport-Security` (HSTS)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

## GDPR Compliance

- **Data Export:** `GET /api/user/export-data` — returns all user data as JSON download.
- **Account Deletion:** `DELETE /api/user/delete-account` — revokes Google tokens, tombstones the Clerk ID to prevent silent recreation, deletes app data, and attempts Clerk user deletion.
- Consent tracking via `gdpr_consent_at`, `gdpr_consent_version`, `data_processing_agreed` columns.

## Incident Response

1. **Identify** the scope of the issue (data leak, unauthorized access, etc.).
2. **Contain** by revoking affected tokens and disabling compromised accounts.
3. **Rotate** the Google Cloud KMS key or `TOKEN_ENCRYPTION_KEY` depending on the active token-encryption provider.
4. **Notify** affected users within 72 hours per GDPR requirements.
5. **Document** the incident, root cause, and remediation steps.

## Vulnerability Reporting

Security issues should be reported to **security@coffeeping.io**.

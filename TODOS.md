# CoffeePing Architecture TODOs

Generated from architecture review on 2026-03-13.

## Completed (2026-03-13)

- **Bug fix**: `hour || 9` → `hour ?? 9` in `inngest/functions.ts` (prevented midnight scheduling)
- **Cleanup cron**: Wired existing `cleanup_old_audit_logs()` Postgres function to Inngest daily cron (rate_limits + audit logs)
- **Type consolidation**: Moved `DashboardData`, `SequenceWithRelations` (now `SequenceListItem`), `EmailDraft`, `ExistingSequence` from inline page definitions into `types/database.ts`
- **DB indexes**: Already existed — `idx_sequences_user_status`, `idx_emails_user_status_scheduled_send_at`, `idx_email_audit_log_*`

## Backend

### TODO 1: Create `withAuth()` wrapper
**What:** Higher-order function wrapping auth boilerplate for all 25+ API routes.
**Why:** Every route repeats `auth() → getOrCreateUser() → null checks`. If auth logic changes (org permissions, subscription tier), you'd update 25+ files.
**Pros:** One place to add org permissions, subscription checks, logging. Eliminates biggest DRY violation.
**Cons:** Touches every route file (mechanical but large diff).
**Where to start:** Create `src/lib/api/with-auth.ts`. Pattern: `export const GET = withAuth(async (req, user) => { ... })`.
**Depends on:** Nothing.

### TODO 2: Extract `checkPreSendRequirements()` helper
**What:** Single function that runs rate limit (burst/hourly/daily) + email safety (duplicate detection) checks before any send.
**Why:** Same logic is copy-pasted in `/api/sequences/start`, `/api/emails/send`, and `inngest/functions.ts`. Adding a new check (subscription limits, domain blocklist) requires remembering all 3 locations.
**Pros:** One edit covers all send paths. Bug-factory prevention.
**Cons:** Minimal — straightforward extraction.
**Where to start:** Create `src/lib/security/pre-send-check.ts`. Returns `{ allowed: true } | { allowed: false, error: string, status: number }`.
**Depends on:** Nothing.

### TODO 3: Create thin data access helpers in `lib/data/`
**What:** Functions like `getContactsByUser()`, `getSequenceWithEmails()` that wrap Supabase queries and enforce `user_id` scoping.
**Why:** 25+ routes construct raw Supabase queries; contact ownership check (`.eq('user_id', user.id)`) is manually added each time. Miss one and it's a data leak.
**Pros:** Ownership enforced once, schema changes touch fewer files.
**Cons:** Medium effort — identify and extract ~10 most common query patterns.
**Where to start:** Create `src/lib/data/contacts.ts`, `src/lib/data/sequences.ts`, `src/lib/data/emails.ts`. Start with the most-duplicated queries.
**Depends on:** Nothing (can be done incrementally, one entity at a time).

### TODO 6: Add `token_version` column for migration tracking
**What:** Add `token_version` column to users table. Set to 2 after successful KMS re-encryption. Skip re-encryption check for migrated users.
**Why:** `getGmailClient()` currently re-checks encryption format on every call. Failures are silently logged with no way to track which users are stuck on old format.
**Pros:** Can query for unmigrated users, skip unnecessary work, alert on failures.
**Cons:** 1 migration + small code change in `gmail/client.ts`.
**Where to start:** Supabase migration adding `token_version INT DEFAULT 1` to users. Then update `getGmailClient()` to check version before attempting re-encryption.
**Depends on:** Nothing.

## Frontend

### TODO 4: Add TanStack Query for data fetching
**What:** Install `@tanstack/react-query`, create typed hooks (`useContacts`, `useDashboard`, `useSequences`), replace manual `useState/fetch/useEffect` patterns in 8+ components.
**Why:** Every client component has its own fetch boilerplate with no caching, deduplication, or request cancellation.
**Pros:** Components drop from ~80 lines to ~20. Automatic cache invalidation, request dedup, AbortController.
**Cons:** New dependency, migration touches 8+ files.
**Where to start:** `npm install @tanstack/react-query`. Add `QueryClientProvider` to root layout. Create `src/hooks/use-contacts.ts` as first hook, migrate contacts-list.tsx.
**Depends on:** Nothing.

### TODO 7: Split `sequence-composer.tsx` (960 lines)
**What:** Break into `SequenceComposerNew` (~350 lines), `SequenceComposerResume` (~300 lines), and shared `SequenceEmailForm` (~300 lines).
**Why:** Two fundamentally different workflows (new sequence vs. resume paused) share one component with complex branching on `existingSequence`. 10+ useState variables.
**Pros:** Each file is self-contained, easier to test, easier to modify one flow without affecting the other.
**Cons:** Medium effort refactor, need to identify shared vs. divergent state.
**Where to start:** Identify which state variables are shared vs. flow-specific. Extract the email tab UI into `SequenceEmailForm` first, then split the parent.
**Depends on:** Nothing.

### TODO 10: Extract `useGmailConnect()` hook
**What:** Shared hook for Gmail OAuth redirect, error message mapping, and callback param parsing.
**Why:** Identical logic in `onboarding-wizard.tsx` and `settings-content.tsx` — same error message constants, redirect construction, and callback detection.
**Pros:** One place to update OAuth flow, error messages stay in sync.
**Cons:** Minimal — straightforward extraction.
**Where to start:** Create `src/hooks/use-gmail-connect.ts`. Move error message map + redirect logic from either component.
**Depends on:** Nothing.

## Email Generation

### TODO 14: Auto-fetch real firm news for email personalization
**What:** At email generation time, search for recent news about the recipient's firm/group via a news API (Serper, Google News, or Perplexity) and inject verified results into the Claude prompt as context.
**Why:** The AI prompt currently prohibits fabricating firm news (good), but this means follow-ups lack the timely references that make cold emails stand out. Real news would let the model reference actual headlines.
**Pros:** Higher-quality personalization without hallucination risk. User doesn't have to manually research every contact.
**Cons:** Adds API dependency + cost (~$50/5k searches with Serper). Need to handle cases where no relevant news exists gracefully.
**Where to start:** Add a `fetchFirmNews(firm, group?)` function in `src/lib/ai/` that calls a search API and returns top 3 headlines with dates. Pass results into the prompt as verified context. Fall back to no-news behavior if search fails or returns nothing relevant.
**Depends on:** Nothing. Can be added independently of other TODOs.

## Infra

### TODO 16: Review Inngest cron intervals vs. plan limits
**What:** Current cron intervals (sendFollowUps every 10min, checkReplies every 15min, cleanup daily) produce ~7,200 runs/month, exceeding Inngest's 5,000 free tier.
**Why:** Either upgrade to Pro, or stretch intervals (e.g., 15min/30min) to stay under free tier at ~4,320 runs/month. UX impact is negligible for business-day email cadences.
**Pros of stretching:** Stay on free tier longer. Cons: slightly delayed sends (15 min max vs 10 min max).
**Where to start:** Check actual usage in Inngest dashboard. If mostly no-op runs, may already be fine. Otherwise adjust intervals in `inngest/functions.ts` or upgrade plan.
**Depends on:** Nothing.

## UX

### TODO 15: Inline email editing in timeline
**What:** Allow users to edit scheduled follow-up emails directly in the contact detail timeline, without navigating away to the compose page.
**Why:** Currently, editing requires pausing the sequence and redirecting to the composer. An inline editor (textarea + AI regenerate + signature preview) would keep the user in context and feel more natural.
**Pros:** Faster editing flow, no page navigation, user stays on the contact they're looking at.
**Cons:** Requires a new `PATCH /api/emails/[id]` endpoint to update email body + Gmail draft. Duplicates some composer UI (textarea, AI generate, signature) — need to extract shared components.
**Where to start:** Create `PATCH /api/emails/[id]` that updates `body_draft`, `subject`, and syncs the Gmail draft via `updateDraft()`. Then replace the read-only body display in `email-timeline.tsx` with an editable form for approved emails.
**Depends on:** TODO 7 (composer split) would make it easier to reuse the email form component.

## Growth (post-beta-validation)

These are blocked until 5-10 real users have validated the core flow end-to-end.

### TODO 17: Build referral tracking (`?ref=` param)
**What:** Read `ref` query param on signup, store on user record, surface in a simple admin view.
**Why:** Needed before creator outreach (Phase 2) so we know which creators actually drive signups and can pay them affiliate commissions when Pro launches.
**Pros:** Trivial to build now, critical data for growth decisions later.
**Cons:** Minimal.
**Where to start:** Read `ref` from URL on `/sign-up`, pass through Clerk signup, store on user record in Supabase. Add a simple query to see signups by ref source.
**Depends on:** Nothing, but should be done before Phase 2 creator outreach.

### TODO 18: Creator partnership outreach
**What:** DM 25-30 finance recruiting creators (5K-50K followers) on TikTok, YouTube, LinkedIn offering free access + founding partner status + future affiliate deal (40% of Pro conversions).
**Why:** Creators have the exact audience we want and will create content about CoffeePing for free if the tool is genuinely useful to their viewers.
**Where to start:** Search TikTok/YouTube for #investmentbanking, #ibrecruiting, #financecareers. Track in a spreadsheet. Send all DMs in one sitting. Bump non-responders once after 3-4 days.
**Depends on:** TODO 17 (referral tracking). Also requires 5-10 validated beta users first — don't burn creator trust on a broken product.

### TODO 19: Self-posting content pipeline
**What:** Create faceless screen recording content with AI voiceover, post 1/day for 30 days on TikTok → auto-distribute to YouTube Shorts, IG Reels, LinkedIn via Repurpose.io.
**Why:** Builds a long-term organic content channel. Most videos flop but 2-3 will hit — that's how the algorithm works.
**Where to start:** Create dedicated social accounts. Set up ElevenLabs for voiceover and Repurpose.io for cross-posting. Batch-produce a week of screen recordings in one sitting. Formats: email generation demos, before/after comparisons, response rate data, cold email hot takes.
**Depends on:** Nothing technically, but more impactful after TODO 18 (creators provide initial social proof).

## Testing

### TODO 11: Set up Vitest + security-first test suite
**What:** Install Vitest, create test files for `scheduling.ts`, `email-safety.ts`, `oauth-state.ts`, `token-encryption.ts`, `rate-limiter.ts`.
**Why:** Zero tests exist in the entire project. Security/scheduling code is pure functions that are easy to test and dangerous to leave untested.
**Pros:** Catches bugs like `hour||9`, validates encryption roundtrips, ensures rate limiting works correctly.
**Cons:** Medium effort for initial setup + ~5 test files.
**Where to start:** `npm install -D vitest`. Create `vitest.config.ts`. Start with `scheduling.test.ts` (pure functions, no mocking needed).
**Depends on:** Nothing.

import { Coffee, Shield, Lock, Eye, Mail, UserCheck, FileText } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Security | CoffeePing",
  description: "How CoffeePing protects your data and privacy.",
};

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#0A0A0F]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2">
            <Coffee className="h-6 w-6 text-blue-400" />
            <span className="text-xl font-semibold">CoffeePing</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-10 flex items-center gap-3">
          <Shield className="h-8 w-8 text-blue-400" />
          <h1 className="text-3xl font-bold">Security &amp; Privacy</h1>
        </div>

        <p className="mb-10 text-lg text-white/70">
          CoffeePing is designed with security and privacy at its core. Here is
          how we protect your data.
        </p>

        <div className="space-y-10">
          {/* Encryption */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <Lock className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Encryption</h2>
            </div>
            <ul className="list-inside list-disc space-y-2 text-white/70">
              <li>
                Production deployments can encrypt Google OAuth tokens with
                Google Cloud KMS before storing them in the database. Local
                development can fall back to AES-256-GCM with a local key.
              </li>
              <li>
                OAuth state parameters are signed with HMAC-SHA256 to prevent
                CSRF attacks during the Gmail connection flow.
              </li>
              <li>
                All connections use HTTPS with HSTS enforced at the
                infrastructure level.
              </li>
            </ul>
          </section>

          {/* Email Content Policy */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <Eye className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Email Content Policy</h2>
            </div>
            <ul className="list-inside list-disc space-y-2 text-white/70">
              <li>
                CoffeePing <strong>never reads or stores the content</strong> of
                your existing emails.
              </li>
              <li>
                Reply detection uses Gmail metadata only (headers) &mdash; we
                check who replied, not what they said.
              </li>
              <li>
                Google API data is used only for user-facing outreach workflows,
                never for advertising, resale, or generalized model training.
              </li>
              <li>
                Outbound email body content is not persisted in CoffeePing
                databases; scheduled messages are stored as drafts in your Gmail.
              </li>
            </ul>
          </section>

          {/* Gmail Permissions */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Gmail Permissions</h2>
            </div>
            <p className="mb-2 text-white/70">
              We request the minimum Gmail scopes needed:
            </p>
            <ul className="list-inside list-disc space-y-2 text-white/70">
              <li>
                <code className="rounded bg-white/10 px-1 text-sm">
                  gmail.send
                </code>{" "}
                &mdash; Send emails on your behalf when you click Send.
              </li>
              <li>
                <code className="rounded bg-white/10 px-1 text-sm">
                  gmail.compose
                </code>{" "}
                &mdash; Create Gmail drafts for scheduled follow-ups.
              </li>
              <li>
                <code className="rounded bg-white/10 px-1 text-sm">
                  gmail.metadata
                </code>{" "}
                &mdash; Check thread headers to detect replies. No email content
                is accessed.
              </li>
              <li>
                <code className="rounded bg-white/10 px-1 text-sm">
                  userinfo.email
                </code>{" "}
                &mdash; Verify your email address.
              </li>
            </ul>
          </section>

          {/* Authentication */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Authentication</h2>
            </div>
            <ul className="list-inside list-disc space-y-2 text-white/70">
              <li>
                Authentication is handled by Clerk, an industry-standard auth
                provider.
              </li>
              <li>
                All API routes are protected by authentication middleware.
              </li>
              <li>
                Database-level row security (RLS) ensures users can only access
                their own data.
              </li>
            </ul>
          </section>

          {/* Data Rights */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Your Data Rights</h2>
            </div>
            <ul className="list-inside list-disc space-y-2 text-white/70">
              <li>
                <strong>Export:</strong> Download all your data at any time via
                Settings.
              </li>
              <li>
                <strong>Delete:</strong> Permanently delete your account and all
                associated data. This also revokes our Google OAuth access.
              </li>
              <li>
                We do not sell your data or share it with third parties.
              </li>
            </ul>
          </section>

          {/* Vulnerability Reporting */}
          <section className="rounded-lg border border-white/10 bg-[#12121A] p-6">
            <div className="mb-3 flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-400" />
              <h2 className="text-xl font-semibold">Vulnerability Reporting</h2>
            </div>
            <p className="text-white/70">
              If you discover a security vulnerability, please report it
              responsibly by emailing{" "}
              <strong>security@coffeeping.io</strong>. We take all reports
              seriously and will respond promptly.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "CoffeePing privacy policy and data handling practices.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      <main className="mx-auto max-w-4xl px-6 py-16 md:py-24">
        <div className="mb-10">
          <Link href="/" className="text-sm text-blue-400 hover:text-blue-300">
            Back to Home
          </Link>
        </div>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="mt-3 text-sm text-white/50">Last updated: March 2, 2026</p>

        <div className="mt-10 space-y-8 text-white/80">
          <section>
            <h2 className="text-xl font-semibold text-white">What We Collect</h2>
            <p className="mt-3 leading-relaxed">
              We collect account information (name, email, auth identifiers), networking data you add
              (contacts, notes, flags), and operational metadata needed to run the product.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Email Content Handling</h2>
            <p className="mt-3 leading-relaxed">
              CoffeePing does not persist outbound email body content in its own database. Scheduled
              messages are stored as drafts in your Gmail account. Sent messages remain in your Gmail
              mailbox. CoffeePing stores message metadata (for example subject, status, timestamps,
              thread/message IDs) to power workflow automation.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Gmail Access</h2>
            <p className="mt-3 leading-relaxed">
              We request only the Gmail permissions required for product functionality (sending email,
              creating drafts for scheduled follow-ups, and reply-detection metadata). We do not fetch full
              inbox content for general reading.
            </p>
            <p className="mt-3 leading-relaxed">
              CoffeePing uses Google API data only to provide the features you explicitly enable inside the
              product, such as sending outreach, storing follow-up drafts in Gmail, and stopping sequences
              when a reply is detected from message metadata.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Security</h2>
            <p className="mt-3 leading-relaxed">
              OAuth credentials are encrypted at rest. Production deployments can use Google Cloud KMS for
              managed key protection, while local development can fall back to AES-256-GCM with a local key.
              Access controls and audit logging are applied to sensitive operations.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Google API Data Use</h2>
            <p className="mt-3 leading-relaxed">
              CoffeePing&apos;s use of information received from Google APIs is limited to delivering and
              securing the features described in this policy. We do not use Gmail API data for advertising,
              data resale, or generalized model training.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Your Rights</h2>
            <p className="mt-3 leading-relaxed">
              You can export your account data and request account deletion from within the app. Deletion
              removes your CoffeePing data, subject to required legal retention obligations.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

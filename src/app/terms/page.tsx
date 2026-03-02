import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "CoffeePing terms of service.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      <main className="mx-auto max-w-4xl px-6 py-16 md:py-24">
        <div className="mb-10">
          <Link href="/" className="text-sm text-blue-400 hover:text-blue-300">
            Back to Home
          </Link>
        </div>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Terms of Service</h1>
        <p className="mt-3 text-sm text-white/50">Last updated: March 2, 2026</p>

        <div className="mt-10 space-y-8 text-white/80">
          <section>
            <h2 className="text-xl font-semibold text-white">Use of Service</h2>
            <p className="mt-3 leading-relaxed">
              You agree to use CoffeePing lawfully and responsibly. You are responsible for outreach
              content sent from your account and for compliance with applicable anti-spam and privacy
              laws.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Account and Security</h2>
            <p className="mt-3 leading-relaxed">
              You are responsible for maintaining the security of your login credentials and connected
              integrations. You may revoke Gmail access at any time from your Google account settings.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Billing</h2>
            <p className="mt-3 leading-relaxed">
              Paid features are billed according to the selected plan. We do not charge per-email usage
              fees or credit bundles. Pricing and plan features may change with notice.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Availability</h2>
            <p className="mt-3 leading-relaxed">
              We aim to provide reliable service but do not guarantee uninterrupted availability.
              Features may be updated, modified, or deprecated over time.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">Termination</h2>
            <p className="mt-3 leading-relaxed">
              You may stop using the service at any time. We may suspend or terminate accounts for abuse,
              fraud, or violations of these terms.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

import Link from "next/link";
import { Check } from "lucide-react";

const BETA_FEATURES = [
  "Unlimited contacts",
  "Unlimited AI-generated emails",
  "AI-personalized emails that sound like you wrote them",
  "Send from your real Gmail — no weird footers",
  "Automated follow-up sequences",
  "Contact tracking dashboard",
  "Pipeline view (emailed, followed up, replied, meeting scheduled)",
  "AES-256-GCM encrypted credentials",
  "Export all your data anytime",
];

export function PricingCards() {
  return (
    <div className="mx-auto max-w-xl">
      {/* Single Beta Card */}
      <div className="relative flex flex-col rounded-2xl border border-blue-500/40 bg-[#12121A] p-8 shadow-[0_0_40px_-12px_rgba(59,130,246,0.15)]">
        <div className="absolute -top-3 right-8">
          <span className="rounded-full bg-blue-500 px-3 py-1 text-xs font-semibold text-white">
            EARLY ACCESS
          </span>
        </div>

        <h3 className="text-lg font-semibold">Beta</h3>
        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-5xl font-bold">Free</span>
          <span className="text-lg font-medium text-white/40">during beta</span>
        </div>
        <p className="mt-2 text-white/60">
          Everything unlimited while we build — this won&apos;t last forever.
          Get in now and lock in founding member pricing when Pro launches.
        </p>

        <ul className="mt-8 space-y-3 flex-1">
          {BETA_FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
              <span className="text-sm text-white/80">{feature}</span>
            </li>
          ))}
        </ul>

        <Link
          href="/sign-up"
          className="mt-8 inline-flex h-12 items-center justify-center rounded-lg bg-blue-500 text-base font-medium text-white transition-colors hover:bg-blue-400"
        >
          Join the Beta
        </Link>
        <p className="mt-3 text-center text-xs text-white/40">
          No credit card required &middot; Founding members get perks when Pro
          launches
        </p>
      </div>
    </div>
  );
}

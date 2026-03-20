import Link from "next/link";
import { PricingCards } from "./pricing-cards";
import type { Metadata } from "next";
import { MarketingNav } from "@/components/marketing/marketing-nav";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "One plan. Unlimited networking. No credits, no per-email fees, no usage caps. Just one flat price for everything you need to land coffee chats all recruiting season.",
};

const FAQ = [
  {
    q: "What\u2019s the Season Pass?",
    a: "It\u2019s 4 months of Pro access for a one-time payment of $49. Most students only need CoffeePing during their active recruiting window — typically August through November for full-time recruiting, or January through April for summer analyst roles. The Season Pass covers you for the entire cycle without worrying about monthly charges.",
  },
  {
    q: "Why don\u2019t you use credits like other tools?",
    a: "Because we don\u2019t think you should have to count emails during the most important networking period of your career. Credits create anxiety and force you to second-guess every action. We\u2019d rather you send one more email than hold back because you\u2019re rationing credits.",
  },
  {
    q: "What happens to my data when my plan expires?",
    a: "Your contacts and email history stay in your account and you can access them on the Free plan. You just won\u2019t be able to use automated sequences or generate new AI emails beyond the free tier limits. You can export all your data anytime — it\u2019s your data, not ours.",
  },
  {
    q: "Do you offer refunds?",
    a: "Yes. If you\u2019re not satisfied within the first 14 days, we\u2019ll refund you in full — no questions asked.",
  },
  {
    q: "Is my Gmail account safe?",
    a: "Yes. We use AES-256-GCM encryption (the same standard used by banks) on all your credentials. We never read or store your email content. We request only the minimum Gmail permissions needed to send emails, create follow-up drafts, and detect replies from metadata. You can revoke access at any time from your Google account settings.",
  },
  {
    q: "Can I use this for consulting recruiting too?",
    a: "Absolutely. CoffeePing works for any industry where cold email networking is part of the recruiting process — investment banking, management consulting, private equity, hedge funds, venture capital, corporate finance, and more.",
  },
  {
    q: "I\u2019m at a non-target school. Will this help me?",
    a: "Especially. Students at non-target schools often need to send 2-3x more networking emails than students at target schools. CoffeePing makes that manageable — and makes every email count by personalizing it beyond \u2018I go to [school].\u2019",
  },
  {
    q: "I already use other tools to find contacts. Do I need to switch?",
    a: "No \u2014 and you shouldn\u2019t. CoffeePing isn\u2019t a contact database. It\u2019s what you use after you\u2019ve found your contacts. Grab names and emails from wherever you source them \u2014 alumni databases, LinkedIn, networking tools, your own research \u2014 and add them to CoffeePing. We handle the outreach, follow-ups, and pipeline tracking. Think of it as the second half of your networking workflow.",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      <MarketingNav featuresHref="/#features" activePage="pricing" />

      {/* Header */}
      <section className="px-6 pt-32 pb-16 md:pt-44 md:pb-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
            Pricing
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Free to start. Built to land coffee chats.
          </h1>
          <p className="mt-6 text-lg text-white/60">
            CoffeePing is in early access. Sign up free, start networking
            today, and help us build the best tool for IB recruiting. Pro
            features launching soon — early users get founding member pricing.
          </p>
        </div>
      </section>

      {/* Outcome Math */}
      <section className="px-6 pb-16 md:pb-20">
        <div className="mx-auto max-w-4xl">
          <h3 className="mb-8 text-center text-xl font-semibold tracking-tight text-white/90">
            What $49 actually gets you
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-6 text-center">
              <p className="text-2xl font-bold text-blue-400 sm:text-3xl">
                50 &rarr; 8-12
              </p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/40">
                contacts &rarr; coffee chats
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/50">
                Average conversion with personalized outreach and consistent
                follow-up
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-6 text-center">
              <p className="text-2xl font-bold text-blue-400 sm:text-3xl">
                3 hrs saved
              </p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/40">
                per week
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/50">
                vs. manually writing and tracking every email in a spreadsheet
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-6 text-center">
              <p className="text-2xl font-bold text-blue-400 sm:text-3xl">
                $49 total
              </p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wider text-white/40">
                one flat payment
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/50">
                For the entire recruiting cycle. No monthly fees, no credits, no
                surprises.
              </p>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-white/30">
            Based on typical response rates for personalized outreach with
            follow-ups.
          </p>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="px-6 pb-24 md:pb-32">
        <PricingCards />
      </section>

      {/* FAQ */}
      <section className="border-t border-white/10 px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight sm:text-4xl">
            Questions? Answers.
          </h2>
          <div className="space-y-8">
            {FAQ.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-white/10 bg-[#12121A] p-6 md:p-8"
              >
                <h3 className="text-lg font-semibold">{item.q}</h3>
                <p className="mt-3 leading-relaxed text-white/60">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-white/10 px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Every week you wait is a week of coffee chats you didn&apos;t book.
          </h2>
          <p className="mt-6 text-lg text-white/60">
            Join the beta free. 20 contacts, 30 AI emails a month, and a
            pipeline dashboard — enough to start landing coffee chats today.
          </p>
          <div className="mt-10">
            <Link
              href="/sign-up"
              className="inline-flex h-14 items-center rounded-lg bg-blue-500 px-10 text-lg font-medium text-white transition-colors hover:bg-blue-400"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              CoffeePing
            </Link>
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-white/40">
              <Link
                href="/#features"
                className="transition-colors hover:text-white/70"
              >
                Features
              </Link>
              <Link
                href="/pricing"
                className="transition-colors hover:text-white/70"
              >
                Pricing
              </Link>
              <Link
                href="/security"
                className="transition-colors hover:text-white/70"
              >
                Security
              </Link>
              <Link href="/privacy" className="transition-colors hover:text-white/70">
                Privacy Policy
              </Link>
              <Link href="/terms" className="transition-colors hover:text-white/70">
                Terms of Service
              </Link>
            </div>
          </div>
          <div className="mt-8 flex flex-col items-center gap-2 text-center text-xs text-white/30">
            <p>&copy; 2026 CoffeePing. All rights reserved.</p>
            <p>
              CoffeePing is not affiliated with any investment bank, consulting
              firm, or financial institution.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

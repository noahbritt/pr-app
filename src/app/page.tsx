import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  Sparkles,
  Mail,
  Clock,
  BarChart3,
  Shield,
  UserCheck,
  ArrowRight,
} from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CoffeePing — Land More Coffee Chats with AI-Powered Networking",
  description:
    "The networking CRM for students breaking into investment banking and consulting. AI-generated emails, automated follow-ups, and pipeline tracking. No credits, no limits.",
  openGraph: {
    title: "CoffeePing — Land More Coffee Chats with AI-Powered Networking",
    description:
      "The networking CRM for students breaking into investment banking and consulting. AI-generated emails, automated follow-ups, and pipeline tracking. No credits, no limits.",
    type: "website",
  },
};

// Configurable — update as the real number grows
const UNIVERSITY_COUNT = "30+";

const SCHOOLS = [
  "UPenn",
  "UVA",
  "Michigan",
  "NYU",
  "Georgetown",
  "Duke",
  "Cornell",
  "UNC",
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI emails that don't sound like AI",
    description:
      "Tell us about your contact — their firm, title, school, anything you have in common. CoffeePing generates a personalized email that sounds like you wrote it on your best day. Not a template. Not a form letter. A real email that a real banker would actually read.",
  },
  {
    icon: Mail,
    title: "Sends from your real Gmail",
    description:
      "Every email goes out from your actual inbox — your name, your email address, no weird footers. Because nothing kills credibility faster than \u2018Sent via ColdEmailBot.\u2019",
  },
  {
    icon: Clock,
    title: "Follow-ups that actually happen",
    description:
      "Set it and (don\u2019t) forget it. If your contact doesn\u2019t respond in 5 days, CoffeePing drafts a follow-up and queues it for your review. You approve it, edit it, or skip it. Nothing sends without your say-so.",
  },
  {
    icon: BarChart3,
    title: "See your whole pipeline",
    description:
      "Track every contact from first email to meeting booked. See who\u2019s responded, who\u2019s ghosting you, and who needs a follow-up — all in one dashboard instead of a messy spreadsheet you stopped updating two weeks ago.",
  },
  {
    icon: Shield,
    title: "Your data stays yours",
    description:
      "AES-256-GCM encryption on all credentials. We never read or store your email content. We request only the minimum Gmail permissions needed. Export or delete your data anytime.",
  },
  {
    icon: UserCheck,
    title: "Context that makes the difference",
    description:
      "Flag that you went to the same school. Note a mutual connection. Reference a deal their firm just closed. CoffeePing weaves these details into your email naturally — because \u2018I\u2019m interested in investment banking\u2019 gets deleted, and \u2018I saw your team led the Vista Equity deal\u2019 gets a reply.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Connect your Gmail",
    description:
      "One-click Google sign-in. We only request the permissions needed to send, create drafts, and detect replies from metadata. Your inbox stays private.",
  },
  {
    number: "02",
    title: "Add your contacts",
    description:
      "Drop in the name, firm, and email of the banker or consultant you want to reach. Add context: same school, mutual connection, relevant deal. The more you give us, the better the email.",
  },
  {
    number: "03",
    title: "Review, approve, send",
    description:
      "CoffeePing generates a personalized email. Read it, edit it, regenerate it — whatever you want. When it\u2019s ready, hit send. We\u2019ll handle the follow-ups.",
  },
];

export default async function Home() {
  const { userId } = await auth();

  if (userId) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      {/* Navigation */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/10 bg-[#0A0A0F]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="text-xl font-semibold tracking-tight">
            CoffeePing
          </Link>
          <div className="hidden items-center gap-8 md:flex">
            <a
              href="#features"
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              Features
            </a>
            <Link
              href="/pricing"
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              Pricing
            </Link>
            <Link
              href="/security"
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              Security
            </Link>
            <Link
              href="/sign-in"
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              Log In
            </Link>
          </div>
          <Link
            href="/sign-up"
            className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-400"
          >
            Get Started Free
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 pt-32 pb-20 md:pt-44 md:pb-28">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
            Stop sending cold emails
            <br className="hidden sm:block" /> into the void.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/60 md:text-xl">
            CoffeePing is the networking CRM that helps you land coffee chats
            with bankers, consultants, and investors — with AI-written emails
            that actually sound like you, not a robot.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/sign-up"
              className="inline-flex h-12 items-center rounded-lg bg-blue-500 px-8 text-base font-medium text-white transition-colors hover:bg-blue-400"
            >
              Start for Free
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-12 items-center rounded-lg border border-white/20 px-8 text-base font-medium text-white transition-colors hover:border-white/40 hover:bg-white/5"
            >
              See How It Works
            </a>
          </div>
          <p className="mt-6 text-sm text-white/40">
            No credit card required &middot; Free forever on the basic plan
            &middot; Used by students at {UNIVERSITY_COUNT} universities
          </p>
        </div>
      </section>

      {/* Social proof bar */}
      <section className="border-y border-white/10 bg-white/[0.02] px-6 py-12">
        <div className="mx-auto max-w-6xl">
          <p className="mb-8 text-center text-sm font-medium uppercase tracking-wider text-white/40">
            Students from these schools are already networking smarter
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {SCHOOLS.map((school) => (
              <span
                key={school}
                className="text-lg font-semibold text-white/25 transition-colors hover:text-white/50"
              >
                {school}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
            The Problem
          </p>
          <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-5xl">
            You know you need to send 50+ networking emails. You&apos;ve sent 3.
          </h2>
          <div className="mt-8 space-y-6 text-lg leading-relaxed text-white/60">
            <p>
              Every guide says the same thing: network early, network often, send
              cold emails to bankers. But nobody tells you how to actually manage
              it.
            </p>
            <p>
              So you draft one email, agonize over it for 45 minutes, send it,
              forget to follow up, lose track of who you&apos;ve contacted, and
              eventually give up — telling yourself you&apos;ll start again next
              week.
            </p>
            <p>
              Meanwhile, the kid down the hall has coffee chats booked at
              Goldman, Evercore, and Centerview. The difference isn&apos;t
              talent. It&apos;s systems.
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-6xl">
          <div className="mb-16 text-center">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
              How It Works
            </p>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
              Your entire networking workflow. One tool.
            </h2>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-xl border border-white/10 bg-[#12121A] p-8 transition-colors hover:border-white/20"
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
                    <Icon className="h-5 w-5 text-blue-400" />
                  </div>
                  <h3 className="mb-3 text-lg font-semibold">{feature.title}</h3>
                  <p className="leading-relaxed text-white/60">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Differentiation Section */}
      <section className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
            Why CoffeePing
          </p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Built from the other side of the inbox.
          </h2>
          <div className="mt-8 space-y-6 text-lg leading-relaxed text-white/60">
            <p>
              Most networking tools are built by software engineers who&apos;ve
              never received a cold email from a college student. CoffeePing was
              designed by people who get 10 of them a day — and know exactly what
              makes them want to respond (and what makes them hit delete).
            </p>
            <p>
              Every email template, every follow-up sequence, every AI prompt in
              CoffeePing is informed by what actually works in banking and
              consulting networking. Not what some LinkedIn influencer says
              works. What actually works.
            </p>
          </div>
        </div>
        <div className="mx-auto mt-16 grid max-w-4xl gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#12121A] p-8 text-center">
            <p className="text-3xl font-bold text-blue-400 sm:text-4xl">
              4-6 sentences
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              The ideal cold email length. Not a paragraph. Not a novel.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12121A] p-8 text-center">
            <p className="text-3xl font-bold text-blue-400 sm:text-4xl">
              5-7 days
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              The follow-up sweet spot. Sooner is desperate. Later is forgotten.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12121A] p-8 text-center">
            <p className="text-3xl font-bold text-blue-400 sm:text-4xl">
              0 times
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              How often you should say &ldquo;pick your brain&rdquo; in a
              networking email.
            </p>
          </div>
        </div>
      </section>

      {/* Anti-Credit Pitch */}
      <section className="border-y border-white/10 bg-white/[0.02] px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
            Pricing Philosophy
          </p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            No credits. No counting. No anxiety.
          </h2>
          <div className="mt-8 space-y-6 text-lg leading-relaxed text-white/60">
            <p>
              Some tools make you buy credits for every email, every search,
              every action. So you&apos;re sitting there during the most
              stressful recruiting season of your life, wondering if you can
              afford to email one more person.
            </p>
            <p>We think that&apos;s backwards.</p>
            <p>
              CoffeePing Pro gives you unlimited everything — unlimited contacts,
              unlimited AI emails, unlimited follow-up sequences. One flat price.
              Use it as much as you need. The only thing you should be counting
              is coffee chats booked.
            </p>
          </div>
          <div className="mt-10">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-base font-medium text-blue-400 transition-colors hover:text-blue-300"
            >
              See Pricing
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works Steps */}
      <section id="how-it-works" className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-4xl">
          <div className="mb-16 text-center">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
              Get Started in 3 Minutes
            </p>
          </div>
          <div className="space-y-12">
            {STEPS.map((step) => (
              <div
                key={step.number}
                className="flex gap-6 rounded-xl border border-white/10 bg-[#12121A] p-8 md:gap-10"
              >
                <div className="shrink-0">
                  <span className="text-3xl font-bold text-blue-500/30 md:text-4xl">
                    {step.number}
                  </span>
                </div>
                <div>
                  <h3 className="mb-2 text-xl font-semibold">{step.title}</h3>
                  <p className="leading-relaxed text-white/60">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-6 py-24 md:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Recruiting season waits for no one.
          </h2>
          <p className="mt-6 text-lg text-white/60">
            Start building your network today. Your future MD is one email away.
          </p>
          <div className="mt-10">
            <Link
              href="/sign-up"
              className="inline-flex h-14 items-center rounded-lg bg-blue-500 px-10 text-lg font-medium text-white transition-colors hover:bg-blue-400"
            >
              Get Started Free
            </Link>
          </div>
          <p className="mt-6 text-sm text-white/40">
            Free plan available &middot; No credit card required &middot; Set up
            in under 3 minutes
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
            <span className="text-lg font-semibold tracking-tight">
              CoffeePing
            </span>
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-white/40">
              <a
                href="#features"
                className="transition-colors hover:text-white/70"
              >
                Features
              </a>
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

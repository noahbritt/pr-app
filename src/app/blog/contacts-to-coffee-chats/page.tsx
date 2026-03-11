import Link from "next/link";
import type { Metadata } from "next";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title:
    "You Have 50 Contacts. Here's How to Turn Them Into Coffee Chats. | CoffeePing",
  description:
    "A step-by-step guide to converting a list of banker contacts into actual networking conversations — covering personalized outreach, follow-up cadence, and pipeline management.",
  openGraph: {
    title:
      "You Have 50 Contacts. Here's How to Turn Them Into Coffee Chats.",
    description:
      "A step-by-step guide to converting a list of banker contacts into actual networking conversations — covering personalized outreach, follow-up cadence, and pipeline management.",
    type: "article",
  },
};

export default function BlogPost() {
  return (
    <div className="min-h-screen bg-[#0A0A0F] text-white">
      <MarketingNav featuresHref="/#features" />

      <article className="px-6 pt-32 pb-24 md:pt-44 md:pb-32">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 text-sm text-white/40 transition-colors hover:text-white/70"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-400">
            Guide
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-5xl">
            You Have 50 Contacts. Here&apos;s How to Turn Them Into Coffee
            Chats.
          </h1>
          <p className="mt-4 text-sm text-white/40">
            Written by a current investment banking associate
          </p>

          <div className="mt-12 space-y-8 text-lg leading-relaxed text-white/70">
            <p>
              Finding people to network with has never been easier. Between
              alumni directories, LinkedIn, and dedicated contact databases, most
              students can build a list of 50-100 bankers in an afternoon. The
              hard part &mdash; the part nobody talks about &mdash; is what comes
              next.
            </p>
            <p>
              You&apos;re staring at a spreadsheet with 50 names. Now what?
            </p>
            <p>Here&apos;s the system that actually works, step by step.</p>

            {/* Step 1 */}
            <h2 className="!mt-16 text-2xl font-bold text-white">
              Step 1: Prioritize Your List (15 minutes)
            </h2>
            <p>
              Not all contacts are equal. Sort your 50 names into three tiers:
            </p>
            <div className="space-y-4 rounded-xl border border-white/10 bg-[#12121A] p-6">
              <p>
                <span className="font-semibold text-white">
                  Tier 1 (10-15 people):
                </span>{" "}
                Strong connection. Same school, same hometown, mutual contact,
                shared interest. These are your highest-probability responses.
                Email first.
              </p>
              <p>
                <span className="font-semibold text-white">
                  Tier 2 (15-20 people):
                </span>{" "}
                Some connection. Same general background, school in the same
                conference, similar career path. Worth personalizing.
              </p>
              <p>
                <span className="font-semibold text-white">
                  Tier 3 (15-20 people):
                </span>{" "}
                Cold. No obvious connection. Still worth emailing, but calibrate
                expectations &mdash; you&apos;re playing a volume game here.
              </p>
            </div>

            {/* Step 2 */}
            <h2 className="!mt-16 text-2xl font-bold text-white">
              Step 2: Write Emails That Don&apos;t Sound Like Everyone
              Else&apos;s
            </h2>
            <p>
              The #1 reason cold emails fail: they&apos;re identical. Every
              banker who&apos;s been at a desk for 6+ months has seen &ldquo;I
              hope this email finds you well. My name is [X] and I&apos;m a
              [year] at [school] interested in investment banking&rdquo; hundreds
              of times.
            </p>
            <div className="space-y-3">
              <p className="font-semibold text-white">What gets responses:</p>
              <ul className="list-inside list-disc space-y-2 text-white/70">
                <li>
                  <span className="font-medium text-white/90">
                    Specificity over flattery.
                  </span>{" "}
                  &ldquo;I saw your team advised on the [specific deal]&rdquo;
                  beats &ldquo;I&apos;m really impressed by your career
                  trajectory.&rdquo;
                </li>
                <li>
                  <span className="font-medium text-white/90">
                    A human reason to reply.
                  </span>{" "}
                  &ldquo;I noticed we both played lacrosse at Big Ten
                  schools&rdquo; gives them a reason to care about you
                  specifically.
                </li>
                <li>
                  <span className="font-medium text-white/90">
                    A painless ask.
                  </span>{" "}
                  &ldquo;Would you have 15 minutes sometime in the next couple
                  weeks?&rdquo; Not &ldquo;Could we meet for coffee at your
                  convenience?&rdquo;
                </li>
                <li>
                  <span className="font-medium text-white/90">Brevity.</span>{" "}
                  4-6 sentences. If a credit card can&apos;t cover the body
                  text, it&apos;s too long.
                </li>
              </ul>
            </div>
            <div className="space-y-3">
              <p className="font-semibold text-white">What gets deleted:</p>
              <ul className="list-inside list-disc space-y-2 text-white/70">
                <li>
                  &ldquo;I want to pick your brain&rdquo; (nobody wants their
                  brain picked)
                </li>
                <li>Emails longer than one phone screen scroll</li>
                <li>Sending from a personal Gmail instead of a .edu address</li>
                <li>
                  Addressing them by the wrong name (it happens more than you
                  think)
                </li>
              </ul>
            </div>

            <div className="rounded-xl border-l-4 border-blue-500/40 bg-blue-500/5 p-6">
              <p className="text-base text-white/60">
                CoffeePing&apos;s AI generates personalized emails using context
                flags &mdash; same school, mutual connections, recent deals,
                shared interests &mdash; so each email hits the specificity bar
                without requiring 45 minutes of manual research per contact.
              </p>
            </div>

            {/* Step 3 */}
            <h2 className="!mt-16 text-2xl font-bold text-white">
              Step 3: Send From Your Real Email
            </h2>
            <p>
              Bankers are suspicious of email they don&apos;t recognize. Mass
              email tools, third-party senders, and anything with a &ldquo;sent
              via&rdquo; footer signals that you&apos;re blasting everyone on
              the floor.
            </p>
            <p>
              Send from your actual .edu Gmail account. It proves you&apos;re a
              real student at a real school. It threads properly if they reply.
              And it doesn&apos;t get caught in corporate spam filters the way
              bulk tools sometimes do.
            </p>

            <div className="rounded-xl border-l-4 border-blue-500/40 bg-blue-500/5 p-6">
              <p className="text-base text-white/60">
                CoffeePing connects to your Gmail and sends from your actual
                inbox &mdash; your name, your .edu address, no third-party
                footers.
              </p>
            </div>

            {/* Step 4 */}
            <h2 className="!mt-16 text-2xl font-bold text-white">
              Step 4: Follow Up (This Is Where 80% of Students Fail)
            </h2>
            <p>
              Most students send one email and move on. That&apos;s a mistake
              &mdash; and the data backs it up. A single polite follow-up 5-7
              days later roughly doubles your response rate. Many bankers fully
              intend to respond, get buried in deal work, and forget. A
              follow-up isn&apos;t annoying &mdash; it&apos;s a reminder.
            </p>
            <div className="rounded-xl border border-white/10 bg-[#12121A] p-6">
              <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-white/40">
                Follow-up template that works
              </p>
              <p className="italic text-white/60">
                &ldquo;Hi [Name], I wanted to bump this to the top of your inbox
                &mdash; I know things get busy. Would still love to chat if you
                have a few minutes in the coming weeks. No worries at all if the
                timing doesn&apos;t work.&rdquo;
              </p>
            </div>
            <p>
              That&apos;s it. Short, low-pressure, human. Send one follow-up. If
              no response after two attempts total, move on.
            </p>

            <div className="rounded-xl border-l-4 border-blue-500/40 bg-blue-500/5 p-6">
              <p className="text-base text-white/60">
                CoffeePing automates this. If your contact doesn&apos;t respond
                within your configured window, it drafts a follow-up for your
                approval. Nothing sends without you reviewing it first.
              </p>
            </div>

            {/* Step 5 */}
            <h2 className="!mt-16 text-2xl font-bold text-white">
              Step 5: Track Everything (Or Lose Track of Everything)
            </h2>
            <p>
              At 50 contacts, you will lose track. You&apos;ll email the same
              person twice. You&apos;ll forget to follow up with someone who
              opened your email three times. You&apos;ll let a warm lead go cold
              because you didn&apos;t notice their reply buried in your inbox.
            </p>
            <p>
              You need a system. A spreadsheet works but requires manual
              discipline that most people don&apos;t maintain past week two. A
              purpose-built pipeline tracker is better &mdash; it updates
              automatically when you send, when someone replies, and when a
              follow-up is due.
            </p>
            <div className="space-y-3">
              <p className="font-semibold text-white">
                The minimum you need to track:
              </p>
              <ul className="list-inside list-disc space-y-2 text-white/70">
                <li>Contact name, firm, group</li>
                <li>Email sent date</li>
                <li>Follow-up sent (yes/no/date)</li>
                <li>Response received (yes/no/date)</li>
                <li>
                  Status: Not contacted &rarr; Email sent &rarr; Follow-up sent
                  &rarr; Responded &rarr; Meeting booked
                </li>
              </ul>
            </div>

            <div className="rounded-xl border-l-4 border-blue-500/40 bg-blue-500/5 p-6">
              <p className="text-base text-white/60">
                CoffeePing&apos;s pipeline dashboard does this automatically.
                Every email you send, every reply you receive, every follow-up
                that fires &mdash; all tracked without you opening a
                spreadsheet.
              </p>
            </div>

            {/* The Math */}
            <h2 className="!mt-16 text-2xl font-bold text-white">The Math</h2>
            <p>
              If you start with 50 contacts and execute this system well:
            </p>
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#12121A] p-6">
              <p>
                <span className="font-semibold text-white">~40</span> emails
                actually sent (some contacts will have bad addresses or leave
                their firm)
              </p>
              <p>
                <span className="font-semibold text-white">~6-8</span>{" "}
                responses (15-20% response rate with personalization +
                follow-ups)
              </p>
              <p>
                <span className="font-semibold text-white">~4-6</span> coffee
                chats booked (~60-75% of responses convert to calls)
              </p>
              <p>
                <span className="font-semibold text-white">~1-2</span> people
                who actively help you in recruiting (warm advocates, resume
                passes, internal referrals)
              </p>
            </div>
            <p>
              That&apos;s the pipeline. One or two people in your corner at a
              firm is often all it takes. But you don&apos;t get there by
              sending 3 emails and quitting. You get there by executing a system
              across 50 contacts consistently over 4-8 weeks.
            </p>

            {/* CTA */}
            <div className="!mt-16 rounded-xl border border-white/10 bg-[#12121A] p-8 text-center">
              <p className="text-lg text-white/70">
                CoffeePing is the networking CRM that handles steps 2-5
                automatically. Add your contacts, review AI-generated emails,
                approve and send from your Gmail, and let the system manage
                follow-ups and pipeline tracking.
              </p>
              <div className="mt-6">
                <Link
                  href="/sign-up"
                  className="inline-flex h-12 items-center rounded-lg bg-blue-500 px-8 text-base font-medium text-white transition-colors hover:bg-blue-400"
                >
                  Start for Free
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>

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
              <Link
                href="/privacy"
                className="transition-colors hover:text-white/70"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="transition-colors hover:text-white/70"
              >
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

"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { PRICING_CONFIG } from "@/config/pricing";

const FREE_FEATURES = [
  "5 contacts",
  "10 AI-generated emails per month",
  "Basic email editor",
  "Contact tracking dashboard",
];

const FREE_NOT_INCLUDED = [
  "No automated follow-up sequences",
  "No advanced personalization flags",
  "No priority email support",
];

const PRO_FEATURES = [
  "Unlimited contacts",
  "Unlimited AI-generated emails",
  "Automated follow-up sequences",
  "Advanced personalization flags (same school, mutual connections, firm news, custom)",
  "Full pipeline dashboard",
  "Gmail integration — send from your real inbox",
  "AES-256-GCM encrypted credentials",
  "Priority email support",
  "Export all your data anytime",
];

export function PricingCards() {
  const [billingPeriod, setBillingPeriod] = useState<"season" | "monthly">(
    "season"
  );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="grid gap-8 md:grid-cols-2">
        {/* Free Card */}
        <div className="flex flex-col rounded-2xl border border-white/10 bg-[#12121A] p-8">
          <h3 className="text-lg font-semibold">Free</h3>
          <div className="mt-4 flex items-baseline gap-1">
                <span className="text-5xl font-bold">$0</span>
          </div>
          <p className="mt-1 text-sm text-white/40">forever</p>
          <p className="mt-4 text-white/60">Try before you commit</p>

          <ul className="mt-8 space-y-3 flex-1">
            {FREE_FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <span className="text-sm text-white/80">{feature}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 border-t border-white/10 pt-6">
            <ul className="space-y-2">
              {FREE_NOT_INCLUDED.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm text-white/30"
                >
                  <span className="mt-0.5 shrink-0">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/sign-up"
            className="mt-8 inline-flex h-12 items-center justify-center rounded-lg border border-white/20 text-base font-medium text-white transition-colors hover:border-white/40 hover:bg-white/5"
          >
            Get Started Free
          </Link>
          <p className="mt-3 text-center text-xs text-white/40">
            No credit card required
          </p>
        </div>

        {/* Pro Card */}
        <div className="relative flex flex-col rounded-2xl border border-blue-500/40 bg-[#12121A] p-8 shadow-[0_0_40px_-12px_rgba(59,130,246,0.15)]">
          <div className="absolute -top-3 right-8">
            <span className="rounded-full bg-blue-500 px-3 py-1 text-xs font-semibold text-white">
              BEST VALUE
            </span>
          </div>

          <h3 className="text-lg font-semibold">Pro</h3>

          {/* Billing toggle */}
          <div className="mt-4 flex items-center gap-1 rounded-lg bg-white/5 p-1">
            <button
              onClick={() => setBillingPeriod("season")}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                billingPeriod === "season"
                  ? "bg-blue-500 text-white"
                  : "text-white/50 hover:text-white/70"
              }`}
            >
              Season Pass
            </button>
            <button
              onClick={() => setBillingPeriod("monthly")}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                billingPeriod === "monthly"
                  ? "bg-blue-500 text-white"
                  : "text-white/50 hover:text-white/70"
              }`}
            >
              Monthly
            </button>
          </div>

          <div className="mt-6 flex items-baseline gap-1">
            {billingPeriod === "season" ? (
              <>
                <span className="text-5xl font-bold">${PRICING_CONFIG.seasonPriceUsd}</span>
                <span className="text-white/40">/one-time</span>
              </>
            ) : (
              <>
                <span className="text-5xl font-bold">${PRICING_CONFIG.monthlyPriceUsd}</span>
                <span className="text-white/40">/mo</span>
              </>
            )}
          </div>

          {billingPeriod === "season" ? (
            <div className="mt-2 flex items-center gap-2">
              <p className="text-sm text-white/60">
                {PRICING_CONFIG.seasonMonths} months of full access
              </p>
              <span className="rounded-full bg-green-500/20 px-2 py-0.5 text-xs font-semibold text-green-400">
                SAVE {PRICING_CONFIG.seasonSavingsPercent}%
              </span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-white/60">Cancel anytime</p>
          )}

          {billingPeriod === "season" && (
            <p className="mt-1 text-sm text-white/40">
              Cover the entire recruiting cycle
            </p>
          )}

          <ul className="mt-8 space-y-3 flex-1">
            {PRO_FEATURES.map((feature) => (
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
            Start Pro
          </Link>
          <p className="mt-3 text-center text-xs text-white/40">
            {PRICING_CONFIG.trialDays}-day free trial &middot; Cancel anytime
          </p>
        </div>
      </div>
    </div>
  );
}

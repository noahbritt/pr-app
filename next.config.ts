import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const clerkCustomDomain = "https://clerk.coffeeping.io";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline' https://*.clerk.com https://*.clerk.accounts.dev ${clerkCustomDomain} https://accounts.google.com https://apis.google.com https://challenges.cloudflare.com https://us.i.posthog.com https://*.sentry.io`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  `connect-src 'self' https://*.clerk.com https://*.clerk.accounts.dev ${clerkCustomDomain} https://api.clerk.com https://*.supabase.co https://*.supabase.com https://oauth2.googleapis.com https://www.googleapis.com https://challenges.cloudflare.com https://api.anthropic.com https://vitals.vercel-insights.com https://us.i.posthog.com https://us.posthog.com https://*.ingest.sentry.io`,
  `frame-src 'self' https://*.clerk.com https://*.clerk.accounts.dev ${clerkCustomDomain} https://accounts.google.com https://challenges.cloudflare.com`,
  "form-action 'self' https://accounts.google.com",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
  automaticVercelMonitors: true,
});

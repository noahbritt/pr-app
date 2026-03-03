import type { NextConfig } from "next";

const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.com https://*.clerk.accounts.dev https://accounts.google.com https://apis.google.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https://*.clerk.com https://*.clerk.accounts.dev https://api.clerk.com https://*.supabase.co https://*.supabase.com https://oauth2.googleapis.com https://www.googleapis.com https://api.anthropic.com https://vitals.vercel-insights.com",
  "frame-src 'self' https://*.clerk.com https://*.clerk.accounts.dev https://accounts.google.com https://challenges.cloudflare.com",
  "form-action 'self' https://accounts.google.com",
  "worker-src 'self' blob:",
];

// upgrade-insecure-requests breaks localhost dev (forces HTTP → HTTPS)
if (process.env.NODE_ENV === "production") {
  cspDirectives.push("upgrade-insecure-requests");
}

const contentSecurityPolicy = cspDirectives.join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Auth pages: no CSP — Clerk's embedded components need full network access
        source: "/sign-in/:path*",
        headers: securityHeaders,
      },
      {
        source: "/sign-up/:path*",
        headers: securityHeaders,
      },
      {
        // Everything else: full CSP
        source: "/((?!sign-in|sign-up).*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          ...securityHeaders,
        ],
      },
    ];
  },
};

export default nextConfig;

import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Define public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/inngest(.*)", // Inngest webhook endpoint
  "/security", // Public security info page
  "/pricing", // Public pricing page
  "/privacy", // Public privacy policy
  "/terms", // Public terms
]);

function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    // Keep nonce support, but allow inline scripts for Clerk auth pages compatibility.
    `script-src 'self' 'nonce-${nonce}' 'unsafe-inline' https://*.clerk.com https://*.clerk.accounts.dev https://accounts.google.com https://apis.google.com`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https://*.clerk.com https://*.clerk.accounts.dev https://api.clerk.com https://*.supabase.co https://*.supabase.com https://oauth2.googleapis.com https://www.googleapis.com https://api.anthropic.com https://vitals.vercel-insights.com",
    "frame-src 'self' https://*.clerk.com https://*.clerk.accounts.dev https://accounts.google.com",
    "form-action 'self' https://accounts.google.com",
    "upgrade-insecure-requests",
  ].join("; ");
}

export default clerkMiddleware(async (auth, req) => {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", csp);

  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  return response;
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};

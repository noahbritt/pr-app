import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { exchangeCodeForTokens } from "@/lib/gmail/client";
import { getOrCreateUser, updateUserGoogleTokens } from "@/lib/auth";
import { verifyAndDecodeState } from "@/lib/security/oauth-state";

// GET /api/auth/google/callback - Handle OAuth callback
export async function GET(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.redirect(
        new URL("/sign-in?error=unauthorized", request.url)
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    // State is required — reject if missing
    if (!state) {
      return NextResponse.redirect(
        new URL("/settings?error=missing_state", request.url)
      );
    }

    // Verify HMAC-signed state and extract payload
    let from: string | undefined;
    try {
      const stateData = verifyAndDecodeState(state);
      from = stateData.from;

      if (stateData.clerkId !== clerkId) {
        const redirectBase = stateData.from === "onboarding" ? "/onboarding" : "/settings";
        return NextResponse.redirect(
          new URL(`${redirectBase}?error=state_mismatch`, request.url)
        );
      }

      // Check if state is not too old (5 minutes)
      if (Date.now() - stateData.timestamp > 5 * 60 * 1000) {
        const redirectBase = stateData.from === "onboarding" ? "/onboarding" : "/settings";
        return NextResponse.redirect(
          new URL(`${redirectBase}?error=state_expired`, request.url)
        );
      }
    } catch {
      return NextResponse.redirect(
        new URL("/settings?error=invalid_state", request.url)
      );
    }

    const redirectBase = from === "onboarding" ? "/onboarding" : "/settings";

    if (error) {
      console.error("OAuth error:", error);
      return NextResponse.redirect(
        new URL(`${redirectBase}?error=oauth_${error}`, request.url)
      );
    }

    if (!code) {
      return NextResponse.redirect(
        new URL(`${redirectBase}?error=no_code`, request.url)
      );
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      return NextResponse.redirect(
        new URL(`${redirectBase}?error=no_token`, request.url)
      );
    }

    // Get or create user
    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.redirect(
        new URL(`${redirectBase}?error=user_not_found`, request.url)
      );
    }

    // Save tokens to database (encrypted via updateUserGoogleTokens)
    const saved = await updateUserGoogleTokens(
      user.id,
      tokens.access_token,
      tokens.refresh_token || undefined
    );

    if (!saved) {
      return NextResponse.redirect(
        new URL(`${redirectBase}?error=save_failed`, request.url)
      );
    }

    // Redirect with success message
    return NextResponse.redirect(
      new URL(`${redirectBase}?gmail_connected=true`, request.url)
    );
  } catch (error) {
    console.error("Error in OAuth callback:", error);
    return NextResponse.redirect(
      new URL("/settings?error=callback_failed", request.url)
    );
  }
}

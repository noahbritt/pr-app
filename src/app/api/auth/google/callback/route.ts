import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { exchangeCodeForTokens } from "@/lib/gmail/client";
import { getOrCreateUser, updateUserGoogleTokens } from "@/lib/auth";
import { verifyAndDecodeState } from "@/lib/security/oauth-state";

function resolveRedirectBase(request: NextRequest, stateFrom?: string): "/onboarding" | "/settings" {
  if (stateFrom === "onboarding") {
    return "/onboarding";
  }

  const cookieFrom = request.cookies.get("oauth_from")?.value;
  return cookieFrom === "onboarding" ? "/onboarding" : "/settings";
}

function redirectWithFlowContext(
  request: NextRequest,
  path: string,
  stateFrom?: string
) {
  const redirectBase = resolveRedirectBase(request, stateFrom);
  const response = NextResponse.redirect(new URL(`${redirectBase}${path}`, request.url));
  response.cookies.delete("oauth_from");
  return response;
}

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
      return redirectWithFlowContext(request, "?error=missing_state");
    }

    // Verify HMAC-signed state and extract payload
    let from: string | undefined;
    try {
      const stateData = verifyAndDecodeState(state);
      from = stateData.from;

      if (stateData.clerkId !== clerkId) {
        return redirectWithFlowContext(request, "?error=state_mismatch", stateData.from);
      }

      // Check if state is not too old (5 minutes)
      if (Date.now() - stateData.timestamp > 5 * 60 * 1000) {
        return redirectWithFlowContext(request, "?error=state_expired", stateData.from);
      }
    } catch {
      return redirectWithFlowContext(request, "?error=invalid_state", from);
    }

    if (error) {
      console.error("OAuth error:", error);
      return redirectWithFlowContext(request, `?error=oauth_${error}`, from);
    }

    if (!code) {
      return redirectWithFlowContext(request, "?error=no_code", from);
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      return redirectWithFlowContext(request, "?error=no_token", from);
    }

    // Get or create user
    const user = await getOrCreateUser();
    if (!user) {
      return redirectWithFlowContext(request, "?error=user_not_found", from);
    }

    // Save tokens to database (encrypted via updateUserGoogleTokens)
    const saved = await updateUserGoogleTokens(
      user.id,
      tokens.access_token,
      tokens.refresh_token || undefined
    );

    if (!saved) {
      return redirectWithFlowContext(request, "?error=save_failed", from);
    }

    // Redirect with success message
    return redirectWithFlowContext(request, "?gmail_connected=true", from);
  } catch (error) {
    console.error("Error in OAuth callback:", error);
    return redirectWithFlowContext(request, "?error=callback_failed");
  }
}

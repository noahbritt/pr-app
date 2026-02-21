import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { exchangeCodeForTokens } from "@/lib/gmail/client";
import { getOrCreateUser } from "@/lib/auth";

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

    if (error) {
      console.error("OAuth error:", error);
      return NextResponse.redirect(
        new URL(`/settings?error=oauth_${error}`, request.url)
      );
    }

    if (!code) {
      return NextResponse.redirect(
        new URL("/settings?error=no_code", request.url)
      );
    }

    // Verify state
    if (state) {
      try {
        const stateData = JSON.parse(Buffer.from(state, "base64").toString());
        if (stateData.clerkId !== clerkId) {
          return NextResponse.redirect(
            new URL("/settings?error=state_mismatch", request.url)
          );
        }
        // Check if state is not too old (5 minutes)
        if (Date.now() - stateData.timestamp > 5 * 60 * 1000) {
          return NextResponse.redirect(
            new URL("/settings?error=state_expired", request.url)
          );
        }
      } catch {
        return NextResponse.redirect(
          new URL("/settings?error=invalid_state", request.url)
        );
      }
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      return NextResponse.redirect(
        new URL("/settings?error=no_token", request.url)
      );
    }

    // Get or create user
    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.redirect(
        new URL("/settings?error=user_not_found", request.url)
      );
    }

    // Save tokens to database
    const { error: updateError } = await supabaseAdmin
      .from("users")
      .update({
        google_access_token: tokens.access_token,
        google_refresh_token: tokens.refresh_token || user.google_refresh_token,
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("Error saving tokens:", updateError);
      return NextResponse.redirect(
        new URL("/settings?error=save_failed", request.url)
      );
    }

    // Redirect to settings with success message
    return NextResponse.redirect(
      new URL("/settings?gmail_connected=true", request.url)
    );
  } catch (error) {
    console.error("Error in OAuth callback:", error);
    return NextResponse.redirect(
      new URL("/settings?error=callback_failed", request.url)
    );
  }
}

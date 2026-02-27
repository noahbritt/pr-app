import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getGoogleAuthUrl } from "@/lib/gmail/client";
import { createSignedState } from "@/lib/security/oauth-state";

// GET /api/auth/google - Start OAuth flow
export async function GET(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const from = request.nextUrl.searchParams.get("from") || undefined;

    // Generate HMAC-signed OAuth state parameter
    const state = createSignedState({ clerkId, timestamp: Date.now(), from });

    const authUrl = getGoogleAuthUrl(state);

    return NextResponse.redirect(authUrl);
  } catch (error) {
    console.error("Error starting OAuth flow:", error);
    return NextResponse.json(
      { error: "Failed to start Google authentication" },
      { status: 500 }
    );
  }
}

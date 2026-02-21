import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getGoogleAuthUrl } from "@/lib/gmail/client";

// GET /api/auth/google - Start OAuth flow
export async function GET() {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Generate OAuth URL with state parameter for security
    const state = Buffer.from(
      JSON.stringify({ clerkId, timestamp: Date.now() })
    ).toString("base64");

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

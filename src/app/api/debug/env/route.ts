import { NextResponse } from "next/server";
import { google } from "googleapis";

export async function GET() {
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`
  );

  const url = client.generateAuthUrl({
    access_type: "offline",
    scope: ["https://www.googleapis.com/auth/gmail.send"],
    state: "debug",
  });

  return NextResponse.json({
    hasGoogleClientId: !!process.env.GOOGLE_CLIENT_ID,
    googleClientIdLength: process.env.GOOGLE_CLIENT_ID?.length || 0,
    googleClientIdPrefix: process.env.GOOGLE_CLIENT_ID?.substring(0, 10) || "EMPTY",
    redirectUri: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/google/callback`,
    generatedUrlIncluesClientId: url.includes("client_id="),
    generatedUrlSnippet: url.substring(0, 200),
  });
}

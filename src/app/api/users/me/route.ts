import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { decryptToken, isTokenDecryptionError } from "@/lib/security/token-encryption";
import { z } from "zod";

const updateUserSchema = z.object({
  full_name: z.string().min(1).max(200).optional(),
  preferences: z
    .object({
      school: z.string().max(200).optional(),
      graduation_year: z.string().max(20).optional(),
      major: z.string().max(200).optional(),
      background_summary: z.string().max(2000).optional(),
      default_follow_up_delay: z.number().int().min(1).max(30).optional(),
      max_follow_ups: z.number().int().min(1).max(5).optional(),
      email_signature: z.string().max(1000).optional(),
      onboarding_completed: z.boolean().optional(),
    })
    .optional(),
  gdpr_consent_version: z.string().max(20).optional(),
  data_processing_agreed: z.boolean().optional(),
});

async function getGmailConnectionState(user: {
  google_access_token: string | null;
  google_refresh_token: string | null;
}) {
  if (!user.google_access_token) {
    return {
      gmail_connected: false,
      gmail_reconnect_required: false,
    };
  }

  try {
    await decryptToken(user.google_access_token);

    if (user.google_refresh_token) {
      await decryptToken(user.google_refresh_token);
    }

    return {
      gmail_connected: true,
      gmail_reconnect_required: false,
    };
  } catch (error) {
    if (isTokenDecryptionError(error)) {
      return {
        gmail_connected: false,
        gmail_reconnect_required: true,
      };
    }

    console.error("Error verifying Gmail token health:", error);
    return {
      gmail_connected: false,
      gmail_reconnect_required: false,
    };
  }
}

// GET /api/users/me - Get current user
export async function GET() {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Don't return tokens
    const { google_access_token, google_refresh_token, ...safeUser } = user;
    void google_refresh_token;

    return NextResponse.json({
      ...safeUser,
      ...(await getGmailConnectionState({ google_access_token, google_refresh_token })),
    });
  } catch (error) {
    console.error("Error in GET /api/users/me:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/users/me - Update current user
export async function PATCH(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const validationResult = updateUserSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = { ...validationResult.data };

    // Merge preferences if provided
    if (updateData.preferences) {
      updateData.preferences = {
        ...(user.preferences || {}),
        ...(updateData.preferences as Record<string, unknown>),
      };
    }

    // Auto-set gdpr_consent_at when consent fields are provided
    if (updateData.gdpr_consent_version || updateData.data_processing_agreed) {
      updateData.gdpr_consent_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from("users")
      .update(updateData)
      .eq("id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating user:", error);
      return NextResponse.json(
        { error: "Failed to update user" },
        { status: 500 }
      );
    }

    // Don't return tokens
    const { google_access_token, google_refresh_token, ...safeData } = data;
    void google_refresh_token;

    return NextResponse.json({
      ...safeData,
      ...(await getGmailConnectionState({ google_access_token, google_refresh_token })),
    });
  } catch (error) {
    console.error("Error in PATCH /api/users/me:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

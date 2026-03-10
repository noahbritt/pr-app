import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { decryptToken } from "@/lib/security/encryption";

async function revokeGoogleToken(token: string, tokenType: "access" | "refresh") {
  const response = await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `token=${encodeURIComponent(token)}`,
  });

  if (!response.ok) {
    throw new Error(`Failed to revoke ${tokenType} token (HTTP ${response.status})`);
  }
}

export async function DELETE() {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const email = user.email;

    // Revoke Google OAuth tokens if they exist.
    // Revoke refresh token first, then access token.
    if (user.google_refresh_token || user.google_access_token) {
      try {
        if (user.google_refresh_token) {
          const refreshToken = await decryptToken(user.google_refresh_token);
          await revokeGoogleToken(refreshToken, "refresh");
        }

        if (user.google_access_token) {
          const accessToken = await decryptToken(user.google_access_token);
          await revokeGoogleToken(accessToken, "access");
        }
      } catch (error) {
        // Continue with deletion even if revocation fails
        console.error("Failed to revoke Google OAuth tokens:", error);
      }
    }

    // Tombstone the Clerk user ID before deleting app data so the account
    // cannot be silently recreated by a still-valid session.
    const { error: tombstoneError } = await supabaseAdmin
      .from("deleted_clerk_users")
      .upsert(
        {
          clerk_id: clerkId,
          email,
          deleted_at: new Date().toISOString(),
        },
        { onConflict: "clerk_id" }
      );

    if (tombstoneError) {
      console.error("Error tombstoning deleted Clerk user:", tombstoneError);
      return NextResponse.json(
        { error: "Failed to delete account" },
        { status: 500 }
      );
    }

    // Delete user row — cascades to all related data via foreign keys
    const { error } = await supabaseAdmin
      .from("users")
      .delete()
      .eq("id", user.id);

    if (error) {
      console.error("Error deleting user:", error);

      // Roll back the tombstone so a failed delete does not lock the user out
      // while their app data still exists.
      const { error: tombstoneCleanupError } = await supabaseAdmin
        .from("deleted_clerk_users")
        .delete()
        .eq("clerk_id", clerkId);

      if (tombstoneCleanupError) {
        console.error(
          "Failed to remove deleted Clerk user tombstone after delete failure:",
          tombstoneCleanupError
        );
      }

      return NextResponse.json(
        { error: "Failed to delete account" },
        { status: 500 }
      );
    }

    try {
      const client = await clerkClient();
      await client.users.deleteUser(clerkId);
    } catch (error) {
      console.error("Failed to delete Clerk user after app data deletion:", error);
    }

    return NextResponse.json({ success: true, message: "Account and all associated data deleted." });
  } catch (error) {
    console.error("Error deleting account:", error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}

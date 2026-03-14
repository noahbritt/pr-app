import { auth, currentUser } from "@clerk/nextjs/server";
import { supabaseAdmin } from "./supabase/server";
import { encryptToken, CURRENT_KEY_VERSION } from "@/lib/security/encryption";
import { getTokenEncryptionProvider } from "@/lib/env";
import type { User } from "@/types/database";

async function getDeletedUserTombstone(clerkId: string) {
  const { data, error } = await supabaseAdmin
    .from("deleted_clerk_users")
    .select("clerk_id")
    .eq("clerk_id", clerkId)
    .maybeSingle();

  if (error) {
    console.error("Error checking deleted user tombstone:", error);
    return null;
  }

  return data;
}

// Get or create user in our database
export async function getOrCreateUser(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const deletedUser = await getDeletedUserTombstone(userId);
  if (deletedUser) {
    return null;
  }

  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  // Try to get existing user
  const { data: existingUser, error: fetchError } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("clerk_id", userId)
    .single();

  if (existingUser) {
    return existingUser as User;
  }

  // If not found, create new user
  if (fetchError?.code === "PGRST116") {
    const { data: newUser, error: createError } = await supabaseAdmin
      .from("users")
      .insert({
        clerk_id: userId,
        email: clerkUser.emailAddresses[0]?.emailAddress || "",
        full_name: `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim(),
      })
      .select()
      .single();

    if (createError) {
      // A concurrent first request may have inserted the row after our initial read.
      if (createError.code === "23505") {
        const { data: racedUser, error: retryError } = await supabaseAdmin
          .from("users")
          .select("*")
          .eq("clerk_id", userId)
          .single();

        if (racedUser) {
          return racedUser as User;
        }

        console.error("User creation raced but retry fetch failed:", retryError);
        return null;
      }

      console.error("Error creating user:", createError);
      return null;
    }

    return newUser as User;
  }

  console.error("Error fetching user:", fetchError);
  return null;
}

// Update user's Google OAuth tokens
export async function updateUserGoogleTokens(
  userId: string,
  accessToken: string,
  refreshToken?: string
): Promise<boolean> {
  const updateData: {
    google_access_token: string;
    google_refresh_token?: string;
    encryption_key_version: number;
    token_encryption_provider: "env" | "gcp-kms";
    token_last_reencrypted_at: string;
  } = {
    google_access_token: await encryptToken(accessToken),
    encryption_key_version: CURRENT_KEY_VERSION,
    token_encryption_provider: getTokenEncryptionProvider(),
    token_last_reencrypted_at: new Date().toISOString(),
  };

  if (refreshToken) {
    updateData.google_refresh_token = await encryptToken(refreshToken);
  }

  const { error } = await supabaseAdmin
    .from("users")
    .update(updateData)
    .eq("id", userId);

  if (error) {
    console.error("Error updating Google tokens:", error);
    return false;
  }

  return true;
}

import { auth, currentUser } from "@clerk/nextjs/server";
import { supabaseAdmin } from "./supabase/server";
import { encryptToken, CURRENT_KEY_VERSION } from "@/lib/security/encryption";
import type { User } from "@/types/database";

// Get or create user in our database
export async function getOrCreateUser(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) return null;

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
      console.error("Error creating user:", createError);
      return null;
    }

    return newUser as User;
  }

  console.error("Error fetching user:", fetchError);
  return null;
}

// Get user by Clerk ID
export async function getUserByClerkId(clerkId: string): Promise<User | null> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("clerk_id", clerkId)
    .single();

  if (error) {
    console.error("Error fetching user by clerk ID:", error);
    return null;
  }

  return data as User;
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
  } = {
    google_access_token: encryptToken(accessToken),
    encryption_key_version: CURRENT_KEY_VERSION,
  };

  if (refreshToken) {
    updateData.google_refresh_token = encryptToken(refreshToken);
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

// Check if user has connected Gmail
export async function hasGmailConnected(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("google_access_token")
    .eq("id", userId)
    .single();

  if (error) {
    return false;
  }

  return !!data?.google_access_token;
}

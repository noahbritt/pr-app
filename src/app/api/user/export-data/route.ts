import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";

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

    // Fetch all user data in parallel
    const [contacts, sequences, emails, interactions, contextFlags, auditLog] =
      await Promise.all([
        supabaseAdmin
          .from("contacts")
          .select("*")
          .eq("user_id", user.id),
        supabaseAdmin
          .from("sequences")
          .select("*")
          .eq("user_id", user.id),
        supabaseAdmin
          .from("emails")
          .select("*")
          .eq("user_id", user.id),
        supabaseAdmin
          .from("interactions")
          .select("*")
          .eq("user_id", user.id),
        supabaseAdmin
          .from("context_flags")
          .select("*, contacts!inner(user_id)")
          .eq("contacts.user_id", user.id),
        supabaseAdmin
          .from("email_audit_log")
          .select("*")
          .eq("user_id", user.id),
      ]);

    // Build export — strip encrypted tokens from user profile
    const { google_access_token, google_refresh_token, ...safeProfile } = user;
    void google_access_token;
    void google_refresh_token;

    const exportData = {
      exported_at: new Date().toISOString(),
      profile: safeProfile,
      contacts: contacts.data || [],
      context_flags: (contextFlags.data || []).map(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        ({ contacts: _rel, ...flag }) => flag
      ),
      sequences: sequences.data || [],
      emails: emails.data || [],
      interactions: interactions.data || [],
      audit_log: auditLog.data || [],
    };

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="coffeeping-data-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error) {
    console.error("Error exporting user data:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 }
    );
  }
}

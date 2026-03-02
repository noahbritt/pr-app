import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

// Validation schema for creating a context flag
const createFlagSchema = z.object({
  flag_type: z.enum([
    "same_school",
    "same_hometown",
    "mutual_connection",
    "firm_news",
    "shared_interest",
    "previous_interaction",
    "custom",
  ]),
  flag_value: z.string().min(1, "Flag value is required").max(500),
});

// POST /api/contacts/[id]/flags - Add a context flag to a contact
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { id: contactId } = await params;

    // Verify contact belongs to user
    const { data: contact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const body = await request.json();
    const validationResult = createFlagSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("context_flags")
      .insert({
        contact_id: contactId,
        ...validationResult.data,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating context flag:", error);
      return NextResponse.json(
        { error: "Failed to create context flag" },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Error in POST /api/contacts/[id]/flags:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/contacts/[id]/flags?flagId=xxx - Delete a context flag
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { id: contactId } = await params;
    const flagId = request.nextUrl.searchParams.get("flagId");

    if (!flagId) {
      return NextResponse.json(
        { error: "flagId query parameter is required" },
        { status: 400 }
      );
    }

    // Verify contact belongs to user
    const { data: contact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const { error } = await supabaseAdmin
      .from("context_flags")
      .delete()
      .eq("id", flagId)
      .eq("contact_id", contactId);

    if (error) {
      console.error("Error deleting context flag:", error);
      return NextResponse.json(
        { error: "Failed to delete context flag" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in DELETE /api/contacts/[id]/flags:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

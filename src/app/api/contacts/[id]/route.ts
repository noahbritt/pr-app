import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

// Validation schema for updating a contact
const updateContactSchema = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name: z.string().min(1).max(100).optional(),
  email: z.string().email().max(254).optional(),
  firm: z.string().min(1).max(200).optional(),
  title: z.string().min(1).max(200).optional(),
  group_name: z.string().max(200).optional().nullable(),
  school: z.string().max(200).optional().nullable(),
  linkedin_url: z.string().url().max(500).optional().nullable().or(z.literal("")),
  tags: z.array(z.string().max(50)).max(20).optional(),
  notes: z.string().max(5000).optional().nullable(),
  status: z
    .enum([
      "not_contacted",
      "emailed",
      "follow_up_sent",
      "replied",
      "meeting_scheduled",
      "passed",
    ])
    .optional(),
  status_notes: z.string().max(1000).optional().nullable(),
});

// GET /api/contacts/[id] - Get a single contact
export async function GET(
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

    const { id } = await params;

    const { data, error } = await supabaseAdmin
      .from("contacts")
      .select("*, context_flags(*), sequences(*, emails(*))")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          { error: "Contact not found" },
          { status: 404 }
        );
      }
      console.error("Error fetching contact:", error);
      return NextResponse.json(
        { error: "Failed to fetch contact" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in GET /api/contacts/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PUT /api/contacts/[id] - Update a contact
export async function PUT(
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

    const { id } = await params;
    const body = await request.json();
    const validationResult = updateContactSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    // Check that contact belongs to user
    const { data: existingContact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!existingContact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Clean up the data - convert empty strings to null for nullable fields
    const updateData: Record<string, unknown> = { ...validationResult.data };
    if (updateData.linkedin_url === "") {
      updateData.linkedin_url = null;
    }

    // If status is being changed, update status_changed_at
    if (validationResult.data.status) {
      updateData.status_changed_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from("contacts")
      .update(updateData)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating contact:", error);
      return NextResponse.json(
        { error: "Failed to update contact" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in PUT /api/contacts/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/contacts/[id] - Delete a contact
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

    const { id } = await params;

    // Check that contact belongs to user
    const { data: existingContact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!existingContact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const { error } = await supabaseAdmin
      .from("contacts")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Error deleting contact:", error);
      return NextResponse.json(
        { error: "Failed to delete contact" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in DELETE /api/contacts/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

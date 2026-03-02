import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

const updateInteractionSchema = z.object({
  interactionType: z
    .enum([
      "call",
      "coffee_chat",
      "video_call",
      "in_person",
      "email_reply",
      "linkedin_message",
      "other",
    ])
    .optional(),
  interactionDate: z.string().optional(),
  durationMinutes: z.number().int().min(1).max(480).optional().nullable(),
  summary: z.string().max(500).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
  followUpItems: z.array(z.string().max(500)).max(20).optional().nullable(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

// DELETE /api/interactions/[id]
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const { error } = await supabaseAdmin
      .from("interactions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Error deleting interaction:", error);
      return NextResponse.json(
        { error: "Failed to delete interaction" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in DELETE /api/interactions/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/interactions/[id]
export async function PATCH(request: NextRequest, { params }: RouteParams) {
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
    const validationResult = updateInteractionSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    const data = validationResult.data;

    if (data.interactionType !== undefined)
      updates.interaction_type = data.interactionType;
    if (data.interactionDate !== undefined)
      updates.interaction_date = data.interactionDate;
    if (data.durationMinutes !== undefined)
      updates.duration_minutes = data.durationMinutes;
    if (data.summary !== undefined) updates.summary = data.summary;
    if (data.notes !== undefined) updates.notes = data.notes;
    if (data.followUpItems !== undefined)
      updates.follow_up_items = data.followUpItems;

    const { data: interaction, error } = await supabaseAdmin
      .from("interactions")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating interaction:", error);
      return NextResponse.json(
        { error: "Failed to update interaction" },
        { status: 500 }
      );
    }

    return NextResponse.json(interaction);
  } catch (error) {
    console.error("Error in PATCH /api/interactions/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

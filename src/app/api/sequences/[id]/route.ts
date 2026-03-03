import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

const updateSequenceSchema = z.object({
  status: z.enum(["active", "paused", "completed", "cancelled"]).optional(),
  follow_up_delay_days: z.number().int().min(1).max(30).optional(),
  max_follow_ups: z.number().int().min(1).max(5).optional(),
});

// GET /api/sequences/[id] - Get a single sequence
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
      .from("sequences")
      .select(`
        *,
        contact:contacts(*),
        emails(*)
      `)
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          { error: "Sequence not found" },
          { status: 404 }
        );
      }
      console.error("Error fetching sequence:", error);
      return NextResponse.json(
        { error: "Failed to fetch sequence" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in GET /api/sequences/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/sequences/[id] - Update a sequence
export async function PATCH(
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
    const validationResult = updateSequenceSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    // Check that sequence belongs to user
    const { data: existingSequence } = await supabaseAdmin
      .from("sequences")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!existingSequence) {
      return NextResponse.json(
        { error: "Sequence not found" },
        { status: 404 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("sequences")
      .update(validationResult.data)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating sequence:", error);
      return NextResponse.json(
        { error: "Failed to update sequence" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in PATCH /api/sequences/[id]:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

const createInteractionSchema = z.object({
  contactId: z.string().uuid(),
  interactionType: z.enum([
    "call",
    "coffee_chat",
    "video_call",
    "in_person",
    "email_reply",
    "linkedin_message",
    "other",
  ]),
  interactionDate: z.string(),
  durationMinutes: z.number().int().min(1).max(480).optional(),
  summary: z.string().max(500).optional(),
  notes: z.string().max(5000).optional(),
  followUpItems: z.array(z.string().max(500)).max(20).optional(),
});

// GET /api/interactions?contactId=xxx - Get interactions for a contact
export async function GET(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const contactId = searchParams.get("contactId");

    let query = supabaseAdmin
      .from("interactions")
      .select("*")
      .eq("user_id", user.id)
      .order("interaction_date", { ascending: false });

    if (contactId) {
      query = query.eq("contact_id", contactId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching interactions:", error);
      return NextResponse.json(
        { error: "Failed to fetch interactions" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in GET /api/interactions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/interactions - Create a new interaction
export async function POST(request: NextRequest) {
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
    const validationResult = createInteractionSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const {
      contactId,
      interactionType,
      interactionDate,
      durationMinutes,
      summary,
      notes,
      followUpItems,
    } = validationResult.data;

    // Verify contact belongs to user
    const { data: contact } = await supabaseAdmin
      .from("contacts")
      .select("id")
      .eq("id", contactId)
      .eq("user_id", user.id)
      .single();

    if (!contact) {
      return NextResponse.json(
        { error: "Contact not found" },
        { status: 404 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("interactions")
      .insert({
        user_id: user.id,
        contact_id: contactId,
        interaction_type: interactionType,
        interaction_date: interactionDate,
        duration_minutes: durationMinutes,
        summary,
        notes,
        follow_up_items: followUpItems,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating interaction:", error);
      return NextResponse.json(
        { error: "Failed to create interaction" },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Error in POST /api/interactions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

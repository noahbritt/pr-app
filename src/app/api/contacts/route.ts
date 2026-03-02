import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";
import { z } from "zod";

/** Strip PostgREST filter metacharacters and cap length to prevent filter injection. */
function sanitizeSearchParam(raw: string): string {
  return raw.replace(/[,.()"'\\]/g, "").slice(0, 100);
}

// Validation schema for creating a contact
const createContactSchema = z.object({
  first_name: z.string().min(1, "First name is required").max(100),
  last_name: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("Invalid email address").max(254),
  firm: z.string().min(1, "Firm is required").max(200),
  title: z.string().min(1, "Title is required").max(200),
  group_name: z.string().max(200).optional(),
  school: z.string().max(200).optional(),
  linkedin_url: z.string().url().max(500).optional().or(z.literal("")),
  tags: z.array(z.string().max(50)).max(20).optional(),
  notes: z.string().max(5000).optional(),
});

// GET /api/contacts - List all contacts for the current user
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

    // Parse query parameters for filtering
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const firm = searchParams.get("firm");
    const search = searchParams.get("search");

    let query = supabaseAdmin
      .from("contacts")
      .select("*, context_flags(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (status) {
      query = query.eq("status", status);
    }

    if (firm) {
      query = query.eq("firm", firm);
    }

    if (search) {
      const sanitized = sanitizeSearchParam(search);
      query = query.or(
        `first_name.ilike.%${sanitized}%,last_name.ilike.%${sanitized}%,email.ilike.%${sanitized}%,firm.ilike.%${sanitized}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching contacts:", error);
      return NextResponse.json(
        { error: "Failed to fetch contacts" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in GET /api/contacts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/contacts - Create a new contact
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
    const validationResult = createContactSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const contactData = {
      ...validationResult.data,
      user_id: user.id,
      linkedin_url: validationResult.data.linkedin_url || null,
      tags: validationResult.data.tags || [],
    };

    const { data, error } = await supabaseAdmin
      .from("contacts")
      .insert(contactData)
      .select()
      .single();

    if (error) {
      console.error("Error creating contact:", error);
      return NextResponse.json(
        { error: "Failed to create contact" },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Error in POST /api/contacts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

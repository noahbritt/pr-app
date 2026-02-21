import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getOrCreateUser } from "@/lib/auth";

// POST /api/sequences/pause-all - Pause all active sequences for the user
export async function POST() {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getOrCreateUser();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Update all active sequences to paused
    const { data, error } = await supabaseAdmin
      .from("sequences")
      .update({ status: "paused" })
      .eq("user_id", user.id)
      .eq("status", "active")
      .select();

    if (error) {
      console.error("Error pausing sequences:", error);
      return NextResponse.json(
        { error: "Failed to pause sequences" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      count: data?.length || 0,
    });
  } catch (error) {
    console.error("Error in POST /api/sequences/pause-all:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

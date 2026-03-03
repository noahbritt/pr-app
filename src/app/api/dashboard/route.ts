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

    // Get contacts by status
    const { data: contacts } = await supabaseAdmin
      .from("contacts")
      .select("id, status, first_name, last_name, email, firm, title")
      .eq("user_id", user.id);

    const statusCounts = {
      not_contacted: 0,
      emailed: 0,
      follow_up_sent: 0,
      replied: 0,
      meeting_scheduled: 0,
      passed: 0,
    };

    const contactsByStatus: Record<string, typeof contacts> = {
      not_contacted: [],
      emailed: [],
      follow_up_sent: [],
      replied: [],
      meeting_scheduled: [],
      passed: [],
    };

    contacts?.forEach((contact) => {
      statusCounts[contact.status as keyof typeof statusCounts]++;
      contactsByStatus[contact.status]?.push(contact);
    });

    // Get emails sent this week
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const { count: emailsSentThisWeek } = await supabaseAdmin
      .from("emails")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "sent")
      .gte("actual_sent_at", oneWeekAgo.toISOString());

    // Get pending sequence emails that need attention
    const { data: pendingDrafts } = await supabaseAdmin
      .from("emails")
      .select(`
        id, subject, created_at, step_number,
        contact:contacts(id, first_name, last_name, email, firm)
      `)
      .eq("user_id", user.id)
      .in("status", ["draft", "approved"])
      .order("created_at", { ascending: false })
      .limit(5);

    // Get active sequences needing attention (follow-ups ready)
    const { data: activeSequences } = await supabaseAdmin
      .from("sequences")
      .select(`
        id, current_step, max_follow_ups, follow_up_delay_days, updated_at,
        contact:contacts(id, first_name, last_name, firm),
        emails(step_number, actual_sent_at, status)
      `)
      .eq("user_id", user.id)
      .eq("status", "active");

    // Calculate response rate
    const totalContacted =
      statusCounts.emailed +
      statusCounts.follow_up_sent +
      statusCounts.replied +
      statusCounts.meeting_scheduled;
    const totalResponded = statusCounts.replied + statusCounts.meeting_scheduled;
    const responseRate =
      totalContacted > 0 ? (totalResponded / totalContacted) * 100 : 0;

    return NextResponse.json({
      stats: {
        total_contacts: contacts?.length || 0,
        ...statusCounts,
        emails_sent_this_week: emailsSentThisWeek || 0,
        response_rate: Math.round(responseRate * 10) / 10,
      },
      contactsByStatus,
      pendingDrafts: pendingDrafts || [],
      activeSequences: activeSequences || [],
    });
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}

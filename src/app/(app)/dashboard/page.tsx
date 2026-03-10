"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Mail,
  TrendingUp,
  Clock,
  Plus,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CONTACT_STATUS_LABELS,
  DASHBOARD_PIPELINE_COLORS,
  DASHBOARD_PIPELINE_STATUSES,
} from "@/constants/statuses";
import { ContactAvatar } from "@/components/shared/contact-avatar";
import { toast } from "sonner";

interface DashboardData {
  stats: {
    total_contacts: number;
    not_contacted: number;
    emailed: number;
    follow_up_sent: number;
    replied: number;
    meeting_scheduled: number;
    passed: number;
    emails_sent_this_week: number;
    response_rate: number;
  };
  contactsByStatus: Record<
    string,
    Array<{
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      firm: string;
      title: string;
    }>
  >;
  pendingDrafts: Array<{
    id: string;
    subject: string;
    created_at: string;
    step_number: number;
    contact: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      firm: string;
    };
  }>;
  activeSequences: Array<{
    id: string;
    current_step: number;
    max_follow_ups: number;
    contact: {
      id: string;
      first_name: string;
      last_name: string;
      firm: string;
    };
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/dashboard");
      if (!response.ok) throw new Error("Failed to fetch dashboard");
      const dashboardData = await response.json();
      setData(dashboardData);
    } catch (error) {
      console.error("Error fetching dashboard:", error);
      toast.error("Failed to load dashboard");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-white/60">Loading dashboard...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-12">
        <p className="text-white/60">Failed to load dashboard</p>
        <Button
          variant="outline"
          className="border-white/15 bg-white/5 text-white hover:bg-white/10"
          onClick={fetchDashboard}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-white/60">
            Track your networking pipeline at a glance
          </p>
        </div>
        <Link href="/contacts">
          <Button className="bg-blue-500 hover:bg-blue-400">
            <Plus className="mr-2 h-4 w-4" />
            Add Contact
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/contacts">
          <Card className="cursor-pointer border-white/10 bg-[#12121A] transition-colors hover:border-white/20 hover:bg-white/[0.04]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/60">
                Total Contacts
              </CardTitle>
              <Users className="h-4 w-4 text-white/45" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-white">{data.stats.total_contacts}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/sequences">
          <Card className="cursor-pointer border-white/10 bg-[#12121A] transition-colors hover:border-white/20 hover:bg-white/[0.04]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/60">
                Emails This Week
              </CardTitle>
              <Mail className="h-4 w-4 text-white/45" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-white">
                {data.stats.emails_sent_this_week}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/contacts?status=replied">
          <Card className="cursor-pointer border-white/10 bg-[#12121A] transition-colors hover:border-white/20 hover:bg-white/[0.04]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/60">
                Response Rate
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-white/45" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-white">{data.stats.response_rate}%</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/contacts?status=meeting_scheduled">
          <Card className="cursor-pointer border-white/10 bg-[#12121A] transition-colors hover:border-white/20 hover:bg-white/[0.04]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/60">
                Meetings Scheduled
              </CardTitle>
              <Clock className="h-4 w-4 text-white/45" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-indigo-300">
                {data.stats.meeting_scheduled}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Active Sequences & Pending Drafts Section */}
      {(data.pendingDrafts.length > 0 || data.activeSequences.length > 0) && (
        <Card className="border-blue-400/20 bg-[#101722]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Mail className="h-5 w-5 text-blue-300" />
              {data.pendingDrafts.length > 0 ? "Scheduled Follow-ups" : "Active Outreach"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.pendingDrafts.map((draft) => (
              <div
                key={draft.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 p-3"
              >
                <div className="flex items-center gap-3">
                  <ContactAvatar
                    firstName={draft.contact.first_name}
                    lastName={draft.contact.last_name}
                    className="h-8 w-8"
                    fallbackClassName="text-sm"
                  />
                  <div>
                    <p className="text-sm font-medium text-white">
                      {draft.step_number === 0
                        ? "Draft email"
                        : `Follow-up #${draft.step_number}`}{" "}
                      for {draft.contact.first_name} {draft.contact.last_name}
                    </p>
                    <p className="text-xs text-white/60">
                      {draft.contact.firm}
                    </p>
                  </div>
                </div>
                <Link href={`/compose/${draft.contact.id}`}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/15 bg-white/5 text-white hover:bg-white/10"
                  >
                    Review
                    <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            ))}

            {data.activeSequences.length > 0 && data.pendingDrafts.length === 0 && (
              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 p-3">
                <p className="text-sm text-white/70">
                  {data.activeSequences.length} contact{data.activeSequences.length > 1 ? "s" : ""} being tracked for follow-ups
                </p>
                <Link href="/sequences">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/15 bg-white/5 text-white hover:bg-white/10"
                  >
                    View Sequences
                    <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Pipeline View */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Pipeline</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {DASHBOARD_PIPELINE_STATUSES.map((status) => (
            <Card key={status} className={`${DASHBOARD_PIPELINE_COLORS[status]} border-2 shadow-none`}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm font-medium text-white">
                  <span>{CONTACT_STATUS_LABELS[status]}</span>
                  <Badge variant="secondary" className="bg-black/25 text-white/90">
                    {data.stats[status as keyof typeof data.stats]}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.contactsByStatus[status]?.slice(0, 3).map((contact) => (
                  <Link
                    key={contact.id}
                    href={`/contacts/${contact.id}`}
                    className="block rounded-md border border-white/10 bg-white/5 p-2 transition-colors hover:bg-white/10"
                  >
                    <p className="truncate text-sm font-medium text-white">
                      {contact.first_name} {contact.last_name}
                    </p>
                    <p className="truncate text-xs text-white/60">
                      {contact.firm}
                    </p>
                  </Link>
                ))}
                {(data.stats[status as keyof typeof data.stats] as number) >
                  3 && (
                  <Link
                    href={`/contacts?status=${status}`}
                    className="block text-center text-xs text-white/60 hover:text-white/85"
                  >
                    +
                    {(data.stats[status as keyof typeof data.stats] as number) -
                      3}{" "}
                    more
                  </Link>
                )}
                {data.contactsByStatus[status]?.length === 0 && (
                  <p className="py-2 text-center text-xs text-white/45">
                    No contacts
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/contacts">
          <Button variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10">
            View All Contacts
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
        <Link href="/sequences">
          <Button variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10">
            Manage Sequences
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Mail,
  TrendingUp,
  Clock,
  Plus,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

const statusLabels: Record<string, string> = {
  not_contacted: "Not Contacted",
  emailed: "Emailed",
  follow_up_sent: "Follow-up Sent",
  replied: "Replied",
  meeting_scheduled: "Meeting Scheduled",
};

const statusColors: Record<string, string> = {
  not_contacted: "bg-gray-100 border-gray-300",
  emailed: "bg-blue-50 border-blue-300",
  follow_up_sent: "bg-yellow-50 border-yellow-300",
  replied: "bg-green-50 border-green-300",
  meeting_scheduled: "bg-purple-50 border-purple-300",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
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
    };

    fetchDashboard();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500">Loading dashboard...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500">Failed to load dashboard</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">
            Track your networking pipeline at a glance
          </p>
        </div>
        <Link href="/contacts">
          <Button className="bg-amber-600 hover:bg-amber-700">
            <Plus className="mr-2 h-4 w-4" />
            Add Contact
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/contacts">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                Total Contacts
              </CardTitle>
              <Users className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{data.stats.total_contacts}</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/sequences">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                Emails This Week
              </CardTitle>
              <Mail className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {data.stats.emails_sent_this_week}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/contacts?status=replied">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                Response Rate
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{data.stats.response_rate}%</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/contacts?status=meeting_scheduled">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">
                Meetings Scheduled
              </CardTitle>
              <Clock className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">
                {data.stats.meeting_scheduled}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Active Sequences & Pending Drafts Section */}
      {(data.pendingDrafts.length > 0 || data.activeSequences.length > 0) && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-800">
              <Mail className="h-5 w-5" />
              {data.pendingDrafts.length > 0 ? "Drafts Ready for Review" : "Active Outreach"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.pendingDrafts.map((draft) => (
              <div
                key={draft.id}
                className="flex items-center justify-between rounded-lg bg-white p-3 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-amber-100 text-amber-700 text-sm">
                      {draft.contact.first_name[0]}
                      {draft.contact.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">
                      {draft.step_number === 0
                        ? "Draft email"
                        : `Follow-up #${draft.step_number}`}{" "}
                      for {draft.contact.first_name} {draft.contact.last_name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {draft.contact.firm}
                    </p>
                  </div>
                </div>
                <Link href={`/compose/${draft.contact.id}`}>
                  <Button size="sm" variant="outline">
                    Review
                    <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            ))}

            {data.activeSequences.length > 0 && data.pendingDrafts.length === 0 && (
              <div className="flex items-center justify-between rounded-lg bg-white p-3 shadow-sm">
                <p className="text-sm text-gray-600">
                  {data.activeSequences.length} contact{data.activeSequences.length > 1 ? "s" : ""} being tracked for follow-ups
                </p>
                <Link href="/sequences">
                  <Button size="sm" variant="outline">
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
        <h2 className="text-lg font-semibold text-gray-900">Pipeline</h2>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
          {Object.entries(statusLabels).map(([status, label]) => (
            <Card key={status} className={`${statusColors[status]} border-2`}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm font-medium">
                  <span>{label}</span>
                  <Badge variant="secondary">
                    {data.stats[status as keyof typeof data.stats]}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.contactsByStatus[status]?.slice(0, 3).map((contact) => (
                  <Link
                    key={contact.id}
                    href={`/contacts/${contact.id}`}
                    className="block rounded-md bg-white p-2 shadow-sm hover:shadow transition-shadow"
                  >
                    <p className="text-sm font-medium truncate">
                      {contact.first_name} {contact.last_name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {contact.firm}
                    </p>
                  </Link>
                ))}
                {(data.stats[status as keyof typeof data.stats] as number) >
                  3 && (
                  <Link
                    href={`/contacts?status=${status}`}
                    className="block text-center text-xs text-gray-500 hover:text-gray-700"
                  >
                    +
                    {(data.stats[status as keyof typeof data.stats] as number) -
                      3}{" "}
                    more
                  </Link>
                )}
                {data.contactsByStatus[status]?.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-2">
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
          <Button variant="outline">
            View All Contacts
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
        <Link href="/sequences">
          <Button variant="outline">
            Manage Sequences
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}

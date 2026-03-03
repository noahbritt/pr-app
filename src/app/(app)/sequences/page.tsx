"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  MoreHorizontal,
  Play,
  Pause,
  XCircle,
  CheckCircle,
  Mail,
  Plus,
} from "lucide-react";
import { SEQUENCE_STATUS_COLORS } from "@/constants/statuses";
import { toast } from "sonner";

interface SequenceWithRelations {
  id: string;
  status: string;
  current_step: number;
  max_follow_ups: number;
  follow_up_delay_days: number;
  created_at: string;
  updated_at: string;
  contact: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    firm: string;
    title: string;
    status: string;
  };
  emails: {
    id: string;
    step_number: number;
    status: string;
    subject: string;
    scheduled_send_at: string | null;
    actual_sent_at: string | null;
  }[];
}

export default function SequencesPage() {
  const newSequenceHref = "/contacts?new=1";
  const [sequences, setSequences] = useState<SequenceWithRelations[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchSequences = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") {
        params.set("status", statusFilter);
      }

      const response = await fetch(`/api/sequences?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch sequences");

      const data = await response.json();
      setSequences(data);
    } catch (error) {
      console.error("Error fetching sequences:", error);
      toast.error("Failed to load sequences");
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchSequences();
  }, [fetchSequences]);

  const handleUpdateStatus = async (
    sequenceId: string,
    newStatus: string
  ) => {
    try {
      const response = await fetch(`/api/sequences/${sequenceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) throw new Error("Failed to update sequence");

      toast.success(`Sequence ${newStatus}`);
      fetchSequences();
    } catch (error) {
      console.error("Error updating sequence:", error);
      toast.error("Failed to update sequence");
    }
  };

  const activeCount = sequences.filter((s) => s.status === "active").length;
  const pausedCount = sequences.filter((s) => s.status === "paused").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sequences</h1>
          <p className="text-sm text-gray-500">
            Manage your email sequences and follow-ups
          </p>
        </div>
        <Link href={newSequenceHref}>
          <Button className="bg-blue-500 hover:bg-blue-400">
            <Plus className="mr-2 h-4 w-4" />
            New Sequence
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Active Sequences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-300">{activeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Paused
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-sky-400">{pausedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Sequences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{sequences.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Sequences Table */}
      {isLoading ? (
        <div className="rounded-lg border bg-white p-8 text-center text-gray-500">
          Loading sequences...
        </div>
      ) : sequences.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <p className="text-gray-500">No sequences found</p>
          <p className="mt-1 text-sm text-gray-400">
            Start a sequence by adding a contact, then composing your first email
          </p>
          <div className="mt-4">
            <Link href={newSequenceHref}>
              <Button className="bg-blue-500 hover:bg-blue-400">
                <Plus className="mr-2 h-4 w-4" />
                New Sequence
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
        {/* Mobile card view */}
        <div className="space-y-3 md:hidden">
          {sequences.map((sequence) => {
            const sentEmails = sequence.emails.filter(
              (e) => e.status === "sent"
            ).length;
            const totalSteps = sequence.max_follow_ups + 1;

            return (
              <div key={sequence.id} className="rounded-lg border bg-white p-4">
                <div className="flex items-start justify-between">
                  <Link
                    href={`/contacts/${sequence.contact.id}`}
                    className="flex items-center gap-3"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-blue-500/15 text-blue-300">
                        {sequence.contact.first_name[0]}
                        {sequence.contact.last_name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">
                        {sequence.contact.first_name}{" "}
                        {sequence.contact.last_name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {sequence.contact.firm}
                      </p>
                    </div>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="shrink-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/compose/${sequence.contact.id}`}>
                          <Mail className="mr-2 h-4 w-4" />
                          Compose Email
                        </Link>
                      </DropdownMenuItem>
                      {sequence.status === "paused" && (
                        <DropdownMenuItem
                          onClick={() =>
                            handleUpdateStatus(sequence.id, "active")
                          }
                        >
                          <Play className="mr-2 h-4 w-4" />
                          Resume
                        </DropdownMenuItem>
                      )}
                      {sequence.status === "active" && (
                        <DropdownMenuItem
                          onClick={() =>
                            handleUpdateStatus(sequence.id, "paused")
                          }
                        >
                          <Pause className="mr-2 h-4 w-4" />
                          Pause
                        </DropdownMenuItem>
                      )}
                      {(sequence.status === "active" ||
                        sequence.status === "paused") && (
                        <>
                          <DropdownMenuItem
                            onClick={() =>
                              handleUpdateStatus(sequence.id, "completed")
                            }
                          >
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Mark Completed
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={() =>
                              handleUpdateStatus(sequence.id, "cancelled")
                            }
                          >
                            <XCircle className="mr-2 h-4 w-4" />
                            Cancel
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Badge className={SEQUENCE_STATUS_COLORS[sequence.status as keyof typeof SEQUENCE_STATUS_COLORS]}>
                    {sequence.status.charAt(0).toUpperCase() +
                      sequence.status.slice(1)}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-gray-200">
                    <div
                      className="h-2 rounded-full bg-blue-500"
                      style={{
                        width: `${(sentEmails / totalSteps) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-sm text-gray-500">
                    {sentEmails}/{totalSteps}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop table view */}
        <div className="hidden rounded-lg border bg-white md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Last Activity</TableHead>
                <TableHead>Next Step</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sequences.map((sequence) => {
                const sentEmails = sequence.emails.filter(
                  (e) => e.status === "sent"
                ).length;
                const totalSteps = sequence.max_follow_ups + 1;
                const lastEmail = sequence.emails
                  .filter((e) => e.actual_sent_at)
                  .sort(
                    (a, b) =>
                      new Date(b.actual_sent_at!).getTime() -
                      new Date(a.actual_sent_at!).getTime()
                  )[0];

                return (
                  <TableRow key={sequence.id}>
                    <TableCell>
                      <Link
                        href={`/contacts/${sequence.contact.id}`}
                        className="flex items-center gap-3 hover:underline"
                      >
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-blue-500/15 text-blue-300">
                            {sequence.contact.first_name[0]}
                            {sequence.contact.last_name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">
                            {sequence.contact.first_name}{" "}
                            {sequence.contact.last_name}
                          </p>
                          <p className="text-sm text-gray-500">
                            {sequence.contact.firm}
                          </p>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge className={SEQUENCE_STATUS_COLORS[sequence.status as keyof typeof SEQUENCE_STATUS_COLORS]}>
                        {sequence.status.charAt(0).toUpperCase() +
                          sequence.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded-full bg-gray-200">
                          <div
                            className="h-2 rounded-full bg-blue-500"
                            style={{
                              width: `${(sentEmails / totalSteps) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="text-sm text-gray-500">
                          {sentEmails}/{totalSteps}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {lastEmail?.actual_sent_at ? (
                        <span className="text-sm text-gray-600">
                          {format(
                            new Date(lastEmail.actual_sent_at),
                            "MMM d, yyyy"
                          )}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {sequence.status === "active" &&
                      sentEmails < totalSteps ? (
                        <span className="text-sm text-gray-600">
                          {sequence.current_step === 0
                            ? "Initial email"
                            : `Follow-up #${sequence.current_step + 1}`}
                        </span>
                      ) : sequence.status === "completed" ? (
                        <span className="text-sm text-indigo-300">
                          Completed
                        </span>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/compose/${sequence.contact.id}`}>
                              <Mail className="mr-2 h-4 w-4" />
                              Compose Email
                            </Link>
                          </DropdownMenuItem>
                          {sequence.status === "paused" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleUpdateStatus(sequence.id, "active")
                              }
                            >
                              <Play className="mr-2 h-4 w-4" />
                              Resume
                            </DropdownMenuItem>
                          )}
                          {sequence.status === "active" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleUpdateStatus(sequence.id, "paused")
                              }
                            >
                              <Pause className="mr-2 h-4 w-4" />
                              Pause
                            </DropdownMenuItem>
                          )}
                          {(sequence.status === "active" ||
                            sequence.status === "paused") && (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  handleUpdateStatus(sequence.id, "completed")
                                }
                              >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Mark Completed
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-red-600"
                                onClick={() =>
                                  handleUpdateStatus(sequence.id, "cancelled")
                                }
                              >
                                <XCircle className="mr-2 h-4 w-4" />
                                Cancel
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        </>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  ExternalLink,
  Building2,
  Briefcase,
  GraduationCap,
  Edit,
  Play,
  Pause,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ContextFlagsSection } from "./context-flags-section";
import { EditContactDialog } from "./edit-contact-dialog";
import { EmailTimeline } from "./email-timeline";
import { StatusUpdateDialog } from "./status-update-dialog";
import { InteractionsSection } from "./interactions-section";
import { ContactAvatar } from "@/components/shared/contact-avatar";
import type { ContactWithSequence, ContactStatus } from "@/types/database";
import { CONTACT_STATUS_COLORS, CONTACT_STATUS_LABELS } from "@/constants/statuses";
import { formatFollowUpDelay } from "@/lib/scheduling";
import { toast } from "sonner";

interface ContactDetailProps {
  contactId: string;
}

export function ContactDetail({ contactId }: ContactDetailProps) {
  const [contact, setContact] = useState<ContactWithSequence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [isPausingSequence, setIsPausingSequence] = useState(false);
  const router = useRouter();

  const fetchContact = useCallback(async () => {
    try {
      const response = await fetch(`/api/contacts/${contactId}`);
      if (!response.ok) {
        if (response.status === 404) {
          router.push("/contacts");
          return;
        }
        throw new Error("Failed to fetch contact");
      }
      const data = await response.json();
      setContact(data);
    } catch (error) {
      console.error("Error fetching contact:", error);
      toast.error("Failed to load contact");
    } finally {
      setIsLoading(false);
    }
  }, [contactId, router]);

  const updateContactStatus = async (newStatus: ContactStatus, statusNotes?: string) => {
    if (!contact) return;

    try {
      const response = await fetch(`/api/contacts/${contact.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          status_notes: statusNotes || null,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update contact status");
      }

      // If marking as replied or passed, also pause any active sequences
      if (newStatus === "replied" || newStatus === "passed") {
        const activeSequence = contact.sequences?.find((s) => s.status === "active");
        if (activeSequence) {
          await fetch(`/api/sequences/${activeSequence.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "completed" }),
          });
        }
      }

      toast.success(`Contact marked as ${newStatus.replace("_", " ")}`);
      fetchContact();
    } catch (error) {
      console.error("Error updating contact:", error);
      toast.error("Failed to update contact status");
      throw error;
    }
  };

  const pauseActiveSequence = async () => {
    if (!contact || isPausingSequence) return;
    const active = contact.sequences?.find((s) => s.status === "active");
    if (!active) return;

    setIsPausingSequence(true);
    try {
      const response = await fetch(`/api/sequences/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paused" }),
      });
      if (!response.ok) {
        throw new Error("Failed to pause sequence");
      }
      toast.success("Sequence paused");
      await fetchContact();
    } catch (error) {
      console.error("Error pausing sequence:", error);
      toast.error("Failed to pause sequence");
    } finally {
      setIsPausingSequence(false);
    }
  };

  useEffect(() => {
    fetchContact();
  }, [fetchContact]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-white/50">Loading contact...</p>
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-white/50">Contact not found</p>
      </div>
    );
  }

  const activeSequence = contact.sequences?.find((s) => s.status === "active");
  const pausedSequence = contact.sequences?.find((s) => s.status === "paused");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link href="/contacts">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <ContactAvatar
            firstName={contact.first_name}
            lastName={contact.last_name}
            className="h-12 w-12 sm:h-14 sm:w-14"
            fallbackClassName="text-xl"
          />
          <div>
            <h1 className="text-2xl font-bold text-white">
              {contact.first_name} {contact.last_name}
            </h1>
            <p className="text-white/50">{contact.email}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button variant="outline" onClick={() => setIsEditDialogOpen(true)} className="w-full sm:w-auto">
            <Edit className="mr-2 h-4 w-4" />
            Edit
          </Button>
          <Link href={`/compose/${contact.id}`} className="block">
            <Button className="w-full bg-blue-500 hover:bg-blue-400">
              <Mail className="mr-2 h-4 w-4" />
              Compose Email
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Contact Information
                <Badge className={CONTACT_STATUS_COLORS[contact.status]}>
                  {CONTACT_STATUS_LABELS[contact.status]}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-white/40" />
                  <div>
                    <p className="text-sm text-white/50">Firm</p>
                    <p className="font-medium">{contact.firm}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Briefcase className="h-5 w-5 text-white/40" />
                  <div>
                    <p className="text-sm text-white/50">Title</p>
                    <p className="font-medium">{contact.title}</p>
                  </div>
                </div>
                {contact.group_name && (
                  <div className="flex items-center gap-3">
                    <Briefcase className="h-5 w-5 text-white/40" />
                    <div>
                      <p className="text-sm text-white/50">Group</p>
                      <p className="font-medium">{contact.group_name}</p>
                    </div>
                  </div>
                )}
                {contact.school && (
                  <div className="flex items-center gap-3">
                    <GraduationCap className="h-5 w-5 text-white/40" />
                    <div>
                      <p className="text-sm text-white/50">School</p>
                      <p className="font-medium">{contact.school}</p>
                    </div>
                  </div>
                )}
              </div>

              {contact.linkedin_url && (
                <>
                  <Separator />
                  <a
                    href={contact.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-blue-400 hover:underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                    View LinkedIn Profile
                  </a>
                </>
              )}

              {contact.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm font-medium text-white/50 mb-2">
                      Notes
                    </p>
                    <p className="text-white/70 whitespace-pre-wrap">
                      {contact.notes}
                    </p>
                  </div>
                </>
              )}

              {contact.tags && contact.tags.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm font-medium text-white/50 mb-2">
                      Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {contact.tags.map((tag, index) => (
                        <Badge key={index} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Context Flags */}
          <ContextFlagsSection
            contactId={contact.id}
            flags={contact.context_flags || []}
            onUpdate={fetchContact}
          />

          {/* Email History */}
          <EmailTimeline
            emails={contact.sequences?.flatMap((s) => s.emails) || []}
            contactFirstName={contact.first_name}
            contactId={contact.id}
            sequencePaused={contact.sequences?.some((s) => s.status === "paused") || false}
          />

          {/* Interactions/Meetings */}
          <InteractionsSection
            contactId={contact.id}
            contactFirstName={contact.first_name}
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Sequence Status */}
          <Card>
            <CardHeader>
              <CardTitle>Sequence Status</CardTitle>
            </CardHeader>
            <CardContent>
              {activeSequence ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-blue-500/15 text-blue-300">
                      Active
                    </Badge>
                    <span className="text-sm text-white/50">
                      Step {activeSequence.current_step + 1} of{" "}
                      {activeSequence.max_follow_ups + 1}
                    </span>
                  </div>
                  <p className="text-sm text-white/60">
                    Follow-up cadence: {formatFollowUpDelay(activeSequence.follow_up_delay_days)} if no
                    reply
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={pauseActiveSequence}
                    disabled={isPausingSequence}
                  >
                    <Pause className="mr-2 h-4 w-4" />
                    {isPausingSequence ? "Pausing..." : "Pause Sequence"}
                  </Button>
                </div>
              ) : pausedSequence ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-sky-500/15 text-sky-300">
                      Paused
                    </Badge>
                    <span className="text-sm text-white/50">
                      Step {pausedSequence.current_step + 1} of{" "}
                      {pausedSequence.max_follow_ups + 1}
                    </span>
                  </div>
                  <p className="text-sm text-white/60">
                    Sequence paused. Resume to continue sending follow-ups.
                  </p>
                  <Link href={`/compose/${contact.id}`} className="block">
                    <Button className="w-full bg-blue-500 hover:bg-blue-400">
                      <Play className="mr-2 h-4 w-4" />
                      Resume Sequence
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-white/50">
                    No active sequence for this contact.
                  </p>
                  <Link href={`/compose/${contact.id}`} className="block">
                    <Button className="w-full bg-blue-500 hover:bg-blue-400">
                      <Play className="mr-2 h-4 w-4" />
                      Start Sequence
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => setIsStatusDialogOpen(true)}
              >
                <Edit className="mr-2 h-4 w-4" />
                Update Status
              </Button>

              {contact.status_notes && (
                <div className="rounded-md bg-white/5 p-3 text-sm">
                  <p className="text-xs text-white/50 mb-1">Status Notes:</p>
                  <p className="text-white/70">{contact.status_notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <EditContactDialog
        contact={contact}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onUpdate={fetchContact}
      />

      <StatusUpdateDialog
        open={isStatusDialogOpen}
        onOpenChange={setIsStatusDialogOpen}
        currentStatus={contact.status}
        onUpdate={updateContactStatus}
      />
    </div>
  );
}

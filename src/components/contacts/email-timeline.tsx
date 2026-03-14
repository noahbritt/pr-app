"use client";

import { format, formatDistanceToNow, isPast } from "date-fns";
import {
  Check,
  Clock,
  Mail,
  MessageSquare,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Email {
  id: string;
  sequence_id: string;
  step_number: number;
  subject: string;
  body_draft: string;
  body_final: string | null;
  status: string;
  scheduled_send_at: string | null;
  actual_sent_at: string | null;
  created_at: string;
}

interface EmailTimelineProps {
  emails: Email[];
  contactFirstName: string;
  contactId: string;
  sequencePaused?: boolean;
}

const statusConfig: Record<string, {
  label: string;
  color: string;
  icon: React.ElementType;
  bgColor: string;
}> = {
  sent: {
    label: "Sent",
    color: "text-blue-300",
    icon: Check,
    bgColor: "bg-blue-500/15",
  },
  approved: {
    label: "Scheduled",
    color: "text-blue-300",
    icon: Clock,
    bgColor: "bg-blue-500/15",
  },
  draft: {
    label: "Draft",
    color: "text-white/60",
    icon: Mail,
    bgColor: "bg-white/10",
  },
  reply_detected: {
    label: "Cancelled — Reply Received",
    color: "text-indigo-300",
    icon: MessageSquare,
    bgColor: "bg-indigo-500/15",
  },
  failed: {
    label: "Failed",
    color: "text-red-300",
    icon: AlertCircle,
    bgColor: "bg-red-500/15",
  },
  generating: {
    label: "Generating",
    color: "text-sky-400",
    icon: Clock,
    bgColor: "bg-sky-500/15",
  },
  paused: {
    label: "Paused",
    color: "text-yellow-300",
    icon: Clock,
    bgColor: "bg-yellow-500/15",
  },
};

function EmailCard({ email, contactId, sequencePaused }: { email: Email; contactId: string; sequencePaused?: boolean }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPausing, setIsPausing] = useState(false);
  const router = useRouter();
  const isEditable = email.status === "approved";
  const displayStatus = isEditable && sequencePaused ? "paused" : email.status;
  const config = statusConfig[displayStatus] || statusConfig.draft;
  const Icon = config.icon;

  const getStepLabel = (step: number) => {
    if (step === 0) return "Initial Email";
    return `Follow-up #${step}`;
  };

  const getTimeLabel = () => {
    if (email.status === "reply_detected") {
      return "Reply received — sequence stopped, email not sent";
    }
    if (displayStatus === "paused") {
      return "Paused — resume sequence to send";
    }
    if (email.actual_sent_at) {
      const date = new Date(email.actual_sent_at);
      return `Sent ${format(date, "MMM d, yyyy 'at' h:mm a")}`;
    }
    if (email.scheduled_send_at) {
      const date = new Date(email.scheduled_send_at);
      if (isPast(date)) {
        return `Sending soon...`;
      }
      return `Scheduled for ${format(date, "EEE, MMM d 'at' h:mm a")} (${formatDistanceToNow(date, { addSuffix: true })})`;
    }
    return `Created ${format(new Date(email.created_at), "MMM d, yyyy")}`;
  };

  const body = email.body_final || email.body_draft;
  const bodyPreview =
    body && body.trim().length > 0
      ? body
      : "Email content is stored in your Gmail draft/sent folder and is not persisted in CoffeePing.";

  return (
    <div className="relative pl-8">
      {/* Timeline dot */}
      <div
        className={cn(
          "absolute left-0 top-2 h-4 w-4 rounded-full border-2 border-[#0A0A0F]",
          config.bgColor
        )}
      >
        <Icon className={cn("h-2.5 w-2.5 absolute top-0.5 left-0.5", config.color)} />
      </div>

      <div className="rounded-lg border border-white/10 bg-[#12121A] p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="font-normal">
                {getStepLabel(email.step_number)}
              </Badge>
              <Badge className={cn(config.bgColor, config.color, "border-0")}>
                <Icon className="mr-1 h-3 w-3" />
                {config.label}
              </Badge>
            </div>
            <p className="mt-2 font-medium text-white">
              {email.subject}
            </p>
            <p className="text-sm text-white/50 mt-1">{getTimeLabel()}</p>
          </div>
          <div className="flex items-center gap-1">
            {isEditable && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isPausing}
                onClick={async () => {
                  setIsPausing(true);
                  try {
                    const response = await fetch(`/api/sequences/${email.sequence_id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ status: "paused" }),
                    });
                    if (!response.ok) throw new Error("Failed to pause sequence");
                    router.push(`/compose/${contactId}`);
                  } catch {
                    toast.error("Failed to pause sequence for editing");
                    setIsPausing(false);
                  }
                }}
                aria-label="Edit this email"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={`${isExpanded ? "Collapse" : "Expand"} email "${email.subject}"`}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {isExpanded && body && body.trim().length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <p className="text-sm text-white/50 mb-2">Message:</p>
            <div className="bg-white/5 rounded-md p-3 text-sm text-white/70 whitespace-pre-wrap font-mono">
              {body}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function EmailTimeline({ emails, contactFirstName, contactId, sequencePaused }: EmailTimelineProps) {
  if (!emails || emails.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Emails
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <Mail className="h-12 w-12 text-white/30 mx-auto mb-3" />
            <p className="text-white/50">No emails yet</p>
            <p className="text-sm text-white/40 mt-1">
              Start a sequence to begin reaching out to {contactFirstName}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Sort emails by step number to preserve sequence order
  const sortedEmails = [...emails].sort((a, b) => a.step_number - b.step_number);

  const sentCount = emails.filter((e) => e.status === "sent").length;
  const scheduledCount = emails.filter((e) => e.status === "approved").length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Emails
          </CardTitle>
          <div className="flex items-center gap-2 text-sm">
            {sentCount > 0 && (
              <Badge variant="secondary" className="bg-blue-500/15 text-blue-300">
                {sentCount} sent
              </Badge>
            )}
            {scheduledCount > 0 && (
              <Badge variant="secondary" className="bg-sky-500/15 text-sky-300">
                {scheduledCount} scheduled
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Timeline */}
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-2 top-2 bottom-2 w-px bg-white/15" />

          {/* Email cards */}
          <div className="space-y-4">
            {sortedEmails.map((email) => (
              <EmailCard
                key={email.id}
                email={email}
                contactId={contactId}
                sequencePaused={sequencePaused}
              />
            ))}
          </div>
        </div>

        {scheduledCount > 0 && !sequencePaused && (
          <div className="mt-6 p-3 bg-blue-500/10 rounded-lg border border-blue-400/25">
            <p className="text-sm text-blue-300">
              <Clock className="inline h-4 w-4 mr-1 -mt-0.5" />
              {scheduledCount} follow-up{scheduledCount > 1 ? "s" : ""} will send automatically unless {contactFirstName} replies.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import {
  calculateSequenceSendDate,
  formatFollowUpDelay,
  generateTimeOptions,
  isMinuteTestDelay,
  randomBusinessTime,
} from "@/lib/scheduling";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Send,
  Sparkles,
  Building2,
  Briefcase,
  GraduationCap,
  Check,
  Clock,
  Play,
  CheckCircle,
  Reply,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ContactWithSequence, ContextFlag, EmailDraft, ExistingSequence, UserPreferences } from "@/types/database";
import { CONTEXT_FLAG_LABELS } from "@/constants/flags";
import { ContactAvatar } from "@/components/shared/contact-avatar";
import { toast } from "sonner";

interface SequenceComposerProps {
  contactId: string;
}

const MAX_FOLLOW_UPS = 5;
const DEFAULT_FOLLOW_UP_DELAY = 5;
const DEFAULT_MAX_FOLLOW_UPS = 2;
const DEFAULT_ACTIVE_TAB = "0";
const FOLLOW_UP_DELAY_OPTIONS = [3, 4, 5, 6, 7, 10, 14];
const DRAFT_STORAGE_VERSION = 1;

interface StoredSequenceDraftState {
  version: number;
  emails: EmailDraft[];
  followUpDelay: number;
  maxFollowUps: number;
  activeTab: string;
  signatureText: string;
}

function createDefaultDrafts(): EmailDraft[] {
  return Array.from({ length: MAX_FOLLOW_UPS + 1 }, (_, index) => {
    if (index === 0) {
      return { subject: "", body: "", approved: false, sendHour: 9, sendMinute: 0 };
    }

    const sendTime = randomBusinessTime();
    return {
      subject: "",
      body: "",
      approved: false,
      sendHour: sendTime.hour,
      sendMinute: sendTime.minute,
    };
  });
}

function getDraftStorageKey(contactId: string): string {
  return `coffeeping:sequence-drafts:${contactId}`;
}

function normalizeMaxFollowUps(value: number | null | undefined): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_MAX_FOLLOW_UPS;
  }

  return Math.min(MAX_FOLLOW_UPS, Math.max(1, Math.trunc(parsed)));
}

function normalizeFollowUpDelay(value: number | null | undefined): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_FOLLOW_UP_DELAY;
  }

  return Math.max(1, Math.trunc(parsed));
}

function normalizeEmailDrafts(value: unknown): EmailDraft[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const defaults = createDefaultDrafts();
  const normalized = defaults.map((fallback, index) => {
    const candidate = value[index];
    if (!candidate || typeof candidate !== "object") {
      return fallback;
    }

    const draft = candidate as Partial<EmailDraft>;
    return {
      subject: typeof draft.subject === "string" ? draft.subject : fallback.subject,
      body: typeof draft.body === "string" ? draft.body : fallback.body,
      approved: typeof draft.approved === "boolean" ? draft.approved : fallback.approved,
      sendHour:
        typeof draft.sendHour === "number" && Number.isInteger(draft.sendHour)
          ? draft.sendHour
          : fallback.sendHour,
      sendMinute:
        typeof draft.sendMinute === "number" && Number.isInteger(draft.sendMinute)
          ? draft.sendMinute
          : fallback.sendMinute,
    };
  });

  return normalized;
}

function loadStoredDraftState(contactId: string): StoredSequenceDraftState | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(contactId));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredSequenceDraftState>;
    if (parsed.version !== DRAFT_STORAGE_VERSION) {
      return null;
    }

    const emails = normalizeEmailDrafts(parsed.emails);
    if (!emails) {
      return null;
    }

    return {
      version: DRAFT_STORAGE_VERSION,
      emails,
      followUpDelay: normalizeFollowUpDelay(parsed.followUpDelay),
      maxFollowUps: normalizeMaxFollowUps(parsed.maxFollowUps),
      activeTab:
        typeof parsed.activeTab === "string" ? parsed.activeTab : DEFAULT_ACTIVE_TAB,
      signatureText:
        typeof parsed.signatureText === "string" ? parsed.signatureText : "",
    };
  } catch {
    return null;
  }
}

export function SequenceComposer({ contactId }: SequenceComposerProps) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactWithSequence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [signatureText, setSignatureText] = useState<string>("");
  const [savedSignature, setSavedSignature] = useState<string>("");
  const [gmailConnected, setGmailConnected] = useState<boolean | null>(null);
  const [hasLoadedStoredDrafts, setHasLoadedStoredDrafts] = useState(false);
  const [hasRestoredStoredDrafts, setHasRestoredStoredDrafts] = useState(false);

  const [followUpDelay, setFollowUpDelay] = useState(DEFAULT_FOLLOW_UP_DELAY);
  const [maxFollowUps, setMaxFollowUps] = useState(DEFAULT_MAX_FOLLOW_UPS);
  const [activeTab, setActiveTab] = useState(DEFAULT_ACTIVE_TAB);

  const timeOptions = generateTimeOptions();

  // Track if we're in resume mode (paused sequence exists)
  const [existingSequence, setExistingSequence] = useState<ExistingSequence | null>(null);

  // Email drafts for initial + follow-ups (each follow-up gets its own random send time)
  const [emails, setEmails] = useState<EmailDraft[]>(createDefaultDrafts);

  // Fetch user profile (for signature + name)
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await fetch("/api/users/me");
        if (response.ok) {
          const data = await response.json();
          const name = data.full_name || "";
          setGmailConnected(data.gmail_connected ?? false);
          const prefs = data.preferences as UserPreferences | null;
          const sig = prefs?.email_signature || `Best,\n${name || "Your Name"}`;
          setSavedSignature(prefs?.email_signature || "");
          setSignatureText((current) => (hasRestoredStoredDrafts ? current : sig));
          if (!hasRestoredStoredDrafts && !existingSequence) {
            setFollowUpDelay(normalizeFollowUpDelay(prefs?.default_follow_up_delay));
            setMaxFollowUps(normalizeMaxFollowUps(prefs?.max_follow_ups));
          }
        }
      } catch {
        // Non-critical — signature will fall back to generic
      }
    };
    fetchUser();
  }, [existingSequence, hasRestoredStoredDrafts]);

  // Fetch contact data
  useEffect(() => {
    const fetchContact = async () => {
      try {
        const response = await fetch(`/api/contacts/${contactId}`);
        if (!response.ok) {
          if (response.status === 404) {
            router.push("/contacts");
            return;
          }
          throw new Error("Failed to fetch contact");
        }
        const data: ContactWithSequence = await response.json();
        setContact(data);

        // Check for active or paused sequences
        const activeSequence = data.sequences?.find(
          (s) => s.status === "active"
        );
        const pausedSequence = data.sequences?.find(
          (s) => s.status === "paused"
        );

        if (activeSequence) {
          toast.info("This contact already has an active sequence");
          router.push(`/sequences`);
          return;
        }

        if (pausedSequence) {
          // Set up resume mode
          setExistingSequence(pausedSequence as ExistingSequence);
          setFollowUpDelay(pausedSequence.follow_up_delay_days);
          setMaxFollowUps(pausedSequence.max_follow_ups);
        }
      } catch (error) {
        console.error("Error fetching contact:", error);
        toast.error("Failed to load contact");
      } finally {
        setIsLoading(false);
      }
    };

    fetchContact();
  }, [contactId, router]);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (existingSequence) {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(getDraftStorageKey(contactId));
      }
      setHasLoadedStoredDrafts(true);
      setHasRestoredStoredDrafts(false);
      return;
    }

    const storedDrafts = loadStoredDraftState(contactId);
    if (storedDrafts) {
      setEmails(storedDrafts.emails);
      setFollowUpDelay(storedDrafts.followUpDelay);
      setMaxFollowUps(storedDrafts.maxFollowUps);
      setActiveTab(storedDrafts.activeTab);
      if (storedDrafts.signatureText.trim()) {
        setSignatureText(storedDrafts.signatureText);
      }
      setHasRestoredStoredDrafts(true);
    }

    setHasLoadedStoredDrafts(true);
  }, [contactId, existingSequence, isLoading]);

  useEffect(() => {
    if (
      !hasLoadedStoredDrafts ||
      isLoading ||
      existingSequence ||
      typeof window === "undefined"
    ) {
      return;
    }

    const payload: StoredSequenceDraftState = {
      version: DRAFT_STORAGE_VERSION,
      emails,
      followUpDelay,
      maxFollowUps,
      activeTab,
      signatureText,
    };

    window.localStorage.setItem(
      getDraftStorageKey(contactId),
      JSON.stringify(payload)
    );
  }, [
    activeTab,
    contactId,
    emails,
    existingSequence,
    followUpDelay,
    hasLoadedStoredDrafts,
    isLoading,
    maxFollowUps,
    signatureText,
  ]);

  // Get sent and pending emails from existing sequence
  const getSentEmails = () => {
    if (!existingSequence) return [];
    return existingSequence.emails
      .filter((e) => e.status === "sent")
      .sort((a, b) => a.step_number - b.step_number);
  };

  const getPendingEmails = () => {
    if (!existingSequence) return [];
    return existingSequence.emails
      .filter((e) => e.status === "approved")
      .sort((a, b) => a.step_number - b.step_number);
  };

  // Resume the paused sequence
  const handleResumeSequence = async () => {
    if (!existingSequence) return;

    setIsResuming(true);
    try {
      const response = await fetch(`/api/sequences/${existingSequence.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "active" }),
      });

      if (!response.ok) {
        throw new Error("Failed to resume sequence");
      }

      toast.success("Sequence resumed! Follow-ups will continue as scheduled.");
      router.push(`/contacts/${contactId}`);
    } catch (error) {
      console.error("Error resuming sequence:", error);
      toast.error("Failed to resume sequence");
    } finally {
      setIsResuming(false);
    }
  };

  // Generate email for a specific step
  const handleGenerate = async (stepNumber: number) => {
    setIsGenerating(stepNumber);
    try {
      // Collect prior drafts from client state so the AI has context
      const previousEmails = emails
        .slice(0, stepNumber)
        .filter((e) => e.subject || e.body)
        .map((e) => ({ subject: e.subject, body: e.body }));

      const response = await fetch("/api/emails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          stepNumber,
          previousEmails: previousEmails.length > 0 ? previousEmails : undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate email");
      }

      const data = await response.json();

      setEmails((prev) => {
        const updated = [...prev];
        // For follow-ups, ensure the subject has "Re:" prefix
        let subject = data.subject;
        if (stepNumber > 0 && prev[0].subject) {
          const baseSubject = prev[0].subject.replace(/^Re:\s*/i, "");
          subject = `Re: ${baseSubject}`;
        }
        updated[stepNumber] = {
          ...updated[stepNumber],
          subject,
          body: data.body,
          approved: false,
        };
        return updated;
      });

      toast.success(
        `${stepNumber === 0 ? "Initial email" : `Follow-up #${stepNumber}`} generated`
      );
    } catch (error) {
      console.error("Error generating email:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to generate email"
      );
    } finally {
      setIsGenerating(null);
    }
  };

  // Update email draft
  const updateEmail = (
    stepNumber: number,
    field: "subject" | "body",
    value: string
  ) => {
    setEmails((prev) => {
      const updated = [...prev];
      updated[stepNumber] = {
        ...updated[stepNumber],
        [field]: value,
        approved: false,
      };

      // When the initial email subject changes, auto-update follow-up subjects
      if (stepNumber === 0 && field === "subject") {
        const baseSubject = value.replace(/^Re:\s*/i, "");
        for (let i = 1; i < updated.length; i++) {
          const existing = updated[i].subject;
          // Update if empty or already starts with "Re:"
          if (!existing || existing.startsWith("Re:")) {
            updated[i] = {
              ...updated[i],
              subject: baseSubject ? `Re: ${baseSubject}` : "",
            };
          }
        }
      }

      return updated;
    });
  };

  // Update send time for a specific email
  const updateEmailTime = (stepNumber: number, hour: number, minute: number) => {
    setEmails((prev) => {
      const updated = [...prev];
      updated[stepNumber] = {
        ...updated[stepNumber],
        sendHour: hour,
        sendMinute: minute,
      };
      return updated;
    });
  };

  // Toggle approval for an email
  const toggleApproval = (stepNumber: number) => {
    const email = emails[stepNumber];
    if (!email.subject.trim() || !email.body.trim()) {
      toast.error("Please write or generate an email first");
      return;
    }

    setEmails((prev) => {
      const updated = [...prev];
      updated[stepNumber] = {
        ...updated[stepNumber],
        approved: !updated[stepNumber].approved,
      };
      return updated;
    });
  };

  // Check if we can proceed
  const canStartSequence = () => {
    if (!emails[0].approved) return false;
    for (let i = 1; i <= maxFollowUps; i++) {
      if (!emails[i]?.approved) return false;
    }
    return true;
  };

  // Start the sequence
  const handleStartSequence = async () => {
    if (!canStartSequence()) {
      toast.error("Please approve all emails before starting the sequence");
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch("/api/sequences/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          followUpDelayDays: followUpDelay,
          maxFollowUps,
          emails: emails.slice(0, maxFollowUps + 1).map((email, index) => ({
            stepNumber: index,
            subject: email.subject,
            body: email.body,
            scheduledSendAt: index > 0
              ? calculateSequenceSendDate(
                  new Date(),
                  followUpDelay,
                  index,
                  email.sendHour,
                  email.sendMinute
                ).toISOString()
              : undefined,
          })),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to start sequence");
      }

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(getDraftStorageKey(contactId));
      }
      toast.success("Sequence started! Initial email sent.");
      router.push(`/contacts/${contactId}`);
    } catch (error) {
      console.error("Error starting sequence:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to start sequence"
      );
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-white/50">Loading...</p>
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

  // Resume mode for paused sequences
  if (existingSequence) {
    const sentEmails = getSentEmails();
    const pendingEmails = getPendingEmails();

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/contacts/${contactId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white">
                Resume Sequence
              </h1>
              <p className="text-white/50">
                for {contact.first_name} {contact.last_name}
              </p>
            </div>
          </div>
        </div>

        <Alert className="border-blue-500/30 bg-blue-500/10">
          <Clock className="h-4 w-4 text-blue-400" />
          <AlertDescription className="text-blue-100">
            This sequence was paused. You can resume it to continue sending scheduled follow-ups.
          </AlertDescription>
        </Alert>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left panel - Contact info */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recipient</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <ContactAvatar
                    firstName={contact.first_name}
                    lastName={contact.last_name}
                  />
                  <div>
                    <p className="font-medium">
                      {contact.first_name} {contact.last_name}
                    </p>
                    <p className="text-sm text-white/50">{contact.email}</p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-white/60">
                    <Building2 className="h-4 w-4" />
                    <span>{contact.firm}</span>
                  </div>
                  <div className="flex items-center gap-2 text-white/60">
                    <Briefcase className="h-4 w-4" />
                    <span>
                      {contact.title}
                      {contact.group_name && `, ${contact.group_name}`}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Sequence Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/50">Status</span>
                  <Badge className="bg-sky-500/15 text-sky-300">Paused</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Emails sent</span>
                  <span className="font-medium">{sentEmails.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Emails scheduled</span>
                  <span className="font-medium">{pendingEmails.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Time between emails</span>
                  <span className="font-medium">
                    {formatFollowUpDelay(existingSequence.follow_up_delay_days)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right panel - Email history */}
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Email History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Sent Emails */}
                {sentEmails.map((email) => (
                  <div key={email.id} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-blue-500/15 text-blue-300">
                          <CheckCircle className="mr-1 h-3 w-3" />
                          Sent
                        </Badge>
                        <Badge variant="outline">
                          {email.step_number === 0 ? "Initial Email" : `Follow-up #${email.step_number}`}
                        </Badge>
                      </div>
                      {email.actual_sent_at && (
                        <span className="text-sm text-white/50">
                          {format(new Date(email.actual_sent_at), "MMM d, yyyy 'at' h:mm a")}
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-white mb-1">{email.subject}</p>
                    <p className="text-sm text-white/60 line-clamp-2">
                      {email.body_final || email.body_draft || "Content stored in Gmail only"}
                    </p>
                  </div>
                ))}

                {/* Pending Emails */}
                {pendingEmails.map((email) => (
                  <div key={email.id} className="rounded-lg border border-dashed border-blue-400/25 bg-blue-500/10 p-4">
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-blue-500/15 text-blue-300">
                          <Clock className="mr-1 h-3 w-3" />
                          Scheduled
                        </Badge>
                        <Badge variant="outline">
                          Follow-up #{email.step_number}
                        </Badge>
                      </div>
                      {email.scheduled_send_at && (
                        <span className="text-sm text-white/50">
                          Will send {format(new Date(email.scheduled_send_at), "EEE, MMM d 'at' h:mm a")}
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-white mb-1">{email.subject}</p>
                    <p className="text-sm text-white/60 line-clamp-2">
                      {email.body_final || email.body_draft || "Content stored in Gmail draft only"}
                    </p>
                  </div>
                ))}

                {sentEmails.length === 0 && pendingEmails.length === 0 && (
                  <p className="text-center text-white/50 py-4">
                    No emails in this sequence yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Resume Button */}
            <div className="flex flex-col gap-3 rounded-lg border bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {pendingEmails.length > 0
                    ? `${pendingEmails.length} follow-up${pendingEmails.length > 1 ? "s" : ""} ready to resume`
                    : "Resume this sequence"}
                </p>
                <p className="text-sm text-white/50">
                  {pendingEmails.length > 0
                    ? "Scheduled emails will continue sending automatically unless the contact replies."
                    : "The sequence was paused after sending emails."}
                </p>
              </div>
              <Button
                size="lg"
                onClick={handleResumeSequence}
                disabled={isResuming || pendingEmails.length === 0}
                className="bg-blue-500 hover:bg-blue-400"
              >
                {isResuming ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Resuming...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Resume Sequence
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal mode - new sequence
  const allApproved = canStartSequence();
  const followUpDelayOptions = Array.from(
    new Set([...FOLLOW_UP_DELAY_OPTIONS, followUpDelay])
  ).sort((a, b) => a - b);
  const steps = Array.from({ length: MAX_FOLLOW_UPS + 1 }, (_, index) => index);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/contacts/${contactId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Start Email Sequence
            </h1>
            <p className="text-white/50">
              to {contact.first_name} {contact.last_name}
            </p>
          </div>
        </div>
      </div>

      {gmailConnected === false && (
        <Alert className="border-yellow-500/50 bg-yellow-500/10">
          <AlertDescription className="flex items-center justify-between">
            <span>Gmail is not connected. You need to connect Gmail before sending emails.</span>
            <Link href="/settings">
              <Button size="sm" variant="outline">Connect Gmail</Button>
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left panel - Contact info & Settings */}
        <div className="space-y-6">
          {/* Contact Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recipient</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <ContactAvatar
                  firstName={contact.first_name}
                  lastName={contact.last_name}
                />
                <div>
                  <p className="font-medium">
                    {contact.first_name} {contact.last_name}
                  </p>
                  <p className="text-sm text-white/50">{contact.email}</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-white/60">
                  <Building2 className="h-4 w-4" />
                  <span>{contact.firm}</span>
                </div>
                <div className="flex items-center gap-2 text-white/60">
                  <Briefcase className="h-4 w-4" />
                  <span>
                    {contact.title}
                    {contact.group_name && `, ${contact.group_name}`}
                  </span>
                </div>
                {contact.school && (
                  <div className="flex items-center gap-2 text-white/60">
                    <GraduationCap className="h-4 w-4" />
                    <span>{contact.school}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Sequence Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sequence Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Time between emails</Label>
                <Select
                  value={followUpDelay.toString()}
                  onValueChange={(v) => setFollowUpDelay(parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {followUpDelayOptions.map((days) => (
                      <SelectItem key={days} value={days.toString()}>
                        {formatFollowUpDelay(days)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Number of follow-ups</Label>
                <Select
                  value={maxFollowUps.toString()}
                  onValueChange={(v) => setMaxFollowUps(parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: MAX_FOLLOW_UPS }, (_, index) => index + 1).map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} follow-up{num > 1 ? "s" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="text-sm text-white/60 space-y-1">
                <p className="font-medium">How it works:</p>
                <ul className="list-disc list-inside space-y-1 text-white/50">
                  <li>Initial email sends immediately</li>
                  <li>
                    {`Follow-ups send every ${formatFollowUpDelay(followUpDelay)}${isMinuteTestDelay(followUpDelay) ? "" : " (Mon–Fri only)"}`}
                  </li>
                  <li>Sequence stops if they reply</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Context Flags */}
          {contact.context_flags && contact.context_flags.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Personalization</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {contact.context_flags.map((flag: ContextFlag) => (
                    <div key={flag.id} className="rounded-md border p-2 text-sm">
                      <Badge variant="secondary" className="mb-1">
                        {CONTEXT_FLAG_LABELS[flag.flag_type] || flag.flag_type}
                      </Badge>
                      <p className="text-white/60">{flag.flag_value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right panel - Email composition */}
        <div className="lg:col-span-2 space-y-4">
          <Alert>
            <Sparkles className="h-4 w-4" />
            <AlertDescription>
              Write and approve all emails upfront. They&apos;ll send automatically on schedule unless the contact replies.
            </AlertDescription>
          </Alert>

          <Card>
            <CardContent className="pt-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-4">
                  <TabsTrigger value="0" className="flex items-center gap-2">
                    Initial Email
                    {emails[0].approved && (
                      <Check className="h-3 w-3 text-blue-400" />
                    )}
                  </TabsTrigger>
                  {Array.from({ length: maxFollowUps }).map((_, i) => (
                    <TabsTrigger
                      key={i + 1}
                      value={(i + 1).toString()}
                      className="flex items-center gap-2"
                    >
                      Follow-up #{i + 1}
                      {emails[i + 1]?.approved && (
                        <Check className="h-3 w-3 text-blue-400" />
                      )}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {steps.map((stepNumber) => (
                  <TabsContent
                    key={stepNumber}
                    value={stepNumber.toString()}
                    className="space-y-4"
                  >
                    {stepNumber <= maxFollowUps && (
                      <>
                        {/* Reply indicator for follow-ups */}
                        {stepNumber > 0 && (
                          <div className="flex items-center gap-1.5 text-xs text-white/50">
                            <Reply className="h-3 w-3" />
                            <span>Reply to {stepNumber === 1 ? "Initial Email" : `Follow-up #${stepNumber - 1}`}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {stepNumber > 0 && (
                              <>
                                <Badge variant="outline" className="text-white/50">
                                  <Clock className="mr-1 h-3 w-3" />
                                  {format(
                                    calculateSequenceSendDate(
                                      new Date(),
                                      followUpDelay,
                                      stepNumber,
                                      emails[stepNumber]?.sendHour ?? 9,
                                      emails[stepNumber]?.sendMinute ?? 0
                                    ),
                                    isMinuteTestDelay(followUpDelay) ? "h:mm a" : "EEE, MMM d"
                                  )}
                                </Badge>
                                {isMinuteTestDelay(followUpDelay) ? null : (
                                  <Select
                                    value={`${(emails[stepNumber]?.sendHour ?? 9).toString().padStart(2, "0")}:${(emails[stepNumber]?.sendMinute ?? 0).toString().padStart(2, "0")}`}
                                    onValueChange={(v) => {
                                      const [h, m] = v.split(":").map(Number);
                                      updateEmailTime(stepNumber, h, m);
                                    }}
                                  >
                                    <SelectTrigger className="w-[130px] h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-60">
                                      {timeOptions.map((opt) => (
                                        <SelectItem
                                          key={opt.value}
                                          value={opt.value}
                                          className={opt.dimmed ? "text-muted-foreground/60" : ""}
                                        >
                                          {opt.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </>
                            )}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleGenerate(stepNumber)}
                            disabled={isGenerating !== null}
                          >
                            {isGenerating === stepNumber ? (
                              <>
                                <RefreshCw className="mr-2 h-3 w-3 animate-spin" />
                                Generating...
                              </>
                            ) : (
                              <>
                                <Sparkles className="mr-2 h-3 w-3" />
                                {emails[stepNumber]?.subject
                                  ? "Regenerate"
                                  : "Generate"}{" "}
                                with AI
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="space-y-2">
                          <Label>Subject</Label>
                          {stepNumber > 0 ? (
                            <div className="flex">
                              <span className="inline-flex items-center rounded-l-md border border-r-0 bg-white/5 px-3 text-sm text-white/50">
                                Re:
                              </span>
                              <Input
                                className="rounded-l-none"
                                placeholder="Email subject line"
                                value={(emails[stepNumber]?.subject || "").replace(/^Re:\s*/i, "")}
                                onChange={(e) =>
                                  updateEmail(stepNumber, "subject", `Re: ${e.target.value}`)
                                }
                              />
                            </div>
                          ) : (
                            <Input
                              placeholder="Email subject line"
                              value={emails[stepNumber]?.subject || ""}
                              onChange={(e) =>
                                updateEmail(stepNumber, "subject", e.target.value)
                              }
                            />
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label>Message</Label>
                          <Textarea
                            placeholder={
                              stepNumber === 0
                                ? "Write your initial outreach email..."
                                : `Write follow-up #${stepNumber}...`
                            }
                            value={emails[stepNumber]?.body || ""}
                            onChange={(e) =>
                              updateEmail(stepNumber, "body", e.target.value)
                            }
                            rows={10}
                            className="font-mono text-sm"
                          />
                          {emails[stepNumber]?.body && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <Label className="text-xs text-muted-foreground">Signature</Label>
                                {signatureText !== savedSignature && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 text-xs text-muted-foreground"
                                    onClick={async () => {
                                      try {
                                        const response = await fetch("/api/users/me", {
                                          method: "PATCH",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ preferences: { email_signature: signatureText } }),
                                        });
                                        if (response.ok) {
                                          setSavedSignature(signatureText);
                                          toast.success("Signature saved");
                                        }
                                      } catch {
                                        toast.error("Failed to save signature");
                                      }
                                    }}
                                  >
                                    Save to profile
                                  </Button>
                                )}
                              </div>
                              <Textarea
                                value={signatureText}
                                onChange={(e) => setSignatureText(e.target.value)}
                                rows={3}
                                className="text-sm text-muted-foreground"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <Button
                            variant={
                              emails[stepNumber]?.approved ? "default" : "outline"
                            }
                            onClick={() => toggleApproval(stepNumber)}
                            disabled={
                              !emails[stepNumber]?.subject ||
                              !emails[stepNumber]?.body
                            }
                            className={
                              emails[stepNumber]?.approved
                                ? "bg-blue-500 hover:bg-blue-400"
                                : ""
                            }
                          >
                            {emails[stepNumber]?.approved ? (
                              <>
                                <Check className="mr-2 h-4 w-4" />
                                Approved
                              </>
                            ) : (
                              "Approve this email"
                            )}
                          </Button>

                          {stepNumber < maxFollowUps &&
                            emails[stepNumber]?.approved && (
                              <Button
                                variant="ghost"
                                onClick={() =>
                                  setActiveTab((stepNumber + 1).toString())
                                }
                              >
                                Next: Follow-up #{stepNumber + 1}
                                <ArrowRight className="ml-2 h-4 w-4" />
                              </Button>
                            )}
                        </div>
                      </>
                    )}
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>

          {/* Start Sequence Button */}
          <div className="flex flex-col gap-3 rounded-lg border bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {allApproved
                  ? "All emails approved and ready!"
                  : `Approve all ${maxFollowUps + 1} emails to start the sequence`}
              </p>
              <p className="text-sm text-white/50">
                Initial email will send immediately. Follow-ups will auto-send
                {" "}
                {`every ${formatFollowUpDelay(followUpDelay)}${isMinuteTestDelay(followUpDelay) ? "" : " (Mon–Fri)"}`}{" "}
                unless they reply.
              </p>
            </div>
            <Button
              size="lg"
              onClick={handleStartSequence}
              disabled={!allApproved || isSending}
              className="bg-blue-500 hover:bg-blue-400"
            >
              {isSending ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Start Sequence
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

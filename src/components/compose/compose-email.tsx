"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Send,
  Sparkles,
  Building2,
  Briefcase,
  GraduationCap,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { ContactWithFlags, ContextFlag } from "@/types/database";
import { CONTEXT_FLAG_LABELS } from "@/constants/flags";
import { toast } from "sonner";

interface ComposeEmailProps {
  contactId: string;
}

export function ComposeEmail({ contactId }: ComposeEmailProps) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactWithFlags | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [stepNumber, setStepNumber] = useState(0);

  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const [feedback, setFeedback] = useState("");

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
        const data = await response.json();
        setContact(data);

        // Determine step number based on existing sequence
        if (data.sequences && data.sequences.length > 0) {
          const activeSequence = data.sequences.find(
            (s: { status: string }) => s.status === "active"
          );
          if (activeSequence) {
            setStepNumber(activeSequence.current_step + 1);
          }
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

  // Generate email
  const handleGenerate = async (withFeedback?: string) => {
    setIsGenerating(true);
    try {
      const response = await fetch("/api/emails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          stepNumber,
          feedback: withFeedback,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate email");
      }

      const data = await response.json();
      setSubject(data.subject);
      setBody(data.body);
      toast.success("Email draft generated");
    } catch (error) {
      console.error("Error generating email:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to generate email"
      );
    } finally {
      setIsGenerating(false);
      setShowFeedbackDialog(false);
      setFeedback("");
    }
  };

  // Approve and send now
  const handleSendNow = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Please generate or write an email first");
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch("/api/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          subject,
          body,
          stepNumber,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const error = data;
        throw new Error(error.error || "Failed to send email");
      }

      if (data.warning) {
        toast.warning(data.warning);
      } else {
        toast.success("Email sent successfully");
      }
      router.push(`/contacts/${contactId}`);
    } catch (error) {
      console.error("Error sending email:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to send email"
      );
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-500">Contact not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/contacts/${contactId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {stepNumber === 0 ? "Compose Email" : `Follow-up #${stepNumber}`}
            </h1>
            <p className="text-gray-500">
              to {contact.first_name} {contact.last_name}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left panel - Contact info */}
        <div className="space-y-6">
          {/* Contact Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recipient</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback className="bg-blue-500/15 text-blue-300">
                    {contact.first_name[0]}
                    {contact.last_name[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">
                    {contact.first_name} {contact.last_name}
                  </p>
                  <p className="text-sm text-gray-500">{contact.email}</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Building2 className="h-4 w-4" />
                  <span>{contact.firm}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Briefcase className="h-4 w-4" />
                  <span>
                    {contact.title}
                    {contact.group_name && `, ${contact.group_name}`}
                  </span>
                </div>
                {contact.school && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <GraduationCap className="h-4 w-4" />
                    <span>{contact.school}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Context Flags */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Personalization Flags</CardTitle>
            </CardHeader>
            <CardContent>
              {contact.context_flags && contact.context_flags.length > 0 ? (
                <div className="space-y-3">
                  {contact.context_flags.map((flag: ContextFlag) => (
                    <div
                      key={flag.id}
                      className="rounded-md border p-2 text-sm"
                    >
                      <Badge variant="secondary" className="mb-1">
                        {CONTEXT_FLAG_LABELS[flag.flag_type] || flag.flag_type}
                      </Badge>
                      <p className="text-gray-600">{flag.flag_value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-gray-500">
                  <p>No personalization flags set.</p>
                  <Link
                    href={`/contacts/${contactId}`}
                    className="text-blue-400 hover:underline"
                  >
                    Add flags to improve personalization
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right panel - Email composition */}
        <div className="lg:col-span-2 space-y-4">
          {/* Draft notice */}
          <Alert>
            <Sparkles className="h-4 w-4" />
            <AlertDescription>
              AI-generated draft. Review and edit before sending. Nothing sends
              without your approval.
            </AlertDescription>
          </Alert>

          {/* Email form */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              {/* Subject line */}
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  placeholder="Email subject line"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              {/* Email body */}
              <div className="space-y-2">
                <Label htmlFor="body">Message</Label>
                <Textarea
                  id="body"
                  placeholder="Click 'Generate with AI' to create a personalized email..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                />
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => handleGenerate()}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      {subject ? "Regenerate" : "Generate with AI"}
                    </>
                  )}
                </Button>

                {subject && (
                  <Button
                    variant="outline"
                    onClick={() => setShowFeedbackDialog(true)}
                    disabled={isGenerating}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Regenerate with Feedback
                  </Button>
                )}

                <div className="flex-1" />

                <Button
                  className="bg-blue-500 hover:bg-blue-400"
                  onClick={handleSendNow}
                  disabled={!subject || !body || isSending}
                >
                  {isSending ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Approve & Send Now
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Gmail connection warning */}
          <Alert variant="default" className="border-blue-500/30 bg-blue-500/10">
            <AlertCircle className="h-4 w-4 text-blue-400" />
            <AlertDescription className="text-blue-100">
              Make sure you&apos;ve connected your Gmail account in Settings to
              send emails.
            </AlertDescription>
          </Alert>
        </div>
      </div>

      {/* Feedback Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regenerate with Feedback</DialogTitle>
            <DialogDescription>
              Tell the AI what you&apos;d like changed in the email.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              placeholder="e.g., Make it shorter, be more specific about my interest in M&A, mention that I'm available next Tuesday..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFeedbackDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => handleGenerate(feedback)}
              disabled={!feedback.trim() || isGenerating}
              className="bg-blue-500 hover:bg-blue-400"
            >
              {isGenerating ? "Generating..." : "Regenerate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import {
  Phone,
  Coffee,
  Video,
  Users,
  Mail,
  Linkedin,
  MessageSquare,
  Plus,
  Trash2,
  Clock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { Interaction, InteractionType } from "@/types/database";

interface InteractionsSectionProps {
  contactId: string;
  contactFirstName: string;
}

const interactionTypeConfig: Record<
  InteractionType,
  { label: string; icon: React.ElementType; color: string }
> = {
  call: { label: "Phone Call", icon: Phone, color: "bg-blue-100 text-blue-700" },
  coffee_chat: { label: "Coffee Chat", icon: Coffee, color: "bg-blue-500/15 text-blue-300" },
  video_call: { label: "Video Call", icon: Video, color: "bg-purple-100 text-purple-700" },
  in_person: { label: "In Person", icon: Users, color: "bg-green-100 text-green-700" },
  email_reply: { label: "Email Reply", icon: Mail, color: "bg-gray-100 text-gray-700" },
  linkedin_message: { label: "LinkedIn", icon: Linkedin, color: "bg-sky-100 text-sky-700" },
  other: { label: "Other", icon: MessageSquare, color: "bg-gray-100 text-gray-700" },
};

export function InteractionsSection({
  contactId,
  contactFirstName,
}: InteractionsSectionProps) {
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [interactionType, setInteractionType] = useState<InteractionType>("call");
  const [interactionDate, setInteractionDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [durationMinutes, setDurationMinutes] = useState("");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");

  const fetchInteractions = useCallback(async () => {
    try {
      const response = await fetch(`/api/interactions?contactId=${contactId}`);
      if (!response.ok) throw new Error("Failed to fetch interactions");
      const data = await response.json();
      setInteractions(data);
    } catch (error) {
      console.error("Error fetching interactions:", error);
    } finally {
      setIsLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    fetchInteractions();
  }, [fetchInteractions]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          interactionType,
          interactionDate: new Date(interactionDate).toISOString(),
          durationMinutes: durationMinutes ? parseInt(durationMinutes) : undefined,
          summary: summary || undefined,
          notes: notes || undefined,
        }),
      });

      if (!response.ok) throw new Error("Failed to create interaction");

      toast.success("Interaction logged");
      setIsDialogOpen(false);
      resetForm();
      fetchInteractions();
    } catch (error) {
      console.error("Error creating interaction:", error);
      toast.error("Failed to log interaction");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this interaction?")) return;

    try {
      const response = await fetch(`/api/interactions/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete interaction");

      toast.success("Interaction deleted");
      fetchInteractions();
    } catch (error) {
      console.error("Error deleting interaction:", error);
      toast.error("Failed to delete interaction");
    }
  };

  const resetForm = () => {
    setInteractionType("call");
    setInteractionDate(new Date().toISOString().split("T")[0]);
    setDurationMinutes("");
    setSummary("");
    setNotes("");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Coffee className="h-5 w-5" />
            Interactions
          </CardTitle>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="mr-1 h-4 w-4" />
                Log Interaction
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Log an Interaction</DialogTitle>
                <DialogDescription>
                  Record a call, meeting, or other interaction with {contactFirstName}.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={interactionType}
                      onValueChange={(v) => setInteractionType(v as InteractionType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(interactionTypeConfig).map(([key, config]) => (
                          <SelectItem key={key} value={key}>
                            <div className="flex items-center gap-2">
                              <config.icon className="h-4 w-4" />
                              {config.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={interactionDate}
                      onChange={(e) => setInteractionDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Duration (minutes, optional)</Label>
                  <Input
                    type="number"
                    placeholder="e.g., 30"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Summary</Label>
                  <Input
                    placeholder="Brief summary of what was discussed..."
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Detailed Notes (optional)</Label>
                  <Textarea
                    placeholder="Key points, insights, follow-up items..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={4}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !interactionDate}
                  className="bg-blue-500 hover:bg-blue-400"
                >
                  {isSubmitting ? "Saving..." : "Save Interaction"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : interactions.length === 0 ? (
          <div className="text-center py-6">
            <Coffee className="h-10 w-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No interactions logged yet</p>
            <p className="text-xs text-gray-400 mt-1">
              Log calls, meetings, and chats with {contactFirstName}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {interactions.map((interaction) => {
              const config = interactionTypeConfig[interaction.interaction_type];
              const Icon = config.icon;
              const isExpanded = expandedId === interaction.id;

              return (
                <div
                  key={interaction.id}
                  className="rounded-lg border p-3 hover:bg-gray-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full ${config.color}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">
                            {config.label}
                          </span>
                          {interaction.duration_minutes && (
                            <Badge variant="outline" className="text-xs">
                              <Clock className="mr-1 h-3 w-3" />
                              {interaction.duration_minutes} min
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          {format(
                            new Date(interaction.interaction_date),
                            "MMM d, yyyy"
                          )}
                        </p>
                        {interaction.summary && (
                          <p className="text-sm text-gray-700 mt-1">
                            {interaction.summary}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {interaction.notes && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : interaction.id)
                          }
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} interaction notes`}
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleDelete(interaction.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {isExpanded && interaction.notes && (
                    <div className="mt-3 pt-3 border-t">
                      <p className="text-sm text-gray-600 whitespace-pre-wrap">
                        {interaction.notes}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

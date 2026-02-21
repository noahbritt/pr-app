"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { ContextFlag, ContextFlagType } from "@/types/database";

const flagTypeLabels: Record<ContextFlagType, string> = {
  same_school: "Same School",
  same_hometown: "Same Hometown",
  mutual_connection: "Mutual Connection",
  firm_news: "Firm News",
  shared_interest: "Shared Interest",
  previous_interaction: "Previous Interaction",
  custom: "Custom",
};

const flagTypeDescriptions: Record<ContextFlagType, string> = {
  same_school: "You attended the same school as this contact",
  same_hometown: "You're from the same hometown or region",
  mutual_connection: "You have a mutual connection who can vouch for you",
  firm_news: "Recent news about their firm that's relevant to mention",
  shared_interest: "You share a common interest or hobby",
  previous_interaction: "You've met or interacted with them before",
  custom: "Any other relevant context for personalization",
};

interface ContextFlagsSectionProps {
  contactId: string;
  flags: ContextFlag[];
  onUpdate: () => void;
}

export function ContextFlagsSection({
  contactId,
  flags,
  onUpdate,
}: ContextFlagsSectionProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [flagType, setFlagType] = useState<ContextFlagType | "">("");
  const [flagValue, setFlagValue] = useState("");

  const handleAddFlag = async () => {
    if (!flagType || !flagValue.trim()) {
      toast.error("Please select a flag type and provide details");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/contacts/${contactId}/flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flag_type: flagType,
          flag_value: flagValue.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to add context flag");
      }

      toast.success("Context flag added");
      setIsAddDialogOpen(false);
      setFlagType("");
      setFlagValue("");
      onUpdate();
    } catch (error) {
      console.error("Error adding context flag:", error);
      toast.error("Failed to add context flag");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteFlag = async (flagId: string) => {
    try {
      const response = await fetch(
        `/api/contacts/${contactId}/flags?flagId=${flagId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Failed to delete context flag");
      }

      toast.success("Context flag removed");
      onUpdate();
    } catch (error) {
      console.error("Error deleting context flag:", error);
      toast.error("Failed to delete context flag");
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Context Flags</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAddDialogOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Flag
          </Button>
        </CardHeader>
        <CardContent>
          {flags.length === 0 ? (
            <p className="text-sm text-gray-500">
              No context flags yet. Add flags to help personalize your outreach
              emails.
            </p>
          ) : (
            <div className="space-y-3">
              {flags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-start justify-between rounded-lg border p-3"
                >
                  <div className="space-y-1">
                    <Badge variant="secondary">
                      {flagTypeLabels[flag.flag_type]}
                    </Badge>
                    <p className="text-sm text-gray-700">{flag.flag_value}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-gray-400 hover:text-red-600"
                    onClick={() => handleDeleteFlag(flag.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Context Flag</DialogTitle>
            <DialogDescription>
              Context flags help the AI generate more personalized emails. Be
              specific with the details.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Flag Type</Label>
              <Select
                value={flagType}
                onValueChange={(value) => setFlagType(value as ContextFlagType)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a context type..." />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(flagTypeLabels) as ContextFlagType[]).map(
                    (type) => (
                      <SelectItem key={type} value={type}>
                        <div className="flex flex-col">
                          <span>{flagTypeLabels[type]}</span>
                        </div>
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
              {flagType && (
                <p className="text-sm text-gray-500">
                  {flagTypeDescriptions[flagType]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Details</Label>
              <Textarea
                placeholder={
                  flagType === "same_school"
                    ? 'e.g., "Both in McIntire School of Commerce at UVA, class of 2020"'
                    : flagType === "mutual_connection"
                    ? 'e.g., "Connected through Sarah Chen, who worked with them at Morgan Stanley"'
                    : flagType === "firm_news"
                    ? 'e.g., "Goldman just announced they\'re expanding their tech M&A practice"'
                    : "Provide specific details that can be woven into the email naturally..."
                }
                value={flagValue}
                onChange={(e) => setFlagValue(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddFlag}
              disabled={isSubmitting || !flagType || !flagValue.trim()}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isSubmitting ? "Adding..." : "Add Flag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

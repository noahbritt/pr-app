"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { ContactStatus } from "@/types/database";
import { toast } from "sonner";

interface StatusUpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentStatus: ContactStatus;
  onUpdate: (status: ContactStatus, notes?: string) => Promise<void>;
}

const statusOptions: { value: ContactStatus; label: string; description: string }[] = [
  { value: "not_contacted", label: "Not Contacted", description: "Haven't reached out yet" },
  { value: "emailed", label: "Emailed", description: "Initial email sent" },
  { value: "follow_up_sent", label: "Follow-up Sent", description: "Follow-up email sent" },
  { value: "replied", label: "Replied", description: "They responded to your outreach" },
  { value: "meeting_scheduled", label: "Meeting Scheduled", description: "Coffee chat or call scheduled" },
  { value: "passed", label: "Passed", description: "Not pursuing this contact" },
];

export function StatusUpdateDialog({
  open,
  onOpenChange,
  currentStatus,
  onUpdate,
}: StatusUpdateDialogProps) {
  const [selectedStatus, setSelectedStatus] = useState<ContactStatus>(currentStatus);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await onUpdate(selectedStatus, notes || undefined);
      setNotes("");
      onOpenChange(false);
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("Failed to update contact status");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedStatus(currentStatus);
      setNotes("");
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Update Contact Status</DialogTitle>
          <DialogDescription>
            Change the status and optionally add notes about this update.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={selectedStatus}
              onValueChange={(value) => setSelectedStatus(value as ContactStatus)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex flex-col">
                      <span>{option.label}</span>
                      <span className="text-xs text-white/50">
                        {option.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder={
                selectedStatus === "replied"
                  ? "e.g., They responded positively, interested in a call next week..."
                  : selectedStatus === "meeting_scheduled"
                  ? "e.g., Coffee chat scheduled for Friday 2pm..."
                  : selectedStatus === "passed"
                  ? "e.g., No longer at the firm, or not a good fit..."
                  : "Add any notes about this status change..."
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-blue-500 hover:bg-blue-400"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating...
              </>
            ) : (
              "Update Status"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { ContactFormDialog } from "./contact-form-dialog";

interface AddContactDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContactCreated?: () => void;
}

export function AddContactDialog({
  open,
  onOpenChange,
  onContactCreated,
}: AddContactDialogProps) {
  return (
    <ContactFormDialog
      mode="create"
      open={open}
      onOpenChange={onOpenChange}
      onSuccess={onContactCreated}
    />
  );
}

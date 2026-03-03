"use client";

import { ContactFormDialog } from "./contact-form-dialog";
import type { Contact } from "@/types/database";

interface EditContactDialogProps {
  contact: Contact;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

export function EditContactDialog({
  contact,
  open,
  onOpenChange,
  onUpdate,
}: EditContactDialogProps) {
  return (
    <ContactFormDialog
      mode="edit"
      contact={contact}
      open={open}
      onOpenChange={onOpenChange}
      onSuccess={onUpdate}
    />
  );
}

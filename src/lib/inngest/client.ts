import { Inngest } from "inngest";
import { validateEnvironment } from "@/lib/env";

validateEnvironment("server");

// Create the Inngest client
export const inngest = new Inngest({
  id: "coffeeping",
  name: "CoffeePing",
});

// Event types
export interface SequenceCreatedEvent {
  name: "sequence/created";
  data: {
    sequenceId: string;
    userId: string;
    contactId: string;
    followUpDelayDays: number;
  };
}

export interface EmailSentEvent {
  name: "email/sent";
  data: {
    emailId: string;
    sequenceId: string;
    userId: string;
    contactId: string;
    stepNumber: number;
    threadId: string;
  };
}

export interface CheckFollowUpsEvent {
  name: "followups/check";
  data: Record<string, never>;
}

export interface CheckRepliesEvent {
  name: "replies/check";
  data: Record<string, never>;
}

export type CoffeePingEvents =
  | SequenceCreatedEvent
  | EmailSentEvent
  | CheckFollowUpsEvent
  | CheckRepliesEvent;

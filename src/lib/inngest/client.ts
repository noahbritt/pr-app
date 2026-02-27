import { Inngest } from "inngest";

if (!process.env.INNGEST_SIGNING_KEY) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("INNGEST_SIGNING_KEY is required in production");
  } else {
    console.warn("Warning: INNGEST_SIGNING_KEY is not set. Inngest endpoints are unprotected.");
  }
}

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

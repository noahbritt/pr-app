import type { ContextFlagType } from "@/types/database";

export const CONTEXT_FLAG_LABELS: Record<ContextFlagType, string> = {
  same_school: "Same School",
  same_hometown: "Same Hometown",
  mutual_connection: "Mutual Connection",
  firm_news: "Firm News",
  shared_interest: "Shared Interest",
  previous_interaction: "Previous Interaction",
  custom: "Custom",
};

import type { ContactStatus, SequenceStatus } from "@/types/database";

export const CONTACT_STATUS_LABELS: Record<ContactStatus, string> = {
  not_contacted: "Not Contacted",
  emailed: "Emailed",
  follow_up_sent: "Follow-up Sent",
  replied: "Replied",
  meeting_scheduled: "Meeting Scheduled",
  passed: "Passed",
};

export const CONTACT_STATUS_COLORS: Record<ContactStatus, string> = {
  not_contacted: "bg-white/10 text-white/80",
  emailed: "bg-blue-500/15 text-blue-300",
  follow_up_sent: "bg-sky-500/15 text-sky-300",
  replied: "bg-cyan-500/15 text-cyan-300",
  meeting_scheduled: "bg-indigo-500/15 text-indigo-300",
  passed: "bg-rose-500/15 text-rose-300",
};

export const DASHBOARD_PIPELINE_STATUSES: Exclude<ContactStatus, "passed">[] = [
  "not_contacted",
  "emailed",
  "follow_up_sent",
  "replied",
  "meeting_scheduled",
];

export const DASHBOARD_PIPELINE_COLORS: Record<Exclude<ContactStatus, "passed">, string> = {
  not_contacted: "bg-white/5 border-white/15",
  emailed: "bg-blue-500/10 border-blue-400/35",
  follow_up_sent: "bg-sky-500/10 border-sky-500/30",
  replied: "bg-cyan-500/10 border-cyan-500/30",
  meeting_scheduled: "bg-indigo-500/10 border-indigo-500/30",
};

export const SEQUENCE_STATUS_COLORS: Record<SequenceStatus, string> = {
  active: "bg-blue-500/15 text-blue-300",
  paused: "bg-sky-500/15 text-sky-300",
  completed: "bg-indigo-500/15 text-indigo-300",
  cancelled: "bg-white/10 text-white/80",
};

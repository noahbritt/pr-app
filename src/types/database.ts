// Database types for CoffeePing

export type ContactStatus =
  | 'not_contacted'
  | 'emailed'
  | 'follow_up_sent'
  | 'replied'
  | 'meeting_scheduled'
  | 'passed';

export type ContextFlagType =
  | 'same_school'
  | 'same_hometown'
  | 'mutual_connection'
  | 'firm_news'
  | 'shared_interest'
  | 'previous_interaction'
  | 'custom';

export type SequenceStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled';

export type EmailStatus =
  | 'generating'
  | 'draft'
  | 'approved'
  | 'sent'
  | 'failed'
  | 'reply_detected';

export type InteractionType =
  | 'call'
  | 'coffee_chat'
  | 'video_call'
  | 'in_person'
  | 'email_reply'
  | 'linkedin_message'
  | 'other';

export interface UserPreferences {
  default_follow_up_delay: number;
  max_follow_ups: number;
  school: string;
  graduation_year: string;
  major: string;
  background_summary: string;
  email_signature?: string;
  onboarding_completed?: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  google_access_token: string | null;
  google_refresh_token: string | null;
  encryption_key_version: number | null;
  token_encryption_provider: "env" | "gcp-kms" | null;
  token_last_reencrypted_at: string | null;
  preferences: UserPreferences | null;
  gdpr_consent_at: string | null;
  gdpr_consent_version: string | null;
  data_processing_agreed: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  firm: string;
  title: string;
  group_name: string | null;
  school: string | null;
  linkedin_url: string | null;
  tags: string[];
  notes: string | null;
  status: ContactStatus;
  status_notes: string | null;
  status_changed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Interaction {
  id: string;
  user_id: string;
  contact_id: string;
  interaction_type: InteractionType;
  interaction_date: string;
  duration_minutes: number | null;
  summary: string | null;
  notes: string | null;
  follow_up_items: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface ContextFlag {
  id: string;
  contact_id: string;
  flag_type: ContextFlagType;
  flag_value: string;
  created_at: string;
}

export interface Sequence {
  id: string;
  user_id: string;
  contact_id: string;
  status: SequenceStatus;
  follow_up_delay_days: number;
  max_follow_ups: number;
  current_step: number;
  created_at: string;
  updated_at: string;
}

export interface EmailGenerationMetadata {
  tone?: string;
  approach?: string;
  personalization_elements?: string[];
  model_used?: string;
  prompt_version?: string;
}

export interface Email {
  id: string;
  sequence_id: string;
  contact_id: string;
  user_id: string;
  step_number: number;
  subject: string;
  body_draft: string;
  body_final: string | null;
  status: EmailStatus;
  scheduled_send_at: string | null;
  actual_sent_at: string | null;
  gmail_message_id: string | null;
  gmail_thread_id: string | null;
  gmail_draft_id: string | null;
  // Response learning fields
  response_received: boolean;
  response_received_at: string | null;
  word_count: number | null;
  context_flags_used: string[] | null;
  generation_metadata: EmailGenerationMetadata | null;
  created_at: string;
  updated_at: string;
}

// Email pattern types
export type EmailPatternType =
  | 'first.last'
  | 'first_last'
  | 'firstlast'
  | 'last.first'
  | 'last_first'
  | 'lastfirst'
  | 'flast'
  | 'firstl'
  | 'lfirst'
  | 'lastf'
  | 'f.last'
  | 'first.l'
  | 'unknown';

export interface FirmEmailPattern {
  id: string;
  firm_name: string;
  firm_aliases: string[];
  domain: string;
  pattern: EmailPatternType;
  example_format: string | null;
  confidence_score: number;
  verified_count: number;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

// Extended types with relations
export interface ContactWithFlags extends Contact {
  context_flags: ContextFlag[];
}

export interface SequenceWithEmailsOnly extends Sequence {
  emails: Email[];
}

export interface ContactWithSequence extends ContactWithFlags {
  sequences: SequenceWithEmailsOnly[];
}

export interface EmailWithContact extends Email {
  contact: Contact;
}

export interface SequenceWithEmails extends Sequence {
  emails: Email[];
  contact: Contact;
}

// Form types
export interface ContactFormData {
  first_name: string;
  last_name: string;
  email: string;
  firm: string;
  title: string;
  group_name?: string;
  school?: string;
  linkedin_url?: string;
  tags?: string[];
  notes?: string;
}

export interface ContextFlagFormData {
  flag_type: ContextFlagType;
  flag_value: string;
}

export interface UserPreferencesFormData {
  school: string;
  graduation_year: string;
  major: string;
  background_summary: string;
  default_follow_up_delay: number;
  max_follow_ups: number;
  email_signature?: string;
}

// API response types
export interface GeneratedEmail {
  subject: string;
  body: string;
}

export interface PipelineStats {
  total_contacts: number;
  not_contacted: number;
  emailed: number;
  follow_up_sent: number;
  replied: number;
  meeting_scheduled: number;
  passed: number;
  emails_sent_this_week: number;
  response_rate: number;
}

export interface NeedsAttentionItem {
  type: 'draft_pending' | 'follow_up_ready';
  email: EmailWithContact;
}

// Dashboard API response
export interface DashboardData {
  stats: {
    total_contacts: number;
    not_contacted: number;
    emailed: number;
    follow_up_sent: number;
    replied: number;
    meeting_scheduled: number;
    passed: number;
    emails_sent_this_week: number;
    response_rate: number;
  };
  contactsByStatus: Record<
    string,
    Array<{
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      firm: string;
      title: string;
    }>
  >;
  pendingDrafts: Array<{
    id: string;
    subject: string;
    created_at: string;
    step_number: number;
    contact: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      firm: string;
    };
  }>;
  activeSequences: Array<{
    id: string;
    current_step: number;
    max_follow_ups: number;
    contact: {
      id: string;
      first_name: string;
      last_name: string;
      firm: string;
    };
  }>;
}

// Sequence list page response
export interface SequenceListItem {
  id: string;
  status: string;
  current_step: number;
  max_follow_ups: number;
  follow_up_delay_days: number;
  created_at: string;
  updated_at: string;
  contact: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    firm: string;
    title: string;
    status: string;
  };
  emails: {
    id: string;
    step_number: number;
    status: string;
    subject: string;
    scheduled_send_at: string | null;
    actual_sent_at: string | null;
  }[];
}

// Sequence composer types
export interface EmailDraft {
  subject: string;
  body: string;
  approved: boolean;
  sendHour: number;
  sendMinute: number;
}

export interface ExistingSequence {
  id: string;
  status: string;
  current_step: number;
  max_follow_ups: number;
  follow_up_delay_days: number;
  emails: Email[];
}

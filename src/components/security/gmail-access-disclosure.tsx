import Link from "next/link";
import { Eye, Lock, Mail, ShieldCheck } from "lucide-react";

interface GmailAccessDisclosureProps {
  showTestingModeNote?: boolean;
}

export function GmailAccessDisclosure({
  showTestingModeNote = false,
}: GmailAccessDisclosureProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#12121A] p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-blue-400" />
        <h3 className="text-sm font-semibold text-white">Before you connect Gmail</h3>
      </div>

      <ul className="mt-4 space-y-3 text-sm text-white/70">
        <li className="flex items-start gap-3">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
          <span>Send emails from your Gmail account when you approve or send outreach.</span>
        </li>
        <li className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
          <span>Create Gmail drafts for scheduled follow-ups so outbound content stays in your mailbox.</span>
        </li>
        <li className="flex items-start gap-3">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
          <span>Read Gmail message metadata only, such as reply headers and thread IDs, to detect replies and stop sequences.</span>
        </li>
      </ul>

      <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] p-4 text-sm text-white/65">
        CoffeePing does not read or store the content of your existing inbox. OAuth tokens are encrypted at rest, and Google API data is used only to provide the product features you enable.
      </div>

      {showTestingModeNote ? (
        <p className="mt-3 text-xs text-amber-300/90">
          If Google shows <span className="font-medium text-amber-200">Access blocked</span>, your email may still need to be added as an approved test user until Google verification is complete.
        </p>
      ) : null}

      <p className="mt-4 text-xs text-white/50">
        Review our{" "}
        <Link href="/privacy" className="text-blue-300 hover:text-blue-200">
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link href="/security" className="text-blue-300 hover:text-blue-200">
          Security page
        </Link>
        .
      </p>
    </div>
  );
}

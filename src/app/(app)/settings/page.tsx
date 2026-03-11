import { Suspense } from "react";
import { SettingsContent } from "@/components/settings/settings-content";

function SettingsPageSkeleton() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="h-8 w-32 animate-pulse rounded bg-white/10" />
        <div className="h-4 w-64 mt-2 animate-pulse rounded bg-white/10" />
      </div>
      <div className="h-40 animate-pulse rounded-lg bg-white/10" />
      <div className="h-80 animate-pulse rounded-lg bg-white/10" />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsPageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

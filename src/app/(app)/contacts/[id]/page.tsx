import { Suspense } from "react";
import { ContactDetail } from "@/components/contacts/contact-detail";

interface ContactDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ContactDetailPage({
  params,
}: ContactDetailPageProps) {
  const { id } = await params;

  return (
    <Suspense fallback={<ContactDetailSkeleton />}>
      <ContactDetail contactId={id} />
    </Suspense>
  );
}

function ContactDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 animate-pulse rounded bg-white/10" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="h-64 animate-pulse rounded-lg bg-white/10" />
          <div className="h-48 animate-pulse rounded-lg bg-white/10" />
        </div>
        <div className="space-y-6">
          <div className="h-40 animate-pulse rounded-lg bg-white/10" />
          <div className="h-32 animate-pulse rounded-lg bg-white/10" />
        </div>
      </div>
    </div>
  );
}

import { Suspense } from "react";
import { SequenceComposer } from "@/components/compose/sequence-composer";

interface ComposePageProps {
  params: Promise<{ contactId: string }>;
}

export default async function ComposePage({ params }: ComposePageProps) {
  const { contactId } = await params;

  return (
    <Suspense fallback={<ComposePageSkeleton />}>
      <SequenceComposer contactId={contactId} />
    </Suspense>
  );
}

function ComposePageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-lg bg-gray-200" />
          <div className="h-32 animate-pulse rounded-lg bg-gray-200" />
        </div>
        <div className="lg:col-span-2">
          <div className="h-96 animate-pulse rounded-lg bg-gray-200" />
        </div>
      </div>
    </div>
  );
}

import { Suspense } from "react";
import { ContactsList } from "@/components/contacts/contacts-list";
import { ContactsHeader } from "@/components/contacts/contacts-header";

export default function ContactsPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<ContactsHeaderSkeleton />}>
        <ContactsHeader />
      </Suspense>
      <Suspense fallback={<ContactsListSkeleton />}>
        <ContactsList />
      </Suspense>
    </div>
  );
}

function ContactsHeaderSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="h-8 w-32 animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-48 mt-1 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
    </div>
  );
}

function ContactsListSkeleton() {
  return (
    <div className="rounded-lg border bg-white">
      <div className="p-4">
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-10 w-10 animate-pulse rounded-full bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/4 animate-pulse rounded bg-gray-200" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200" />
              </div>
              <div className="h-6 w-20 animate-pulse rounded bg-gray-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

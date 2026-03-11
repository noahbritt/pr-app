"use client";

import { Suspense, useState, useCallback } from "react";
import { ContactsList } from "@/components/contacts/contacts-list";
import { ContactsHeader } from "@/components/contacts/contacts-header";

function ContactsPageContent() {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleContactCreated = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  return (
    <div className="space-y-6">
      <ContactsHeader onContactCreated={handleContactCreated} />
      <ContactsList key={refreshKey} />
    </div>
  );
}

export default function ContactsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-white/50">Loading contacts...</div>}>
      <ContactsPageContent />
    </Suspense>
  );
}

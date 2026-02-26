"use client";

import { useState, useCallback } from "react";
import { ContactsList } from "@/components/contacts/contacts-list";
import { ContactsHeader } from "@/components/contacts/contacts-header";

export default function ContactsPage() {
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

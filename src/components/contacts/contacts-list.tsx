"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Mail, Trash2, Edit, ExternalLink } from "lucide-react";
import type { ContactWithFlags } from "@/types/database";
import { toast } from "sonner";

const statusColors: Record<string, string> = {
  not_contacted: "bg-gray-100 text-gray-700",
  emailed: "bg-blue-100 text-blue-700",
  follow_up_sent: "bg-yellow-100 text-yellow-700",
  replied: "bg-green-100 text-green-700",
  meeting_scheduled: "bg-purple-100 text-purple-700",
  passed: "bg-red-100 text-red-700",
};

const statusLabels: Record<string, string> = {
  not_contacted: "Not Contacted",
  emailed: "Emailed",
  follow_up_sent: "Follow-up Sent",
  replied: "Replied",
  meeting_scheduled: "Meeting Scheduled",
  passed: "Passed",
};

export function ContactsList() {
  const [contacts, setContacts] = useState<ContactWithFlags[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const searchParams = useSearchParams();

  const fetchContacts = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      const status = searchParams.get("status");
      const search = searchParams.get("search");

      if (status && status !== "all") params.set("status", status);
      if (search) params.set("search", search);

      const response = await fetch(`/api/contacts?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch contacts");

      const data = await response.json();
      setContacts(data);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      toast.error("Failed to load contacts");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, [searchParams]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this contact?")) {
      return;
    }

    try {
      const response = await fetch(`/api/contacts/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete contact");

      toast.success("Contact deleted");
      fetchContacts();
    } catch (error) {
      console.error("Error deleting contact:", error);
      toast.error("Failed to delete contact");
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center text-gray-500">
        Loading contacts...
      </div>
    );
  }

  if (contacts.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <p className="text-gray-500">No contacts found</p>
        <p className="mt-1 text-sm text-gray-400">
          Add your first contact to get started
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile card view */}
      <div className="space-y-3 md:hidden">
        {contacts.map((contact) => (
          <div key={contact.id} className="rounded-lg border bg-white p-4">
            <div className="flex items-start justify-between">
              <Link
                href={`/contacts/${contact.id}`}
                className="flex items-center gap-3"
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-amber-100 text-amber-700">
                    {contact.first_name[0]}
                    {contact.last_name[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium text-gray-900">
                    {contact.first_name} {contact.last_name}
                  </p>
                  <p className="text-sm text-gray-500">{contact.firm}</p>
                </div>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="shrink-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/compose/${contact.id}`}>
                      <Mail className="mr-2 h-4 w-4" />
                      Compose Email
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/contacts/${contact.id}`}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit Contact
                    </Link>
                  </DropdownMenuItem>
                  {contact.linkedin_url && (
                    <DropdownMenuItem asChild>
                      <a
                        href={contact.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        LinkedIn Profile
                      </a>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => handleDelete(contact.id)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Badge className={statusColors[contact.status]}>
                {statusLabels[contact.status]}
              </Badge>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table view */}
      <div className="hidden rounded-lg border bg-white md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contact</TableHead>
              <TableHead>Firm / Group</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Context Flags</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contacts.map((contact) => (
              <TableRow key={contact.id}>
                <TableCell>
                  <Link
                    href={`/contacts/${contact.id}`}
                    className="flex items-center gap-3 hover:underline"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-amber-100 text-amber-700">
                        {contact.first_name[0]}
                        {contact.last_name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-gray-900">
                        {contact.first_name} {contact.last_name}
                      </p>
                      <p className="text-sm text-gray-500">{contact.email}</p>
                    </div>
                  </Link>
                </TableCell>
                <TableCell>
                  <p className="font-medium">{contact.firm}</p>
                  {contact.group_name && (
                    <p className="text-sm text-gray-500">{contact.group_name}</p>
                  )}
                </TableCell>
                <TableCell>{contact.title}</TableCell>
                <TableCell>
                  <Badge className={statusColors[contact.status]}>
                    {statusLabels[contact.status]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {contact.context_flags?.slice(0, 2).map((flag) => (
                      <Badge key={flag.id} variant="outline" className="text-xs">
                        {flag.flag_type.replace("_", " ")}
                      </Badge>
                    ))}
                    {contact.context_flags?.length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{contact.context_flags.length - 2}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/compose/${contact.id}`}>
                          <Mail className="mr-2 h-4 w-4" />
                          Compose Email
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href={`/contacts/${contact.id}`}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit Contact
                        </Link>
                      </DropdownMenuItem>
                      {contact.linkedin_url && (
                        <DropdownMenuItem asChild>
                          <a
                            href={contact.linkedin_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="mr-2 h-4 w-4" />
                            LinkedIn Profile
                          </a>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => handleDelete(contact.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

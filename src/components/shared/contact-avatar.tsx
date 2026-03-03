"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface ContactAvatarProps {
  firstName: string;
  lastName: string;
  className?: string;
  fallbackClassName?: string;
}

export function ContactAvatar({
  firstName,
  lastName,
  className,
  fallbackClassName,
}: ContactAvatarProps) {
  const initials = `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase() || "?";

  return (
    <Avatar className={className}>
      <AvatarFallback className={cn("bg-blue-500/15 text-blue-300", fallbackClassName)}>
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

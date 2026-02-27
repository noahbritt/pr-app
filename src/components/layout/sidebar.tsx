"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  LayoutDashboard,
  Users,
  Mail,
  Settings,
  Coffee,
  PauseCircle,
  Loader2,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Contacts", href: "/contacts", icon: Users },
  { name: "Sequences", href: "/sequences", icon: Mail },
  { name: "Settings", href: "/settings", icon: Settings },
];

interface SidebarProps {
  onPauseAll?: () => void;
  isPausing?: boolean;
  activeSequenceCount?: number | null;
  onNavClick?: () => void;
}

export function Sidebar({ onPauseAll, isPausing, activeSequenceCount, onNavClick }: SidebarProps) {
  const pathname = usePathname();

  const allPaused = activeSequenceCount !== undefined && activeSequenceCount !== null && activeSequenceCount === 0;
  const hasActiveSequences = activeSequenceCount !== undefined && activeSequenceCount !== null && activeSequenceCount > 0;

  return (
    <div className="flex h-full w-64 flex-col border-r bg-white">
      {/* Logo */}
      <Link href="/dashboard" className="flex h-16 items-center gap-2 border-b px-6 hover:bg-gray-50 transition-colors">
        <Coffee className="h-6 w-6 text-amber-600" />
        <span className="text-xl font-semibold text-gray-900">CoffeePing</span>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {navigation.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavClick}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-amber-50 text-amber-700"
                  : "text-gray-700 hover:bg-gray-100"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Emergency Pause Button */}
      <div className="border-t p-3">
        {allPaused ? (
          <div className="flex items-center justify-center gap-2 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
            <CheckCircle className="h-4 w-4" />
            All Sequences Paused
          </div>
        ) : (
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start gap-2",
              hasActiveSequences
                ? "text-red-600 hover:bg-red-50 hover:text-red-700"
                : "text-gray-400"
            )}
            onClick={onPauseAll}
            disabled={isPausing || !hasActiveSequences}
          >
            {isPausing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PauseCircle className="h-4 w-4" />
            )}
            {isPausing
              ? "Pausing..."
              : hasActiveSequences
              ? `Pause All (${activeSequenceCount})`
              : "No Active Sequences"}
          </Button>
        )}
      </div>

      {/* User */}
      <div className="flex items-center gap-3 border-t px-4 py-3">
        <UserButton afterSignOutUrl="/" />
        <span className="text-sm text-gray-600">Account</span>
      </div>
    </div>
  );
}

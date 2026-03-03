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

  const noActiveSequences = activeSequenceCount !== undefined && activeSequenceCount !== null && activeSequenceCount === 0;
  const hasActiveSequences = activeSequenceCount !== undefined && activeSequenceCount !== null && activeSequenceCount > 0;

  return (
    <div className="flex h-full w-64 flex-col border-r border-white/10 bg-[#12121A]">
      {/* Logo */}
      <Link href="/dashboard" className="flex h-16 items-center gap-2 border-b border-white/10 px-6 transition-colors hover:bg-white/5">
        <Coffee className="h-6 w-6 text-blue-400" />
        <span className="text-xl font-semibold text-white">CoffeePing</span>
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
                  ? "bg-blue-500/15 text-blue-300"
                  : "text-white/70 hover:bg-white/5 hover:text-white"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Emergency Pause Button */}
      <div className="border-t border-white/10 p-3">
        {noActiveSequences ? (
          <div className="flex items-center justify-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">
            <CheckCircle className="h-4 w-4" />
            No Active Sequences
          </div>
        ) : (
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start gap-2 border-white/20 bg-transparent text-white",
              hasActiveSequences
                ? "text-red-300 hover:bg-red-500/15 hover:text-red-200"
                : "text-white/40"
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
      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
        <UserButton afterSignOutUrl="/" />
        <span className="text-sm text-white/60">Account</span>
      </div>
    </div>
  );
}

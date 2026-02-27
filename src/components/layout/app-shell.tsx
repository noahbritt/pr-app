"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Sidebar } from "./sidebar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, Menu, Coffee } from "lucide-react";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter();
  const [isPausing, setIsPausing] = useState(false);
  const [activeSequenceCount, setActiveSequenceCount] = useState<number | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Check onboarding status
  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const response = await fetch("/api/users/me");
        if (!response.ok) return;
        const user = await response.json();
        const prefs = user.preferences;
        const isOnboarded =
          prefs?.onboarding_completed === true || !!prefs?.school;
        if (!isOnboarded) {
          router.replace("/onboarding");
          return;
        }
      } catch (error) {
        console.error("Error checking onboarding:", error);
      } finally {
        setOnboardingChecked(true);
      }
    };
    checkOnboarding();
  }, [router]);

  const fetchActiveCount = useCallback(async () => {
    try {
      const response = await fetch("/api/sequences?status=active");
      if (response.ok) {
        const data = await response.json();
        setActiveSequenceCount(data.length);
      }
    } catch (error) {
      console.error("Error fetching active sequences:", error);
    }
  }, []);

  useEffect(() => {
    fetchActiveCount();
    // Refresh count every 30 seconds
    const interval = setInterval(fetchActiveCount, 30000);
    return () => clearInterval(interval);
  }, [fetchActiveCount]);

  const handlePauseAll = async () => {
    if (isPausing) return;

    const confirmed = window.confirm(
      "Are you sure you want to pause ALL active sequences? This will stop all pending emails from being sent."
    );

    if (!confirmed) return;

    setIsPausing(true);
    try {
      const response = await fetch("/api/sequences/pause-all", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to pause sequences");
      }

      const data = await response.json();
      toast.success(`Paused ${data.count} active sequences`);
      setActiveSequenceCount(0);
    } catch {
      toast.error("Failed to pause sequences. Please try again.");
    } finally {
      setIsPausing(false);
    }
  };

  if (!onboardingChecked) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Mobile/tablet top bar */}
      <div className="flex h-14 items-center justify-between border-b bg-white px-4 lg:hidden">
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <Sidebar
              onPauseAll={handlePauseAll}
              isPausing={isPausing}
              activeSequenceCount={activeSequenceCount}
              onNavClick={() => setSidebarOpen(false)}
            />
          </SheetContent>
        </Sheet>
        <div className="flex items-center gap-2">
          <Coffee className="h-5 w-5 text-amber-600" />
          <span className="text-lg font-semibold text-gray-900">CoffeePing</span>
        </div>
        <UserButton afterSignOutUrl="/" />
      </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Desktop sidebar */}
        <div className="hidden lg:flex">
          <Sidebar
            onPauseAll={handlePauseAll}
            isPausing={isPausing}
            activeSequenceCount={activeSequenceCount}
          />
        </div>
        <main className="min-w-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-7xl p-4 sm:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

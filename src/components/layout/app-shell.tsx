"use client";

import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "./sidebar";
import { toast } from "sonner";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [isPausing, setIsPausing] = useState(false);
  const [activeSequenceCount, setActiveSequenceCount] = useState<number | null>(null);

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

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        onPauseAll={handlePauseAll}
        isPausing={isPausing}
        activeSequenceCount={activeSequenceCount}
      />
      <main className="flex-1 overflow-auto">
        <div className="mx-auto max-w-7xl p-6">{children}</div>
      </main>
    </div>
  );
}

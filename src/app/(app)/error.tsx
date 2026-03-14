"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <AlertCircle className="h-10 w-10 text-red-400" />
      <h2 className="text-xl font-semibold text-white">Something went wrong</h2>
      <p className="max-w-md text-sm text-white/50">
        An unexpected error occurred. Our team has been notified. You can try
        again or head back to the dashboard.
      </p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => (window.location.href = "/dashboard")}>
          Go to Dashboard
        </Button>
        <Button onClick={reset} className="bg-blue-500 hover:bg-blue-400">
          Try Again
        </Button>
      </div>
    </div>
  );
}

import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Coffee, Mail, Users, Calendar, ArrowRight, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const { userId } = await auth();

  // If already logged in, redirect to dashboard
  if (userId) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-white">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <Coffee className="h-6 w-6 text-amber-600" />
            <span className="text-xl font-semibold">CoffeePing</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/sign-in">
              <Button variant="ghost">Sign in</Button>
            </Link>
            <Link href="/sign-up">
              <Button className="bg-amber-600 hover:bg-amber-700">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center">
          <p className="text-sm font-medium text-amber-600 mb-4">
            Built by bankers, for future bankers
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Land your dream{" "}
            <span className="text-amber-600">investment banking</span> job
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-gray-600 sm:text-lg">
            CoffeePing helps college students manage their networking outreach
            with AI-powered personalized emails that actually get responses.
            No more awkward cold emails.
          </p>
          <div className="mt-10 flex justify-center gap-4">
            <Link href="/sign-up">
              <Button size="lg" className="bg-amber-600 hover:bg-amber-700">
                Start Networking
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="mt-24 grid gap-8 md:grid-cols-3">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-100">
              <Users className="h-6 w-6 text-amber-600" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">Contact Management</h3>
            <p className="mt-2 text-gray-600">
              Organize bankers by firm, group, and status. Track every
              interaction in one place.
            </p>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-100">
              <Mail className="h-6 w-6 text-amber-600" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">AI-Powered Emails</h3>
            <p className="mt-2 text-gray-600">
              Generate personalized outreach emails that sound human, not like
              templates. You approve every message.
            </p>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-100">
              <Calendar className="h-6 w-6 text-amber-600" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">Smart Follow-ups</h3>
            <p className="mt-2 text-gray-600">
              Automatic follow-up scheduling with reply detection. Never
              let a lead go cold.
            </p>
          </div>
        </div>

        {/* Why CoffeePing */}
        <div className="mt-24">
          <h2 className="text-center text-3xl font-bold text-gray-900">
            Why CoffeePing?
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="flex gap-4 rounded-lg border bg-white p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-100">
                <Shield className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <h4 className="font-semibold">Human-in-the-Loop</h4>
                <p className="mt-1 text-sm text-gray-600">
                  Every email is reviewed and approved by you before sending.
                  No embarrassing auto-sends or AI hallucinations.
                </p>
              </div>
            </div>
            <div className="flex gap-4 rounded-lg border bg-white p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100">
                <Zap className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h4 className="font-semibold">Reply Detection</h4>
                <p className="mt-1 text-sm text-gray-600">
                  Automatically stops follow-ups when someone replies.
                  No awkward double-sends after they&apos;ve already responded.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-24 rounded-2xl bg-amber-600 p-6 text-center text-white sm:p-12">
          <h2 className="text-3xl font-bold">Ready to start networking?</h2>
          <p className="mt-4 text-amber-100">
            Join students who are taking control of their IB recruiting journey.
          </p>
          <Link href="/sign-up">
            <Button size="lg" variant="secondary" className="mt-8">
              Get Started Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex flex-col items-center gap-2 text-sm text-gray-500 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-2">
              <Coffee className="h-4 w-4" />
              <span>CoffeePing</span>
            </div>
            <p>Built by bankers, for future bankers.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

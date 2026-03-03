"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface MarketingNavProps {
  featuresHref: string;
  activePage?: "home" | "pricing";
}

export function MarketingNav({
  featuresHref,
  activePage = "home",
}: MarketingNavProps) {
  const links = [
    { href: featuresHref, label: "Features", active: false },
    { href: "/pricing", label: "Pricing", active: activePage === "pricing" },
    { href: "/security", label: "Security", active: false },
    { href: "/sign-in", label: "Log In", active: false },
  ];

  return (
    <nav className="fixed top-0 z-50 w-full border-b border-white/10 bg-[#0A0A0F]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="text-xl font-semibold tracking-tight">
          CoffeePing
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={
                link.active
                  ? "text-sm text-white transition-colors"
                  : "text-sm text-white/60 transition-colors hover:text-white"
              }
            >
              {link.label}
            </Link>
          ))}
        </div>

        <Link
          href="/sign-up"
          className="hidden rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-400 md:inline-flex"
        >
          Get Started Free
        </Link>

        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-white/80 transition-colors hover:bg-white/10 hover:text-white md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </SheetTrigger>

          <SheetContent
            side="right"
            className="w-64 border-white/10 bg-[#12121A] p-4 text-white"
          >
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <div className="mt-8 space-y-1">
              {links.map((link) => (
                <SheetClose asChild key={link.label}>
                  <Link
                    href={link.href}
                    className={
                      link.active
                        ? "block rounded-lg px-3 py-2 text-sm text-white"
                        : "block rounded-lg px-3 py-2 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                    }
                  >
                    {link.label}
                  </Link>
                </SheetClose>
              ))}

              <SheetClose asChild>
                <Link
                  href="/sign-up"
                  className="mt-2 block rounded-lg bg-blue-500 px-3 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-blue-400"
                >
                  Get Started Free
                </Link>
              </SheetClose>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}

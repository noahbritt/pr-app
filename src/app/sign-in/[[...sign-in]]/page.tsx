import { SignIn } from "@clerk/nextjs";
import Link from "next/link";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0F] px-4 py-12">
      <Link
        href="/"
        className="mb-8 text-2xl font-semibold tracking-tight text-white"
      >
        CoffeePing
      </Link>

      <SignIn
        appearance={{
          variables: {
            colorBackground: "#12121A",
            colorText: "white",
            colorTextSecondary: "rgba(255,255,255,0.6)",
            colorPrimary: "#3b82f6",
            colorInputBackground: "rgba(255,255,255,0.06)",
            colorInputText: "white",
            borderRadius: "0.5rem",
          },
        }}
      />

      <p className="mt-8 text-sm text-white/40">
        Don&apos;t have an account?{" "}
        <Link href="/sign-up" className="text-blue-400 hover:text-blue-300">
          Sign up
        </Link>
      </p>
    </div>
  );
}

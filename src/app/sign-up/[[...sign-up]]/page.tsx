import { SignUp } from "@clerk/nextjs";
import { dark } from "@clerk/themes";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0A0A0F] bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_45%)] p-4">
      <SignUp
        appearance={{
          baseTheme: dark,
          elements: {
            rootBox: "mx-auto",
            card: "bg-[#12121A] border border-white/10",
          },
        }}
        fallback={
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-blue-400" />
            <p className="text-sm text-white/50">Loading sign-up...</p>
          </div>
        }
      />
    </div>
  );
}

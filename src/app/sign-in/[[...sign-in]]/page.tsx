import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0A0A0F] bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_45%)] p-4">
      <SignIn />
    </div>
  );
}

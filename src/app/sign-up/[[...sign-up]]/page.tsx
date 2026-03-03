import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function SignUpPage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/onboarding");
  }

  // Derive Clerk Account Portal URL from the publishable key.
  // The key is base64(instance-domain + "$") prefixed with pk_test_ or pk_live_.
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const instance = Buffer.from(pk.replace(/^pk_(test|live)_/, ""), "base64")
    .toString()
    .replace(/\$$/, "");

  const afterUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/onboarding`;
  redirect(`https://${instance}/sign-up?redirect_url=${encodeURIComponent(afterUrl)}`);
}

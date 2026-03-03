import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function SignInPage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/dashboard");
  }

  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const instance = Buffer.from(pk.replace(/^pk_(test|live)_/, ""), "base64")
    .toString()
    .replace(/\$$/, "");

  const afterUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/dashboard`;
  redirect(`https://${instance}/sign-in?redirect_url=${encodeURIComponent(afterUrl)}`);
}

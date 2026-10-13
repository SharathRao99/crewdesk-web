import { headers } from "next/headers";
import Link from "next/link";

import { JoinForm } from "@/features/auth/join-form";
import { serverApi } from "@/lib/api/server";
import { clientAddress } from "@/lib/client-ip";
import { linkToken } from "@/lib/schemas";

export const metadata = { title: "Set up your account", robots: { index: false, follow: false } };

function Invalid() {
  return (
    <div className="max-w-sm text-center">
      <h1 className="text-xl font-semibold">This link is no longer valid</h1>
      <p className="mt-2 text-sm text-muted-foreground">It may have been used already, or it has expired. Ask HR for a new one. If you have already set your password, you can sign in.</p>
      <Link href="/login" className="mt-4 inline-block text-sm text-primary underline">Go to sign in</Link>
    </div>
  );
}

export default async function Page({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  if (!linkToken.safeParse(token).success) return <Invalid />; // never send a malformed token to the API
  let who;
  try {
    const ip = clientAddress(await headers());
    who = (await serverApi({ "X-Client-IP": ip }).GET("/public/join/{token}", { params: { path: { token } } })).data;
  } catch {
    who = undefined;
  }
  if (!who || who.state !== "open") return <Invalid />;
  return <JoinForm token={token} name={who.name ?? ""} company={who.company ?? "your company"} />;
}

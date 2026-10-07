import { requireSession } from "@/lib/session";

export const metadata = { title: "Email templates · Talent Sourcer" };

export default async function TemplatesPage() {
  await requireSession();
  return <h1 className="text-xl font-semibold">Email templates</h1>;
}

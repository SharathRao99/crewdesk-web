import { TemplatesPage } from "@/features/templates/templates-page";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Email templates · Talent Sourcer" };

export default async function Page() {
  await requireSession();
  return <TemplatesPage />;
}

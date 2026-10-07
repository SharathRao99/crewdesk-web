import { RolesPage } from "@/features/roles/roles-page";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Roles and budget · Talent Sourcer" };

export default async function Page() {
  await requireSession();
  return <RolesPage />;
}

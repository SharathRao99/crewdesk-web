import { RoleEditor } from "@/features/roles/role-editor";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Role · Talent Sourcer" };

// "new" makes a role (optionally copied from another with ?copy=name); anything else edits that role.
export default async function Page({ params, searchParams }: { params: Promise<{ name: string }>; searchParams: Promise<{ copy?: string }> }) {
  await requireSession();
  const { name } = await params;
  const { copy } = await searchParams;
  return name === "new" ? <RoleEditor key={copy ?? "blank"} name={null} copyOf={copy ?? null} /> : <RoleEditor key={name} name={name} />;
}

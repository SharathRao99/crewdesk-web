import { TemplateEditor } from "@/features/templates/template-editor";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Template · Talent Sourcer" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  return <TemplateEditor id={id === "new" ? null : id} />;
}

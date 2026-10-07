import { Clock, Link2Off, CheckCircle2 } from "lucide-react";
import { headers } from "next/headers";

import { Message, ScreeningForm } from "@/features/screening/screening-form";
import { serverApi } from "@/lib/api/server";

export const metadata = { title: "A few quick questions", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  let data;
  try {
    ({ data } = await serverApi({ "X-Client-IP": forwarded.slice(0, 64) }).GET("/public/screening/{token}", { params: { path: { token } } }));
  } catch {
    data = undefined;
  }
  if (!data) {
    return <Message icon={<Clock className="size-10 text-muted-foreground" />} title="We could not load this page" text="Please try again in a moment." />;
  }

  const company = data.company_name ?? "the company";
  switch (data.state) {
    case "open":
      return <ScreeningForm token={token} firstName={data.first_name ?? ""} roleTitle={data.role_title ?? "open"} companyName={company} />;
    case "answered":
      return <Message icon={<CheckCircle2 className="size-10 text-emerald-600" />} title="We already have your answers" text="Thank you. There is nothing more to do here." />;
    case "expired":
      return <Message icon={<Clock className="size-10 text-muted-foreground" />} title="This link has expired" text={`Please ask ${company} to send you a new one.`} />;
    default:
      return <Message icon={<Link2Off className="size-10 text-muted-foreground" />} title="This link is not valid" text="Please check you opened the whole link from your email, or ask the sender for a new one." />;
  }
}

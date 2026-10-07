import { serverApi } from "@/lib/api/server";
import { apiHeaders, requireSession } from "@/lib/session";

export const metadata = { title: "Candidates · Talent Sourcer" };

// Placeholder until the candidates screen lands; it already goes through the real data path.
export default async function CandidatesPage() {
  const session = await requireSession();
  const { data } = await serverApi(apiHeaders(session)).GET("/candidates", { params: { query: { limit: 1 } } });
  return (
    <div>
      <h1 className="text-xl font-semibold">Candidates</h1>
      <p className="mt-2 text-sm text-muted-foreground">{data ? `${data.total} candidates in your company.` : "Could not load candidates."}</p>
    </div>
  );
}

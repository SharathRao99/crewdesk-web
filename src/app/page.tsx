import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { serverApi } from "@/lib/api/server";

export const dynamic = "force-dynamic";

async function apiIsOnline(): Promise<boolean> {
  try {
    const { data } = await serverApi().GET("/health", { signal: AbortSignal.timeout(3000) });
    return data?.status === "ok";
  } catch {
    return false;
  }
}

export default async function Home() {
  const online = await apiIsOnline();
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Talent Sourcer</CardTitle>
          <CardDescription>Foundation check. Sign-in and candidates arrive in the next phase.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">Backend API</span>
          <Badge variant={online ? "default" : "destructive"}>{online ? "API online" : "API offline"}</Badge>
        </CardContent>
      </Card>
    </main>
  );
}

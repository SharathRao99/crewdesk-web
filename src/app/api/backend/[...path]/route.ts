import { env } from "@/lib/env";

/**
 * The only door from the browser to the Python API. It adds the service key, which the
 * browser never sees.
 *
 * Phase 0: there is no login yet, so only the paths in PUBLIC_PATHS are forwarded and
 * everything else is refused. Phase 1 adds the session check, and with it the tenant and
 * user headers, before anything else is allowed through.
 */
const PUBLIC_PATHS = new Set(["health"]);
const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type Ctx = { params: Promise<{ path: string[] }> };

function json(status: number, detail: string) {
  return Response.json({ detail }, { status });
}

async function handle(request: Request, { params }: Ctx): Promise<Response> {
  const { path } = await params;

  // Refuse anything that could climb out of the API's own routes.
  if (path.some((s) => s === "" || s === "." || s === ".." || /[\\/]/.test(s))) {
    return json(400, "Invalid path");
  }
  const target = path.join("/");
  if (!PUBLIC_PATHS.has(target)) {
    return json(401, "Sign in required");
  }

  const search = new URL(request.url).search;
  const hasBody = METHODS_WITH_BODY.has(request.method);
  try {
    const upstream = await fetch(`${env.API_URL}/${target}${search}`, {
      method: request.method,
      headers: {
        "X-Service-Key": env.API_SERVICE_KEY,
        ...(hasBody ? { "Content-Type": request.headers.get("content-type") ?? "application/json" } : {}),
      },
      body: hasBody ? await request.text() : undefined,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return json(502, "API unreachable");
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as PUT, handle as DELETE };

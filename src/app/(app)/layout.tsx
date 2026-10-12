import { MeProvider } from "@/components/shell/me-context";
import { getMe } from "@/lib/me";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // The real check (the proxy file only redirects optimistically). getMe() is cached for the request,
  // so each module layout and page below shares this one call to the API.
  const me = await getMe();
  return <MeProvider me={me}>{children}</MeProvider>;
}

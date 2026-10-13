import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { serverApi } from "@/lib/api/server";
import { avatarSrc } from "@/lib/avatar-render";
import { apiHeaders, requireSession } from "@/lib/session";
import { MODULE_IDS } from "@/modules/registry";

const MeSchema = z.object({
  id: z.string(),
  email: z.string(),
  tenant: z.string(),
  tenant_name: z.string(),
  role: z.enum(["admin", "recruiter", "employee"]),
  must_change_password: z.boolean(),
  // An id this build does not know (a newer API) is dropped instead of breaking the page.
  modules: z.array(z.string()).transform((ids) => ids.filter((id) => (MODULE_IDS as readonly string[]).includes(id))),
  session_version: z.number().int(),
  avatar: z.object({ style: z.string(), seed: z.string() }),
  can_approve: z.boolean().default(false), // may decide employees' requests: HR, or a reporting manager (when the company allows it)
});
// avatar_src: the picture itself, drawn here on the server so the browser never downloads the drawing code.
export type Me = z.infer<typeof MeSchema> & { avatar_src: string };

/**
 * Who is signed in, as the API sees them. Cached for the request, so the layouts and pages that ask
 * share one call. The API is the authority on access: this is what the menus are built from.
 */
export const getMe = cache(async (): Promise<Me> => {
  const session = await requireSession();
  const { data, response } = await serverApi(apiHeaders(session)).GET("/me");
  // The API no longer accepts this user (disabled, signed out everywhere, or the company was switched off).
  if (response.status === 401 || response.status === 403) redirect("/signout");
  const parsed = MeSchema.safeParse(data);
  if (!parsed.success) throw new Error("The API is unavailable");
  return { ...parsed.data, avatar_src: await avatarSrc(parsed.data.avatar.style, parsed.data.avatar.seed) };
});

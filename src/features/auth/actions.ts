"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { serverApi } from "@/lib/api/server";
import { clientAddress } from "@/lib/client-ip";
import { linkToken, newPassword, text } from "@/lib/schemas";
import { apiHeaders, createSession, deleteSession, requireSession } from "@/lib/session";
import { homeFor } from "@/modules/registry";

export type FormState = { error?: string } | undefined;

const LoginSchema = z.object({
  email: text(254).min(1),
  password: z.string().min(1).max(256),
});

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter your email and password" };

  let result;
  try {
    const ip = clientAddress(await headers());
    result = await serverApi({ "X-Client-IP": ip }).POST("/auth/login", { body: parsed.data });
  } catch {
    return { error: "Sign-in is unavailable right now. Please try again." };
  }
  const { data, response } = result;
  if (!data) {
    // The same message for a wrong password, an unknown email and a locked account.
    if (response.status === 429) return { error: "Too many attempts. Please wait a few minutes and try again." };
    return { error: response.status === 401 ? "Invalid email or password" : "Sign-in is unavailable right now. Please try again." };
  }

  await createSession({
    uid: data.id, tenant: data.tenant, role: data.role as "admin" | "recruiter" | "employee",
    mustChange: data.must_change_password, sv: data.session_version,
  });
  redirect(data.must_change_password ? "/change-password" : homeFor(data.modules ?? [], data.role));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

const PasswordSchema = z
  .object({
    old: z.string().min(1, "Enter your current password").max(256),
    new: newPassword,
    confirm: z.string(),
  })
  .refine((v) => v.new === v.confirm, { message: "The new passwords do not match", path: ["confirm"] });

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession({ allowPasswordChange: true });
  const parsed = PasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data, response } = await serverApi(apiHeaders(session)).POST("/me/password", {
    body: { old: parsed.data.old, new: parsed.data.new },
  });
  if (response.status === 400) return { error: "Your current password is incorrect" };
  if (response.status === 422) return { error: "Use at least 10 characters" };
  if (!data) return { error: "Could not change the password. Please try again." };

  // Changing the password ends every other session; this one carries on with the new version.
  await createSession({ ...session, mustChange: false, sv: data.session_version });
  const me = await serverApi({ ...apiHeaders({ ...session, sv: data.session_version }) }).GET("/me");
  redirect(homeFor(me.data?.modules ?? [], me.data?.role));
}

// ---------- setting up an employee login from the link HR gave them ----------

const JoinSchema = z
  .object({ token: linkToken, password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The two passwords do not match", path: ["confirm"] });

export async function joinAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = JoinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let result;
  try {
    const ip = clientAddress(await headers());
    result = await serverApi({ "X-Client-IP": ip }).POST("/public/join/{token}", {
      params: { path: { token: parsed.data.token } }, body: { password: parsed.data.password },
    });
  } catch {
    return { error: "This is unavailable right now. Please try again." };
  }
  const { data, response } = result;
  if (!data) {
    if (response.status === 410) return { error: "This link is no longer valid. Ask HR for a new one." };
    if (response.status === 429) return { error: "Too many attempts. Please wait a few minutes and try again." };
    if (response.status === 422) return { error: "Use at least 10 characters" };
    return { error: "This is unavailable right now. Please try again." };
  }
  await createSession({
    uid: data.id, tenant: data.tenant, role: data.role as "admin" | "recruiter" | "employee",
    mustChange: false, sv: data.session_version,
  });
  redirect(homeFor(data.modules ?? [], data.role));
}

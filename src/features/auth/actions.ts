"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { serverApi } from "@/lib/api/server";
import { apiHeaders, createSession, deleteSession, requireSession } from "@/lib/session";

export type FormState = { error?: string } | undefined;

const LoginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter your email and password" };

  let result;
  try {
    result = await serverApi().POST("/auth/login", { body: parsed.data });
  } catch {
    return { error: "Sign-in is unavailable right now. Please try again." };
  }
  const { data, response } = result;
  if (!data) {
    // The same message for a wrong password, an unknown email and a locked account.
    return { error: response.status === 401 ? "Invalid email or password" : "Sign-in is unavailable right now. Please try again." };
  }

  await createSession({ uid: data.id, tenant: data.tenant, role: data.role as "admin" | "recruiter", mustChange: data.must_change_password });
  redirect(data.must_change_password ? "/change-password" : "/candidates");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

const PasswordSchema = z
  .object({
    old: z.string().min(1, "Enter your current password"),
    new: z.string().min(10, "Use at least 10 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.new === v.confirm, { message: "The new passwords do not match", path: ["confirm"] });

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession({ allowPasswordChange: true });
  const parsed = PasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { response } = await serverApi(apiHeaders(session)).POST("/me/password", {
    body: { old: parsed.data.old, new: parsed.data.new },
  });
  if (response.status === 400) return { error: "Your current password is incorrect" };
  if (response.status === 422) return { error: "Use at least 10 characters" };
  if (response.status !== 204) return { error: "Could not change the password. Please try again." };

  await createSession({ ...session, mustChange: false });
  redirect("/candidates");
}

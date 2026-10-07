import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Change password · Talent Sourcer" };

export default async function ChangePasswordPage() {
  const session = await requireSession({ allowPasswordChange: true });
  return <ChangePasswordForm forced={session.mustChange} />;
}

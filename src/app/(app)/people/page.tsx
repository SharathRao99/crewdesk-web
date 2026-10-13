import { redirect } from "next/navigation";

import { getMe } from "@/lib/me";

export default async function PeopleHome() {
  const me = await getMe();
  redirect(me.role === "employee" ? "/people/me" : "/people/employees");
}

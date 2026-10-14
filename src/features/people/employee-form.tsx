"use client";

import { useForm } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { EmployeeOut } from "@/lib/api/types";

import { EmployeeAvatar } from "./employee-avatar";
import { useCreateEmployee, useEmployeeOptions, useUpdateEmployee } from "./queries";
import { EMPTY_EMPLOYEE, employeeFormSchema, toCreatePayload, toPatchPayload, type EmployeeFormValues } from "./schema";
import { StatusBadge, formatDate } from "./ui-bits";

const errorText = (errors: unknown[]) => errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).filter(Boolean)[0] as string | undefined;

function FieldError({ text, id }: { text?: string; id: string }) {
  return text ? <p id={id} role="alert" className="text-sm text-destructive">{text}</p> : null;
}

const fromEmployee = (e: EmployeeOut): EmployeeFormValues => ({
  name: e.name, work_email: e.work_email, joining_date: e.joining_date, employee_no: e.employee_no, phone: e.phone ?? "",
  designation: e.designation ?? "", department: e.department ?? "", manager_id: e.manager_id ?? "", status: e.status === "inactive" ? "inactive" : "active", is_manager: e.is_manager,
});

/** Says what choosing this person as the manager means for approvals. */
function ManagerHint({ chosen }: { chosen?: { name: string; is_manager: boolean; manager_role?: boolean | null } }) {
  if (!chosen) return null;
  const text = chosen.is_manager
    ? `${chosen.name} can approve this person's requests.`
    : chosen.manager_role === false
      ? `${chosen.name} is set as not a manager, so only HR can approve this person's requests. Turn on Manager on ${chosen.name}'s page to change that.`
      : `${chosen.name} will become a manager and can approve this person's requests.`;
  return <p className="text-xs text-muted-foreground">{text}</p>;
}

/** Add a new employee, or edit an existing one. Same fields; the API re-checks everything. */
export function EmployeeForm({ employee, aboveForm }: { employee?: EmployeeOut; aboveForm?: React.ReactNode }) {
  const router = useRouter();
  const create = useCreateEmployee();
  const update = useUpdateEmployee(employee?.id ?? "");
  const options = useEmployeeOptions();
  const [serverError, setServerError] = useState<string | null>(null);
  const editing = Boolean(employee);

  const form = useForm({
    defaultValues: employee ? fromEmployee(employee) : EMPTY_EMPLOYEE,
    validators: { onChange: employeeFormSchema, onSubmit: employeeFormSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      try {
        const values = employeeFormSchema.parse(value); // tidy (trim, lower-case) what is sent
        if (employee) {
          await update.mutateAsync(toPatchPayload(values, employee.is_manager));
          toast.success("Employee saved");
        } else {
          const created = await create.mutateAsync(toCreatePayload(values));
          toast.success(`${created.name} added`);
          router.push(`/people/employees/${created.id}`);
        }
      } catch (e) {
        setServerError((e as Error).message); // for example a work email that is already used, which only the server knows
      }
    },
  });

  const managers = [
    { value: "none", label: "No manager" },
    ...(options.data ?? []).filter((o) => o.id !== employee?.id).map((o) => ({ value: o.id, label: `${o.name} (${o.employee_no})` })),
  ];
  // The current manager may be inactive (so missing from the picker): keep showing them instead of "No manager".
  if (employee?.manager_id && !managers.some((m) => m.value === employee.manager_id)) {
    managers.push({ value: employee.manager_id, label: employee.manager_name ?? "Current manager" });
  }
  const busy = create.isPending || update.isPending;

  const text = (name: "name" | "work_email" | "phone" | "designation" | "department" | "employee_no", label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <form.Field name={name}>
      {(field) => {
        const error = field.state.meta.isTouched ? errorText(field.state.meta.errors) : undefined;
        return (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={name}>{label}</Label>
            <Input
              id={name} className="h-10" value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)}
              aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} {...props}
            />
            {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
            <FieldError id={`${name}-error`} text={error} />
          </div>
        );
      }}
    </form.Field>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/people/employees" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Employees</Link>
      {employee ? (
        <div className="flex items-center gap-4">
          <EmployeeAvatar id={employee.id} name={employee.name} className="size-16" />
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold"><span className="truncate">{employee.name}</span><StatusBadge status={employee.status} />{employee.is_manager && <Badge variant="outline">Manager</Badge>}</h1>
            <p className="text-sm text-muted-foreground">
              {employee.employee_no} · Joined {formatDate(employee.joining_date)}
              {employee.manager_name && <> · Reports to <Link href={`/people/employees/${employee.manager_id}`} className="text-primary hover:underline">{employee.manager_name}</Link></>}
            </p>
            <p className="text-xs text-muted-foreground">{employee.has_login ? "Has a login" : "No login yet"}</p>
          </div>
        </div>
      ) : (
        <h1 className="text-xl font-semibold">Add employee</h1>
      )}

      {aboveForm}
      {aboveForm && <h2 className="mt-8 font-medium">Details</h2>}
      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="mt-4 flex flex-col gap-4">
        {serverError && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{serverError}</div>}
        <div className="grid gap-4 md:grid-cols-2">
          {text("name", "Full name", { autoComplete: "off", maxLength: 100 })}
          {text("work_email", "Work email", { type: "email", autoComplete: "off", maxLength: 254, inputMode: "email" })}

          <form.Field name="joining_date">
            {(field) => {
              const error = field.state.meta.isTouched ? errorText(field.state.meta.errors) : undefined;
              return (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="joining_date">Joining date</Label>
                  <Input id="joining_date" type="date" className="h-10" value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? "joining_date-error" : undefined} />
                  <FieldError id="joining_date-error" text={error} />
                </div>
              );
            }}
          </form.Field>
          {text("employee_no", "Employee number", { maxLength: 20, autoComplete: "off" }, editing ? undefined : "Leave empty to assign the next number automatically.")}

          {text("designation", "Designation", { maxLength: 80 })}
          {text("department", "Department", { maxLength: 80 })}
          {text("phone", "Phone (optional)", { type: "tel", inputMode: "tel", maxLength: 20, autoComplete: "off" })}

          <form.Field name="manager_id">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label>Reports to</Label>
                <Select value={field.state.value || "none"} items={managers} onValueChange={(v) => field.handleChange(v && v !== "none" ? v : "")}>
                  <SelectTrigger aria-label="Reports to" className="h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{managers.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
                <ManagerHint chosen={options.data?.find((o) => o.id === field.state.value)} />
              </div>
            )}
          </form.Field>

          <form.Field name="is_manager">
            {(field) => (
              <div className="flex items-start justify-between gap-3 rounded-lg border p-3 md:col-span-2">
                <div>
                  <Label htmlFor="is_manager">Manager</Label>
                  <p className="mt-1 text-xs text-muted-foreground">A manager can approve leave and other requests from the people who report to them. It switches on by itself when someone is given a team; turn it off here to keep approvals with HR.</p>
                </div>
                <Switch id="is_manager" checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Manager" />
              </div>
            )}
          </form.Field>

          {editing && (
            <form.Field name="status">
              {(field) => (
                <div className="flex flex-col gap-1.5">
                  <Label>Status</Label>
                  <Select value={field.state.value} items={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive (left the company)" }]} onValueChange={(v) => field.handleChange(v === "inactive" ? "inactive" : "active")}>
                    <SelectTrigger aria-label="Status" className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive (left the company)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>
          )}
        </div>

        <form.Subscribe selector={(s) => [s.isDirty, s.canSubmit] as const}>
          {([dirty]) => (
            <div className="flex gap-2 pt-2">
              <Button type="submit" className="h-11 flex-1 sm:flex-none sm:px-8" disabled={busy || (editing && !dirty)}>
                {busy ? "Saving…" : editing ? "Save changes" : "Add employee"}
              </Button>
              <Link href="/people/employees" className={buttonVariants({ variant: "ghost", className: "h-11" })}>Cancel</Link>
            </div>
          )}
        </form.Subscribe>
      </form>
    </div>
  );
}

import { describe, expect, it } from "vitest";

import { EMPTY_EMPLOYEE, employeeFormSchema, listQuery, parseListParams, toCreatePayload, toPatchPayload } from "./schema";

const good = { ...EMPTY_EMPLOYEE, name: "  Asha Rao ", work_email: "Asha@Acme.com", joining_date: "2024-04-01" };

describe("employee form", () => {
  it("accepts a minimal employee and tidies it", () => {
    const v = employeeFormSchema.parse(good);
    expect(v.name).toBe("Asha Rao");
    expect(v.work_email).toBe("asha@acme.com");
  });
  it.each([
    [{ name: "" }, "Name is required"],
    [{ name: "x".repeat(101) }, "100"],
    [{ work_email: "nope" }, "valid email"],
    [{ joining_date: "" }, "Choose the joining date"],
    [{ joining_date: "2024-4-1" }, "YYYY-MM-DD"],
    [{ joining_date: "2024-02-30" }, "real date"],
    [{ phone: "abc" }, "digits"],
    [{ phone: "12" }, "digits"],
    [{ employee_no: "has space" }, "letters"],
    [{ designation: "x".repeat(81) }, "80"],
  ])("rejects %j", (bad, message) => {
    const r = employeeFormSchema.safeParse({ ...good, ...bad });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toContain(message);
  });
  it("turns blanks into nulls for the API and leaves the number alone on edit when blank", () => {
    expect(toCreatePayload(employeeFormSchema.parse(good))).toMatchObject({ phone: null, employee_no: null, manager_id: null, designation: null });
    const patch = toPatchPayload({ ...employeeFormSchema.parse(good), status: "inactive" });
    expect(patch.status).toBe("inactive");
    expect(patch.employee_no).toBeUndefined();
    expect("is_manager" in patch).toBe(false); // untouched: not sent
  });
});

describe("manager setting", () => {
  const v = employeeFormSchema.parse(good);
  it("is sent on create only when ticked", () => {
    expect("is_manager" in toCreatePayload(v)).toBe(false);
    expect(toCreatePayload({ ...v, is_manager: true })).toMatchObject({ is_manager: true });
  });
  it("is sent on edit only when HR changed it", () => {
    expect("is_manager" in toPatchPayload(v, false)).toBe(false);
    expect("is_manager" in toPatchPayload({ ...v, is_manager: true }, true)).toBe(false);
    expect(toPatchPayload({ ...v, is_manager: true }, false)).toMatchObject({ is_manager: true });
    expect(toPatchPayload({ ...v, is_manager: false }, true)).toMatchObject({ is_manager: false });
  });
});

describe("list parameters from the URL", () => {
  it("defaults, and ignores garbage instead of failing", () => {
    expect(parseListParams({})).toEqual({ q: "", status: "", sort: "name", order: "asc", page: 1 });
    expect(parseListParams({ sort: "salary", order: "up", page: "-3", status: "x", q: "  zed " })).toEqual({ q: "zed", status: "", sort: "name", order: "asc", page: 1 });
    expect(parseListParams({ page: ["4", "5"], status: ["active"] })).toMatchObject({ page: 4, status: "active" });
    expect(parseListParams({ page: "99999999" }).page).toBe(1);
  });
  it("builds the API query", () => {
    expect(listQuery(parseListParams({ q: "a", page: "2", sort: "joining_date", order: "desc" }))).toEqual({ q: "a", status: "", sort: "joining_date", order: "desc", page: 2, page_size: 25 });
  });
});

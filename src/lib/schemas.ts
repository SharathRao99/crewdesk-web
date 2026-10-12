// Small zod building blocks shared by every feature, so "an email", "a date" or "a name" is
// validated the same way everywhere. Forms, server actions and URL state all use these; the API
// re-checks everything and stays the authority.
import { z } from "zod";

/** Trimmed text with a length ceiling. Empty is allowed; add `.min(1)` where a value is required. */
export const text = (max: number) => z.string().trim().max(max);

export const requiredText = (max: number, label = "This field") =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be ${max} characters or fewer`);

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));

/** A calendar date as YYYY-MM-DD (what <input type="date"> and the API use), and a real date. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Not a real date");

/** A database id as the API prints it (24 hex characters). */
export const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Invalid id");

/** A token in a link: long, URL-safe, nothing else. */
export const linkToken = z.string().regex(/^[A-Za-z0-9_-]{20,200}$/, "Invalid link");

export const newPassword = z.string().min(10, "Use at least 10 characters").max(256, "That password is too long");

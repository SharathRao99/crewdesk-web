import { z } from "zod";

/** How long answers are kept before they are removed automatically. Matches the server's retention job. */
export const RETENTION_DAYS = 180;

// Amounts are lakh per annum. The field is text so people can type "12.5"; it is converted on submit.
const ctc = z
  .string()
  .trim()
  .min(1, "Enter an amount, for example 12 or 12.5")
  .refine((v) => /^\d{1,3}(\.\d{1,2})?$/.test(v), "Use digits only, like 12 or 12.5")
  .refine((v) => Number(v) <= 500, "That looks too high. Amounts are in lakh per year, so please check it");

export const NOTICE_OPTIONS = [
  { value: "0", label: "Immediately available" },
  { value: "15", label: "15 days" },
  { value: "30", label: "30 days" },
  { value: "45", label: "45 days" },
  { value: "60", label: "60 days" },
  { value: "90", label: "90 days" },
  { value: "120", label: "More than 90 days" },
];

export const answersSchema = z.object({
  current_ctc: ctc,
  expected_ctc: ctc,
  notice: z.string().min(1, "Choose your notice period"),
  comment: z.string().max(500, "Please keep this under 500 characters"),
  consent: z.boolean().refine((v) => v, "Please tick the box to agree"),
  website: z.string(), // the hidden trap field for bots; people leave it empty
});

export type AnswersValues = z.infer<typeof answersSchema>;

import { z } from "zod";

// The same limits the API enforces; the API remains the authority (it also checks placeholders).
export const templateSchema = z.object({
  name: z.string().trim().min(1, "Give the template a name").max(80, "Keep the name under 80 characters"),
  subject: z.string().trim().min(1, "The subject cannot be empty").max(200, "Keep the subject under 200 characters"),
  body: z.string().trim().min(1, "The message cannot be empty").max(10_000, "The message is too long"),
  role: z.string(), // "" means every role
});

export type TemplateValues = z.infer<typeof templateSchema>;

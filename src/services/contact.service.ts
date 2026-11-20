/**
 * "Suggest a tool" submissions, delivered by Web3Forms.
 *
 * The access key is a public, domain-scoped key (Web3Forms is designed to be
 * called from the browser), but it still lives in env config rather than in
 * component code: see `NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY` in `.env.example`.
 */
import { z } from "zod";
import { env } from "@/config/env";
import { httpClient } from "@/lib/api/http-client";
import { AppError, fail, ok, type Result } from "@/lib/errors";

const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(120, "Keep the name under 120 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  message: z
    .string()
    .trim()
    .min(10, "Add a little more detail (at least 10 characters).")
    .max(5000, "Keep the message under 5,000 characters."),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type ContactFieldErrors = Partial<Record<keyof ContactInput, string>>;

export function validateContact(input: unknown): Result<ContactInput> & { fieldErrors?: ContactFieldErrors } {
  const parsed = contactSchema.safeParse(input);
  if (parsed.success) return ok(parsed.data);

  const fieldErrors: ContactFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof ContactInput;
    fieldErrors[key] ??= issue.message;
  }
  return { ...fail(new AppError("validation")), fieldErrors };
}

interface Web3FormsResponse {
  success: boolean;
  message?: string;
}

export async function submitContact(input: ContactInput): Promise<Result<void>> {
  if (!env.web3formsAccessKey) {
    return fail(new AppError("not_configured", "NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY is not set"));
  }

  const result = await httpClient.post<Web3FormsResponse>(WEB3FORMS_ENDPOINT, {
    access_key: env.web3formsAccessKey,
    subject: "New tool suggestion",
    ...input,
  });

  if (!result.ok) return result;
  if (!result.data?.success) {
    return fail(new AppError("http", result.data?.message ?? "Web3Forms rejected the submission"));
  }
  return ok(undefined);
}

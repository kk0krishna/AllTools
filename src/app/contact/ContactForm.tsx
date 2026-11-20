"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { submitContact, validateContact, type ContactFieldErrors } from "@/services/contact.service";
import { cn } from "@/lib/utils";

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "error"; message: string };

const fieldClass =
  "w-full rounded-[var(--radius)] border border-input bg-card px-4 py-3 text-base text-foreground transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground focus:border-foreground focus:outline-none focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--signal)_16%,transparent)] aria-[invalid=true]:border-destructive";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm text-destructive">
      {message}
    </p>
  );
}

export function ContactForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [errors, setErrors] = useState<ContactFieldErrors>({});

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));

    const validated = validateContact(values);
    if (!validated.ok) {
      const fieldErrors = validated.fieldErrors ?? {};
      setErrors(fieldErrors);
      setStatus({ kind: "idle" });
      // Focus the first invalid field in form order (state hasn't re-rendered yet).
      const firstInvalid = (["name", "email", "message"] as const).find((field) => fieldErrors[field]);
      if (firstInvalid) (form.elements.namedItem(firstInvalid) as HTMLElement | null)?.focus();
      return;
    }

    setErrors({});
    setStatus({ kind: "sending" });
    const result = await submitContact(validated.data);
    if (!result.ok) {
      setStatus({ kind: "error", message: result.error.userMessage });
      return;
    }
    form.reset();
    router.push("/thank-you");
  };

  const sending = status.kind === "sending";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6" aria-describedby="form-status">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm font-medium">
            Your name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="name-error" message={errors.name} />
        </div>
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className={fieldClass}
          />
          <FieldError id="email-error" message={errors.email} />
        </div>
      </div>

      <div>
        <label htmlFor="message" className="mb-2 block text-sm font-medium">
          The tool you need, or what went wrong
        </label>
        <textarea
          id="message"
          name="message"
          rows={6}
          required
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "message-error" : "message-hint"}
          className={cn(fieldClass, "resize-y")}
        />
        {errors.message ? (
          <FieldError id="message-error" message={errors.message} />
        ) : (
          <p id="message-hint" className="mt-2 text-sm text-muted-foreground">
            Name the score or calculation and the guideline it should follow, if you know it. Please leave out patient
            details.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={sending} className="btn-flood disabled:pointer-events-none disabled:opacity-60" data-variant="solid">
          {sending ? "Sending…" : "Send suggestion"}
          {!sending && <ArrowRight aria-hidden className="arrow size-4" />}
        </button>
        <p id="form-status" role="status" aria-live="polite" className={cn("text-sm", status.kind === "error" && "text-destructive")}>
          {status.kind === "error" ? status.message : ""}
        </p>
      </div>
    </form>
  );
}

import { useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { messageOf } from '../services/api/http';

/** Valida um formulário com o mesmo schema da API e controla o envio. */
export function useSchemaForm<T extends z.ZodType>(
  schema: T,
  submit: (value: z.output<T>, form: HTMLFormElement) => Promise<void>,
) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setFormError(null);

    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
      setFieldErrors(errors);
      const [first] = Object.keys(errors);
      if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    setFieldErrors({});
    setPending(true);
    try {
      await submit(result.data, form);
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      setPending(false);
    }
  }

  return { fieldErrors, formError, pending, onSubmit };
}

import { useId, type InputHTMLAttributes } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  name: string;
  label: string;
  hint?: string;
  error?: string | undefined;
}

export function TextField({ label, hint, error, ...props }: TextFieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className="w-full rounded-lg border border-line bg-void px-3 py-2.5 select-text placeholder:text-muted aria-invalid:border-bad"
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={error ? 'mt-1.5 text-bad' : 'mt-1.5 text-muted'}>
          {note}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2.5 text-bad">
      {message}
    </p>
  ) : null;
}

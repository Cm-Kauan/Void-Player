import clsx from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'border-azure bg-azure text-void hover:bg-azure/85',
  secondary: 'border-line bg-raised text-ink hover:bg-line',
  danger: 'border-bad/50 bg-transparent text-bad hover:bg-bad/10',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  small?: boolean;
}

export function Button({
  variant = 'secondary',
  small = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border font-medium whitespace-nowrap transition-colors',
        'disabled:cursor-not-allowed disabled:border-line disabled:bg-raised disabled:text-muted',
        small ? 'px-3 py-1.5' : 'px-4 py-2.5',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

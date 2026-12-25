interface VortexMarkProps {
  size: number;
  strokeWidth?: number;
  className?: string;
}

/** Marca do Vortex: três arcos concêntricos que abrem em espiral. */
export function VortexMark({ size, strokeWidth = 7, className }: VortexMarkProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      className={className}
    >
      <path d="M50 8a42 42 0 1 1-36.4 21" stroke="var(--color-azure)" />
      <path d="M76 50a26 26 0 1 1-13-22.5" stroke="#7b7cff" />
      <path d="M41.3 55a10 10 0 1 1 8.7 5" stroke="var(--color-violet)" />
    </svg>
  );
}

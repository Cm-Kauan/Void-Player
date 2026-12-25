import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex items-start gap-3 text-muted">
      <Icon aria-hidden size={18} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium text-ink">{title}</p>
        <p className="mt-1 max-w-[46ch] leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

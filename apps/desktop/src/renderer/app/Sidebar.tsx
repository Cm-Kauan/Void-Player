import clsx from 'clsx';
import { House, Settings, Users, type LucideIcon } from 'lucide-react';
import { ConnectionStatus } from '../features/connection/ConnectionStatus';
import type { Connection } from '../features/connection/useConnection';

export type View = 'home' | 'friends' | 'settings';

const items: { view: View; label: string; icon: LucideIcon }[] = [
  { view: 'home', label: 'Início', icon: House },
  { view: 'friends', label: 'Amigos', icon: Users },
  { view: 'settings', label: 'Configurações', icon: Settings },
];

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  connection: Connection;
}

export function Sidebar({ view, onNavigate, connection }: SidebarProps) {
  return (
    <aside className="flex w-56 shrink-0 flex-col justify-between p-3 pt-1">
      <nav aria-label="Principal" className="flex flex-col gap-1">
        {items.map(({ view: target, label, icon: Icon }) => (
          <button
            key={target}
            type="button"
            aria-current={view === target ? 'page' : undefined}
            onClick={() => onNavigate(target)}
            className={clsx(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-left font-medium transition-colors',
              view === target ? 'bg-raised text-ink' : 'text-muted hover:bg-panel hover:text-ink',
            )}
          >
            <Icon aria-hidden size={18} className={clsx(view === target && 'text-azure')} />
            {label}
          </button>
        ))}
      </nav>
      <ConnectionStatus connection={connection} />
    </aside>
  );
}

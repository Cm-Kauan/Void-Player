import type { Me, Room } from '@vortex/contracts';
import clsx from 'clsx';
import { House, MessagesSquare, Settings, Users, type LucideIcon } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ConnectionStatus } from '../features/connection/ConnectionStatus';
import type { Connection } from '../features/connection/useConnection';
import { MediaControls } from '../features/media/MediaControls';
import type { ActiveMedia } from '../services/media/useRoomMedia';

export type View = 'home' | 'friends' | 'room' | 'settings';

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  connection: Connection;
  user: Me;
  room: Room | null;
  friendRequests: number;
  activeMedia: ActiveMedia | null;
  onShare: () => void;
}

interface NavItem {
  view: View;
  label: string;
  icon: LucideIcon;
  count?: number;
}

export function Sidebar(props: SidebarProps) {
  const { view, onNavigate, connection, user, room, friendRequests } = props;
  const items: NavItem[] = [
    { view: 'home', label: 'Início', icon: House },
    { view: 'friends', label: 'Amigos', icon: Users, count: friendRequests },
    ...(room ? [{ view: 'room' as const, label: room.name, icon: MessagesSquare }] : []),
    { view: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <aside className="flex w-56 shrink-0 flex-col justify-between p-3 pt-1">
      <nav aria-label="Principal" className="flex flex-col gap-1">
        {items.map(({ view: target, label, icon: Icon, count = 0 }) => (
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
            <Icon
              aria-hidden
              size={18}
              className={clsx('shrink-0', view === target && 'text-azure')}
            />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {count > 0 && (
              <span className="rounded-full bg-azure px-1.5 text-xs font-semibold text-void">
                {count}
                <span className="sr-only"> pedidos recebidos</span>
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="flex flex-col gap-3">
        {props.activeMedia && <MediaControls active={props.activeMedia} onShare={props.onShare} />}
        <div className="flex items-center gap-3 px-2">
          <Avatar user={user} />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-medium">{user.displayName}</p>
            <p className="mt-0.5 truncate text-xs text-muted">@{user.username}</p>
          </div>
        </div>
        <ConnectionStatus connection={connection} />
      </div>
    </aside>
  );
}

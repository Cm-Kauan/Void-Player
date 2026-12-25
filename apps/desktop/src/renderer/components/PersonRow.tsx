import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Avatar } from './Avatar';

interface PersonRowProps {
  user: { id: string; username: string; displayName: string };
  online?: boolean;
  detail?: string;
  badge?: ReactNode;
  speaking?: boolean;
  children?: ReactNode;
}

export function PersonRow({
  user,
  online,
  detail,
  badge,
  speaking = false,
  children,
}: PersonRowProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className={clsx('rounded-full', speaking && 'ring-2 ring-ok')}>
        <Avatar user={user} {...(online !== undefined && { online })} />
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="flex items-center gap-1.5 font-medium">
          <span className="truncate">{user.displayName}</span>
          {badge}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted">{detail ?? `@${user.username}`}</p>
      </div>
      {children}
    </li>
  );
}

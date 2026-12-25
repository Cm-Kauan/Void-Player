import clsx from 'clsx';

const tones = [
  'bg-azure/20 text-azure',
  'bg-violet/20 text-violet',
  'bg-ok/20 text-ok',
  'bg-warn/20 text-warn',
];

interface AvatarProps {
  user: { id: string; displayName: string };
  /** Mostra o ponto de presença. Omitido quando a presença não é conhecida. */
  online?: boolean;
}

export function Avatar({ user, online }: AvatarProps) {
  const tone = tones[parseInt(user.id.slice(-2), 16) % tones.length];
  const [initial = '?'] = user.displayName;
  return (
    <span aria-hidden className="relative shrink-0">
      <span className={clsx('grid size-9 place-content-center rounded-full font-semibold', tone)}>
        {initial.toUpperCase()}
      </span>
      {online !== undefined && (
        <span
          className={clsx(
            'absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-panel',
            online ? 'bg-ok' : 'bg-muted',
          )}
        />
      )}
    </span>
  );
}

import type { RecentRoom } from '@vortex/contracts';
import { useMutation } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure, Loading } from '../../components/LoadState';
import { useNotify } from '../../components/Notices';
import { messageOf } from '../../services/api/http';
import { useEnterRoom, useRecentRooms } from '../room/useRoom';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function RecentRow({ room, onEntered }: { room: RecentRoom; onEntered: () => void }) {
  const enter = useEnterRoom();
  const notify = useNotify();
  const join = useMutation({
    mutationFn: (code: string) => enter({ code }),
    onSuccess: onEntered,
    onError: (error) => notify(messageOf(error)),
  });
  const { code } = room;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate font-medium">{room.name}</p>
        <p className="mt-0.5 truncate text-xs text-muted">
          Sala de {room.ownerName}, {dateFormat.format(new Date(room.lastJoinedAt))}
        </p>
      </div>
      {code ? (
        <Button small disabled={join.isPending} onClick={() => join.mutate(code)}>
          Voltar
        </Button>
      ) : (
        <span className="text-xs text-muted">Encerrada</span>
      )}
    </li>
  );
}

export function RecentRooms({ onEntered }: { onEntered: () => void }) {
  const { data, error, refetch } = useRecentRooms();
  if (!data) return error ? <LoadFailure error={error} onRetry={refetch} /> : <Loading />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="Nenhuma sala por aqui"
        description="As salas em que você entrar vão aparecer nesta lista."
      />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {data.map((room) => (
        <RecentRow key={room.id} room={room} onEntered={onEntered} />
      ))}
    </ul>
  );
}

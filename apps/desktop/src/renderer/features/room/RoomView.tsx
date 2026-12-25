import type { Room } from '@vortex/contracts';
import clsx from 'clsx';
import { MonitorPlay, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { useNotify } from '../../components/Notices';
import { messageOf } from '../../services/api/http';
import type { ActiveMedia } from '../../services/media/useRoomMedia';
import { Stage } from '../media/Stage';
import { ChatPanel } from './ChatPanel';
import { CopyCodeButton } from './CopyCodeButton';
import { InviteDialog } from './InviteDialog';
import { ParticipantRow } from './ParticipantRow';
import { useExitRoom } from './useRoom';

interface RoomViewProps {
  room: Room;
  myId: string;
  connected: boolean;
  activeMedia: ActiveMedia | null;
}

export function RoomView({ room, myId, connected, activeMedia }: RoomViewProps) {
  const [dialog, setDialog] = useState<'invite' | 'close' | null>(null);
  const notify = useNotify();
  const exit = useExitRoom(room);
  /** Nulo assiste à primeira transmissão disponível. */
  const [chosen, setChosen] = useState<string | null>(null);
  const others = activeMedia?.state.streams ?? [];
  const watched =
    others.find(({ userId }) => userId === chosen) ?? (chosen === 'none' ? undefined : others[0]);
  const nameOf = (userId: string) =>
    room.participants.find(({ id }) => id === userId)?.displayName ?? 'alguém';
  const isOwner = room.ownerId === myId;
  const leaveWith = (action: 'leave' | 'close') =>
    exit.mutate(action, { onError: (error) => notify(messageOf(error)) });

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-4">
        <h1 className="mr-auto min-w-0 truncate text-xl font-semibold tracking-tight">
          {room.name}
        </h1>
        <CopyCodeButton code={room.code} />
        <Button small onClick={() => setDialog('invite')}>
          <UserPlus aria-hidden size={16} />
          Convidar
        </Button>
        <Button small onClick={() => leaveWith('leave')} disabled={exit.isPending}>
          Sair
        </Button>
        {isOwner && (
          <Button small variant="danger" onClick={() => setDialog('close')}>
            Encerrar sala
          </Button>
        )}
      </header>
      {!connected && (
        <p role="status" className="bg-warn/15 px-6 py-2 text-warn">
          Conexão perdida. Tentando voltar para a sala.
        </p>
      )}
      {others.length > 0 && (
        <ul
          aria-label="Transmissões"
          className="flex flex-wrap gap-2 border-b border-line px-6 py-2"
        >
          {others.map(({ userId }) => (
            <li key={userId}>
              <Button
                small
                aria-pressed={watched?.userId === userId}
                onClick={() => setChosen(watched?.userId === userId ? 'none' : userId)}
              >
                <MonitorPlay
                  aria-hidden
                  size={16}
                  className={watched?.userId === userId ? 'text-azure' : 'text-muted'}
                />
                Tela de {nameOf(userId)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* O chat fica sempre no mesmo lugar da árvore, para não perder o que está sendo digitado. */}
      <div
        className={clsx(
          'grid min-h-0 flex-1',
          watched
            ? 'grid-cols-[minmax(0,1fr)_18rem] grid-rows-[auto_minmax(0,1fr)]'
            : 'grid-cols-[minmax(0,1fr)_15rem] grid-rows-[minmax(0,1fr)]',
        )}
      >
        {watched && activeMedia && (
          <div className="row-span-2 min-h-0 border-r border-line">
            <Stage
              key={watched.userId}
              media={activeMedia.media}
              stream={watched}
              name={nameOf(watched.userId)}
              onClose={() => setChosen('none')}
            />
          </div>
        )}
        <aside
          aria-label="Participantes"
          className={clsx(
            'overflow-y-auto p-4',
            watched ? 'max-h-48 border-b border-line' : 'col-start-2 border-l border-line',
          )}
        >
          <h2 className="mb-2 font-semibold">Na sala ({room.participants.length})</h2>
          <ul>
            {room.participants.map((person) => (
              <ParticipantRow
                key={person.id}
                person={person}
                isOwner={person.id === room.ownerId}
                isMe={person.id === myId}
                activeMedia={activeMedia}
              />
            ))}
          </ul>
        </aside>
        <div className={clsx('flex min-h-0', !watched && 'col-start-1 row-start-1')}>
          <ChatPanel key={room.id} roomId={room.id} />
        </div>
      </div>

      {dialog === 'invite' && <InviteDialog room={room} onClose={() => setDialog(null)} />}
      {dialog === 'close' && (
        <Dialog title="Encerrar a sala para todos?" onClose={() => setDialog(null)}>
          <p className="text-muted">
            Todos saem, o código deixa de funcionar e a conversa é apagada. Para só você sair, use
            "Sair": a administração passa para outra pessoa.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <Button onClick={() => setDialog(null)}>Voltar</Button>
            <Button variant="danger" onClick={() => leaveWith('close')} disabled={exit.isPending}>
              Encerrar para todos
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

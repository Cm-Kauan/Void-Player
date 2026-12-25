import type { Room } from '@vortex/contracts';
import { Crown, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { useNotify } from '../../components/Notices';
import { PersonRow } from '../../components/PersonRow';
import { messageOf } from '../../services/api/http';
import { ChatPanel } from './ChatPanel';
import { CopyCodeButton } from './CopyCodeButton';
import { InviteDialog } from './InviteDialog';
import { useExitRoom } from './useRoom';

interface RoomViewProps {
  room: Room;
  myId: string;
  connected: boolean;
}

export function RoomView({ room, myId, connected }: RoomViewProps) {
  const [dialog, setDialog] = useState<'invite' | 'close' | null>(null);
  const notify = useNotify();
  const exit = useExitRoom(room);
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
      <div className="flex min-h-0 flex-1">
        <ChatPanel key={room.id} roomId={room.id} />
        <aside
          aria-label="Participantes"
          className="flex w-60 shrink-0 flex-col justify-between overflow-y-auto border-l border-line p-4"
        >
          <div>
            <h2 className="mb-2 font-semibold">Na sala ({room.participants.length})</h2>
            <ul>
              {room.participants.map((person) => (
                <PersonRow
                  key={person.id}
                  user={person}
                  online={person.connected}
                  {...(!person.connected && { detail: 'Reconectando' })}
                  badge={
                    person.id === room.ownerId && (
                      <Crown
                        role="img"
                        aria-label="Administrador"
                        size={14}
                        className="text-warn"
                      />
                    )
                  }
                />
              ))}
            </ul>
          </div>
          <p className="mt-6 text-xs leading-relaxed text-muted">
            Transmissão de tela e voz ainda não estão disponíveis nesta versão.
          </p>
        </aside>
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

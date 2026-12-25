import type { Room } from '@vortex/contracts';
import { ArrowRight, LogIn, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure, Loading } from '../../components/LoadState';
import { PersonRow } from '../../components/PersonRow';
import { VortexMark } from '../../components/VortexMark';
import { useFriends } from '../friends/useFriends';
import { RecentRooms } from './RecentRooms';
import { CreateRoomDialog, JoinRoomDialog } from './RoomDialogs';

function OnlineFriends() {
  const { data, error, refetch } = useFriends();
  if (!data) return error ? <LoadFailure error={error} onRetry={refetch} /> : <Loading />;
  const online = data.friends.filter((friend) => friend.online);
  if (online.length === 0) {
    const hasFriends = data.friends.length > 0;
    return (
      <EmptyState
        icon={Users}
        title={hasFriends ? 'Ninguém online agora' : 'Nenhum amigo ainda'}
        description={
          hasFriends
            ? 'Quando um amigo abrir o Vortex, ele aparece aqui.'
            : 'Adicione alguém em Amigos para ver quem está online.'
        }
      />
    );
  }
  return (
    <ul>
      {online.map((friend) => (
        <PersonRow key={friend.id} user={friend} online />
      ))}
    </ul>
  );
}

interface HomeViewProps {
  room: Room | null;
  onOpenRoom: () => void;
}

export function HomeView({ room, onOpenRoom }: HomeViewProps) {
  const [dialog, setDialog] = useState<'create' | 'join' | null>(null);
  const close = () => setDialog(null);

  return (
    <div className="flex min-h-full flex-col">
      <section className="relative flex min-h-80 flex-1 items-end overflow-hidden border-b border-line p-8">
        <VortexMark
          size={560}
          strokeWidth={1.2}
          className="animate-orbit pointer-events-none absolute -top-12 -right-28 size-80 opacity-60 lg:-top-28 lg:-right-24 lg:size-140"
        />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {room ? `Você está em ${room.name}` : 'Abra uma sala e chame os amigos'}
          </h1>
          <p className="mt-3 leading-relaxed text-muted">
            {room
              ? 'Para entrar em outra sala, saia desta primeiro.'
              : 'Só entra quem tem o código ou um convite.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {room ? (
              <Button variant="primary" onClick={onOpenRoom}>
                Voltar para a sala
                <ArrowRight aria-hidden size={18} />
              </Button>
            ) : (
              <>
                <Button variant="primary" onClick={() => setDialog('create')}>
                  <Plus aria-hidden size={18} />
                  Criar sala
                </Button>
                <Button onClick={() => setDialog('join')}>
                  <LogIn aria-hidden size={18} />
                  Entrar com código
                </Button>
              </>
            )}
          </div>
        </div>
      </section>
      <div className="grid gap-8 p-8 lg:grid-cols-2">
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className="mb-3 text-base font-semibold">
            Salas recentes
          </h2>
          <RecentRooms onEntered={onOpenRoom} />
        </section>
        <section aria-labelledby="friends-title">
          <h2 id="friends-title" className="mb-3 text-base font-semibold">
            Amigos online
          </h2>
          <OnlineFriends />
        </section>
      </div>
      {dialog === 'create' && <CreateRoomDialog onClose={close} onEntered={onOpenRoom} />}
      {dialog === 'join' && <JoinRoomDialog onClose={close} onEntered={onOpenRoom} />}
    </div>
  );
}

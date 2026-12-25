import type { Room } from '@vortex/contracts';
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { LoadFailure, Loading } from '../../components/LoadState';
import { PersonRow } from '../../components/PersonRow';
import { messageOf } from '../../services/api/http';
import { useSession } from '../../services/session/SessionContext';
import { useFriends } from '../friends/useFriends';
import { CopyCodeButton } from './CopyCodeButton';

export function InviteDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const session = useSession();
  const { data, error, refetch } = useFriends();
  const [invited, setInvited] = useState<string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const present = new Set(room.participants.map(({ id }) => id));
  const candidates = data?.friends.filter(({ id }) => !present.has(id));

  async function invite(userId: string): Promise<void> {
    setFailure(null);
    try {
      const body = { userId };
      await session.request(`/rooms/${room.id}/invites`, z.undefined(), { method: 'POST', body });
      setInvited((current) => [...current, userId]);
    } catch (reason) {
      setFailure(messageOf(reason));
    }
  }

  return (
    <Dialog title="Convidar para a sala" onClose={onClose}>
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted">Quem tem o código entra direto.</p>
        <CopyCodeButton code={room.code} />
      </div>
      <h3 className="mt-6 mb-1 font-semibold">Amigos</h3>
      {!candidates && (error ? <LoadFailure error={error} onRetry={refetch} /> : <Loading />)}
      {candidates?.length === 0 && (
        <p className="text-muted">Nenhum amigo fora da sala para convidar.</p>
      )}
      <ul className="max-h-64 divide-y divide-line overflow-y-auto">
        {candidates?.map((friend) => (
          <PersonRow key={friend.id} user={friend} online={friend.online}>
            {invited.includes(friend.id) ? (
              <span className="px-3 text-ok">Convidado</span>
            ) : (
              <Button small onClick={() => invite(friend.id)}>
                Convidar
              </Button>
            )}
          </PersonRow>
        ))}
      </ul>
      {failure && (
        <p role="alert" className="mt-3 text-bad">
          {failure}
        </p>
      )}
    </Dialog>
  );
}

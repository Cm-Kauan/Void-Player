import type { Invite } from '@vortex/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Button } from '../../components/Button';
import { useNotify } from '../../components/Notices';
import { messageOf } from '../../services/api/http';
import { queryKeys } from '../../services/api/keys';
import { useSession } from '../../services/session/SessionContext';
import { useEnterRoom, useInvites } from './useRoom';

function InviteRow({ invite, onEntered }: { invite: Invite; onEntered: () => void }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const notify = useNotify();
  const enter = useEnterRoom();
  const onError = (error: unknown) => notify(messageOf(error));
  const accept = useMutation({
    mutationFn: () => enter({ code: invite.code }),
    onSuccess: onEntered,
    onError,
  });
  const decline = useMutation({
    mutationFn: () =>
      session.request(`/invites/${invite.roomId}`, z.undefined(), { method: 'DELETE' }),
    onError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.invites }),
  });
  const pending = accept.isPending || decline.isPending;

  return (
    <li className="flex items-center gap-3 border-b border-line bg-azure/10 px-6 py-3">
      <p className="min-w-0 flex-1 truncate">
        <strong className="font-semibold">{invite.inviter.displayName}</strong> convidou você para{' '}
        <strong className="font-semibold">{invite.roomName}</strong>
      </p>
      <Button small variant="primary" disabled={pending} onClick={() => accept.mutate()}>
        Entrar
      </Button>
      <Button small disabled={pending} onClick={() => decline.mutate()}>
        Recusar
      </Button>
    </li>
  );
}

export function InviteBanner({ onEntered }: { onEntered: () => void }) {
  const { data } = useInvites();
  return (
    <ul aria-label="Convites" aria-live="polite" className="shrink-0">
      {data?.map((invite) => (
        <InviteRow key={invite.roomId} invite={invite} onEntered={onEntered} />
      ))}
    </ul>
  );
}

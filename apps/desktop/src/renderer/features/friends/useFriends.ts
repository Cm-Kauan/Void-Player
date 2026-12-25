import { friendsSchema } from '@vortex/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useNotify } from '../../components/Notices';
import { messageOf } from '../../services/api/http';
import { queryKeys } from '../../services/api/keys';
import { useSession } from '../../services/session/SessionContext';

export function useFriends() {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.friends,
    queryFn: () => session.request('/friends', friendsSchema),
  });
}

/** Aceita um pedido, ou remove uma amizade ou pedido. */
export function useFriendAction(action: 'accept' | 'remove') {
  const session = useSession();
  const queryClient = useQueryClient();
  const notify = useNotify();
  return useMutation({
    mutationFn: (userId: string) =>
      action === 'accept'
        ? session.request(`/friends/${userId}/accept`, z.undefined(), { method: 'POST' })
        : session.request(`/friends/${userId}`, z.undefined(), { method: 'DELETE' }),
    onError: (error) => notify(messageOf(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.friends }),
  });
}

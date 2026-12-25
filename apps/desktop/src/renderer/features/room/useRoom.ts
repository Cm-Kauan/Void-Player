import {
  chatMessageSchema,
  chatMessagesSchema,
  currentRoomSchema,
  invitesSchema,
  recentRoomsSchema,
  roomSchema,
  type ChatMessage,
  type Room,
} from '@vortex/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { z } from 'zod';
import { queryKeys } from '../../services/api/keys';
import { mergeMessages } from '../../services/realtime/messages';
import { useSession } from '../../services/session/SessionContext';

export function useCurrentRoom() {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.room,
    queryFn: async () => (await session.request('/rooms/current', currentRoomSchema)).room,
  });
}

export function useRecentRooms() {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.recentRooms,
    queryFn: async () => (await session.request('/rooms/recent', recentRoomsSchema)).rooms,
  });
}

export function useInvites() {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.invites,
    queryFn: async () => (await session.request('/invites', invitesSchema)).invites,
  });
}

/** Cria uma sala ou entra em uma pelo código. */
export function useEnterRoom() {
  const session = useSession();
  const queryClient = useQueryClient();
  return useCallback(
    async (input: { name: string } | { code: string }): Promise<void> => {
      const path = 'name' in input ? '/rooms' : '/rooms/join';
      const room = await session.request(path, roomSchema, { method: 'POST', body: input });
      queryClient.setQueryData<Room | null>(queryKeys.room, room);
      await queryClient.invalidateQueries({ queryKey: queryKeys.invites });
    },
    [session, queryClient],
  );
}

export function useExitRoom(room: Room) {
  const session = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: 'leave' | 'close') =>
      session.request(`/rooms/${room.id}/${action}`, z.undefined(), { method: 'POST' }),
    onSuccess: () => {
      queryClient.setQueryData<Room | null>(queryKeys.room, null);
      queryClient.removeQueries({ queryKey: queryKeys.messages(room.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.recentRooms });
    },
  });
}

export function useMessages(roomId: string) {
  const session = useSession();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.messages(roomId);
  return useQuery({
    queryKey,
    queryFn: async () => {
      const { messages } = await session.request(`/rooms/${roomId}/messages`, chatMessagesSchema);
      // Mantém o que chegou em tempo real enquanto esta resposta vinha.
      return mergeMessages(queryClient.getQueryData<ChatMessage[]>(queryKey) ?? [], messages);
    },
  });
}

export function useSendMessage(roomId: string) {
  const session = useSession();
  const queryClient = useQueryClient();
  return useCallback(
    async (body: string): Promise<void> => {
      const message = await session.request(`/rooms/${roomId}/messages`, chatMessageSchema, {
        method: 'POST',
        body: { body },
      });
      queryClient.setQueryData<ChatMessage[]>(queryKeys.messages(roomId), (current) =>
        mergeMessages(current ?? [], [message]),
      );
    },
    [session, queryClient, roomId],
  );
}

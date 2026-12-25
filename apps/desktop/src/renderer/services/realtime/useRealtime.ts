import type { ClientEvents, ServerEvents } from '@vortex/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { toWebSocketOrigin } from '../../../shared/api-url';
import { apiOrigin } from '../api/http';
import { queryKeys } from '../api/keys';
import { useSession } from '../session/SessionContext';
import { receiveMessage, refetchAfterEvent } from './cache';

const RETRY_MS = 2_000;

/** Mantém a conexão em tempo real e atualiza o cache conforme os eventos chegam. */
export function useRealtime(onRoomClosed: ServerEvents['room:closed']): { connected: boolean } {
  const session = useSession();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const handleRoomClosed = useEffectEvent(onRoomClosed);

  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    const refetch = (queryKey?: readonly string[]) => void refetchAfterEvent(queryClient, queryKey);
    const socket: Socket<ServerEvents, ClientEvents> = io(toWebSocketOrigin(apiOrigin), {
      transports: ['websocket'],
      forceNew: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3_000,
      auth: (callback) => {
        session.getAccessToken().then(
          (token) => callback({ token }),
          () => callback({ token: '' }),
        );
      },
    });

    socket.on('connect', () => {
      setConnected(true);
      // Busca o que pode ter mudado enquanto não havia conexão.
      refetch();
    });
    const scheduleRetry = () => {
      clearTimeout(retry);
      retry = setTimeout(() => socket.connect(), RETRY_MS);
    };
    socket.on('disconnect', () => {
      setConnected(false);
      // Se o servidor encerrou a conexão, o Socket.IO não volta sozinho.
      if (!socket.active) scheduleRetry();
    });
    socket.on('connect_error', () => {
      setConnected(false);
      if (!socket.active) scheduleRetry();
    });

    socket.on('friends:changed', () => refetch(queryKeys.friends));
    socket.on('invites:changed', () => refetch(queryKeys.invites));
    socket.on('room:changed', () => {
      refetch(queryKeys.room);
      refetch(queryKeys.recentRooms);
    });
    socket.on('room:closed', (event) => handleRoomClosed(event));
    socket.on('chat:message', (message) => receiveMessage(queryClient, message));

    return () => {
      clearTimeout(retry);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [session, queryClient]);

  return { connected };
}

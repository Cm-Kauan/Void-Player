import type { ChatMessage } from '@vortex/contracts';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { queryKeys } from '../src/renderer/services/api/keys';
import {
  mergeMessages,
  receiveMessage,
  refetchAfterEvent,
} from '../src/renderer/services/realtime/cache';

const message = (id: string, sentAt = '2026-01-01T10:00:00.000Z') =>
  ({ id, sentAt, roomId: 'sala' }) as ChatMessage;

/** Uma tela aberta cujas buscas só terminam quando o teste manda. */
function openScreen<T>(queryKey: readonly string[]) {
  const client = new QueryClient();
  const replies: ((data: T) => void)[] = [];
  const observer = new QueryObserver<T>(client, {
    queryKey,
    queryFn: () => new Promise<T>((resolve) => replies.push(resolve)),
  });
  observer.subscribe(() => undefined);
  return { client, replies, data: () => client.getQueryData<T>(queryKey) };
}

it('junta histórico e tempo real sem repetir e em ordem', () => {
  const a = message('a');
  const b = message('b', '2026-01-01T10:00:01.000Z');
  const c = message('c', '2026-01-01T10:00:01.000Z');
  expect(mergeMessages([b, a], [c, b]).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
});

describe('avisos durante a primeira busca', () => {
  it('não perde a mensagem que chega antes do histórico', async () => {
    const { client, replies, data } = openScreen<ChatMessage[]>(queryKeys.messages('sala'));
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    receiveMessage(client, message('nova'));
    // Esta resposta saiu do servidor antes da mensagem.
    replies[0]?.([]);
    await vi.waitFor(() => expect(replies).toHaveLength(2));
    replies[1]?.([message('nova')]);
    await vi.waitFor(() => expect(data()).toEqual([message('nova')]));
  });

  it('descarta a resposta antiga e busca o estado atual', async () => {
    const { client, replies, data } = openScreen<string>(queryKeys.room);
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    void refetchAfterEvent(client, queryKeys.room);
    replies[0]?.('antigo');
    await vi.waitFor(() => expect(replies).toHaveLength(2));
    replies[1]?.('atual');
    await vi.waitFor(() => expect(data()).toBe('atual'));
  });
});

import type { ChatMessage } from '@vortex/contracts';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { queryKeys } from '../api/keys';

/** Busca de novo o que está na tela depois de um aviso do servidor. */
export async function refetchAfterEvent(client: QueryClient, queryKey?: QueryKey): Promise<void> {
  const filters = queryKey ? { queryKey } : {};
  // Uma primeira busca em andamento seria reaproveitada, com dados anteriores ao aviso.
  await client.cancelQueries(filters);
  await client.invalidateQueries(filters);
}

/** Junta ao chat uma mensagem recebida em tempo real. */
export function receiveMessage(client: QueryClient, message: ChatMessage): void {
  const queryKey = queryKeys.messages(message.roomId);
  const current = client.getQueryData<ChatMessage[]>(queryKey);
  if (current) client.setQueryData(queryKey, mergeMessages(current, [message]));
  else void refetchAfterEvent(client, queryKey);
}

/** Junta listas sem repetir mensagens, em ordem de envio. */
export function mergeMessages(...lists: ChatMessage[][]): ChatMessage[] {
  const byId = new Map(lists.flat().map((message) => [message.id, message]));
  return [...byId.values()].sort(
    (a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id),
  );
}

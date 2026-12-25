import type { ChatMessage } from '@vortex/contracts';

/** Junta listas sem repetir mensagens, em ordem de envio. */
export function mergeMessages(...lists: ChatMessage[][]): ChatMessage[] {
  const byId = new Map(lists.flat().map((message) => [message.id, message]));
  return [...byId.values()].sort(
    (a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id),
  );
}

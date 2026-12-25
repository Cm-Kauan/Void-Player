import type { ChatMessage } from '@vortex/contracts';
import { expect, it } from 'vitest';
import { mergeMessages } from '../src/renderer/services/realtime/messages';

const message = (id: string, sentAt: string) => ({ id, sentAt }) as ChatMessage;

it('junta histórico e tempo real sem repetir e em ordem', () => {
  const a = message('a', '2026-01-01T10:00:00.000Z');
  const b = message('b', '2026-01-01T10:00:01.000Z');
  const c = message('c', '2026-01-01T10:00:01.000Z');
  expect(mergeMessages([b, a], [c, b]).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
});

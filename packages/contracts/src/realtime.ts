import type { ChatMessage } from './chat.js';

/**
 * Eventos do servidor para o app. Toda ação do app passa pela API REST; o WebSocket só avisa.
 * Eventos `*:changed` não levam dados: o app busca o estado atual, então a ordem de chegada
 * nunca deixa a tela desatualizada.
 */
export interface ServerEvents {
  'friends:changed': () => void;
  'invites:changed': () => void;
  'room:changed': () => void;
  'room:closed': (event: { roomId: string; roomName: string }) => void;
  'chat:message': (message: ChatMessage) => void;
}

/** O app não envia eventos. */
export type ClientEvents = Record<never, never>;

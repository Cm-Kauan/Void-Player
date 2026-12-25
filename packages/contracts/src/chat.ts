import { z } from 'zod';
import { publicUserSchema } from './user.js';

export const MAX_MESSAGE_LENGTH = 1000;

export const sendMessageInputSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Escreva uma mensagem.')
    .max(MAX_MESSAGE_LENGTH, `Use no máximo ${MAX_MESSAGE_LENGTH} caracteres.`),
});
export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;

export const chatMessageSchema = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  author: publicUserSchema,
  body: z.string(),
  sentAt: z.iso.datetime(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export const chatMessagesSchema = z.object({ messages: z.array(chatMessageSchema) });

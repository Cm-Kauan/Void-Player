import { z } from 'zod';
import { publicUserSchema } from './user.js';

export const MAX_ROOM_PARTICIPANTS = 10;

/** Sem 0, 1, I, L e O, que se confundem ao ditar ou digitar. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 8;

export const formatRoomCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Aceita o código com hífen, espaços ou minúsculas. */
export const roomCodeSchema = z
  .string()
  .max(32)
  .transform((value) => value.toUpperCase().replace(/[\s-]/g, ''))
  .pipe(
    z
      .string()
      .regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`), 'Código inválido.'),
  );

export const createRoomInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Dê um nome à sala.')
    .max(40, 'Use no máximo 40 caracteres.')
    .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u, 'O nome tem caracteres não permitidos.'),
});
export type CreateRoomInput = z.infer<typeof createRoomInputSchema>;

export const joinRoomInputSchema = z.object({ code: roomCodeSchema });
export type JoinRoomInput = z.infer<typeof joinRoomInputSchema>;

export const participantSchema = publicUserSchema.extend({
  /** Falso durante uma queda de conexão, antes de sair da sala por inatividade. */
  connected: z.boolean(),
});
export type Participant = z.infer<typeof participantSchema>;

export const roomSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  code: z.string(),
  ownerId: z.uuid(),
  participants: z.array(participantSchema),
});
export type Room = z.infer<typeof roomSchema>;

export const currentRoomSchema = z.object({ room: roomSchema.nullable() });

export const recentRoomSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  ownerName: z.string(),
  lastJoinedAt: z.iso.datetime(),
  /** Presente só enquanto a sala está aberta. */
  code: z.string().nullable(),
});
export type RecentRoom = z.infer<typeof recentRoomSchema>;
export const recentRoomsSchema = z.object({ rooms: z.array(recentRoomSchema) });

export const inviteInputSchema = z.object({ userId: z.uuid() });
export type InviteInput = z.infer<typeof inviteInputSchema>;

export const inviteSchema = z.object({
  roomId: z.uuid(),
  roomName: z.string(),
  code: z.string(),
  inviter: publicUserSchema,
});
export type Invite = z.infer<typeof inviteSchema>;
export const invitesSchema = z.object({ invites: z.array(inviteSchema) });

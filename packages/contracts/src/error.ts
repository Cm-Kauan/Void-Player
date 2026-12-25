import { z } from 'zod';

export const errorCodeSchema = z.enum([
  'BAD_REQUEST',
  'NOT_FOUND',
  'RATE_LIMITED',
  'PAYLOAD_TOO_LARGE',
  'INTERNAL_ERROR',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'SESSION_EXPIRED',
  'EMAIL_TAKEN',
  'USERNAME_TAKEN',
  'USER_NOT_FOUND',
  'CANNOT_ADD_SELF',
  'ALREADY_FRIENDS',
  'REQUEST_ALREADY_SENT',
  'NOT_FRIENDS',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'ALREADY_IN_ROOM',
  'NOT_IN_ROOM',
  'NOT_ROOM_OWNER',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** Formato único de erro da API. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    requestId: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

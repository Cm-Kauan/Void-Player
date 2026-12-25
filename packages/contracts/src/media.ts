import { z } from 'zod';

/** Autorização curta para entrar na mídia (voz e transmissão) de uma sala. */
export const mediaTokenSchema = z.object({ token: z.string().min(1) });
export type MediaToken = z.infer<typeof mediaTokenSchema>;

import { z } from 'zod';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'Use de 3 a 20 letras sem acento, números ou "_".');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe um nome.')
  .max(32, 'Use no máximo 32 caracteres.')
  // Controles e marcas de direção permitiriam disfarçar um nome de outro.
  .regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u, 'O nome tem caracteres não permitidos.');

export const publicUserSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

/** Dados da própria conta. O e-mail nunca aparece para outras pessoas. */
export const meSchema = publicUserSchema.extend({ email: z.string() });
export type Me = z.infer<typeof meSchema>;

export const updateMeInputSchema = z.object({ displayName: displayNameSchema });
export type UpdateMeInput = z.infer<typeof updateMeInputSchema>;

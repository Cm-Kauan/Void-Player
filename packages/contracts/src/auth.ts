import { z } from 'zod';
import { displayNameSchema, meSchema, usernameSchema } from './user.js';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Informe um e-mail válido.').max(254, 'E-mail longo demais.'));

export const registerInputSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  displayName: displayNameSchema,
  password: z
    .string()
    .min(10, 'Use pelo menos 10 caracteres.')
    .max(128, 'Use no máximo 128 caracteres.'),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe a senha.').max(128, 'Use no máximo 128 caracteres.'),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const refreshInputSchema = z.object({ refreshToken: z.string().min(1).max(200) });
export type RefreshInput = z.infer<typeof refreshInputSchema>;

export const authResultSchema = z.object({
  user: meSchema,
  accessToken: z.string(),
  accessTokenExpiresIn: z.number().int().positive(),
  refreshToken: z.string(),
});
export type AuthResult = z.infer<typeof authResultSchema>;

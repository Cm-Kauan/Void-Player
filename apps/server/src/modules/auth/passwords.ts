import { hash, verify } from '@node-rs/argon2';

// Argon2id com os parâmetros mínimos recomendados pela OWASP.
const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string): Promise<string> => hash(password, options);

let decoy: Promise<string> | undefined;

/**
 * Sem conta, compara com um hash qualquer: assim a resposta leva o mesmo tempo
 * e não revela se o e-mail está cadastrado.
 */
export async function verifyPassword(stored: string | undefined, password: string) {
  decoy ??= hashPassword('senha-que-ninguem-usa');
  const matches = await verify(stored ?? (await decoy), password);
  return stored !== undefined && matches;
}

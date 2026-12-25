import { describe, expect, it } from 'vitest';
import {
  apiErrorSchema,
  displayNameSchema,
  formatRoomCode,
  readinessSchema,
  registerInputSchema,
  roomCodeSchema,
} from '../src/index.js';

describe('contratos', () => {
  it('rejeita um estado de prontidão desconhecido', () => {
    const body = { status: 'maybe', version: '1', checks: { database: 'up' } };
    expect(readinessSchema.safeParse(body).success).toBe(false);
  });

  it('exige requestId nos erros', () => {
    const body = { error: { code: 'NOT_FOUND', message: 'x' } };
    expect(apiErrorSchema.safeParse(body).success).toBe(false);
  });

  it('normaliza e-mail e nome de usuário', () => {
    const input = registerInputSchema.parse({
      email: ' Ana@Example.COM ',
      username: 'Ana_1',
      displayName: ' Ana ',
      password: 'senha-bem-longa',
    });
    expect(input).toMatchObject({
      email: 'ana@example.com',
      username: 'ana_1',
      displayName: 'Ana',
    });
  });

  it('aceita o código da sala como as pessoas digitam', () => {
    expect(roomCodeSchema.parse(' abcd-ef23 ')).toBe('ABCDEF23');
    expect(formatRoomCode('ABCDEF23')).toBe('ABCD-EF23');
    expect(roomCodeSchema.safeParse('ABCD-EF10').success).toBe(false);
  });

  it('recusa caracteres invisíveis em nomes', () => {
    expect(displayNameSchema.safeParse('Ana\u202Eanb').success).toBe(false);
    expect(displayNameSchema.safeParse('João 🎮').success).toBe(true);
  });
});

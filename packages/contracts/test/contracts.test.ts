import { describe, expect, it } from 'vitest';
import { apiErrorSchema, readinessSchema } from '../src/index.js';

describe('contratos', () => {
  it('rejeita um estado de prontidão desconhecido', () => {
    const body = { status: 'maybe', version: '1', checks: { database: 'up' } };
    expect(readinessSchema.safeParse(body).success).toBe(false);
  });

  it('exige requestId nos erros', () => {
    const body = { error: { code: 'NOT_FOUND', message: 'x' } };
    expect(apiErrorSchema.safeParse(body).success).toBe(false);
  });
});

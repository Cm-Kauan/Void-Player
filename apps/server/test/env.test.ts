import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:segredo@localhost:5432/db',
  CORS_ORIGINS: 'app://vortex, http://localhost:5173',
};

describe('loadEnv', () => {
  it('aplica padrões e separa as origens', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(3333);
    expect(env.HOST).toBe('127.0.0.1');
    expect(env.CORS_ORIGINS).toEqual(['app://vortex', 'http://localhost:5173']);
  });

  it.each(['*', 'https://*.exemplo.com', 'http://localhost:5173/', ''])(
    'recusa a origem "%s"',
    (origin) => {
      expect(() => loadEnv({ ...valid, CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/);
    },
  );

  it('não revela valores na mensagem de erro', () => {
    const load = () => loadEnv({ ...valid, DATABASE_URL: 'mysql://root:segredo@host' });
    expect(load).toThrow(/DATABASE_URL/);
    expect(load).not.toThrow(/segredo/);
  });
});

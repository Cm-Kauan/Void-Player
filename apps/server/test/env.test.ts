import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:segredo@localhost:5432/db',
  CORS_ORIGINS: 'app://vortex, http://localhost:5173',
  JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
  LIVEKIT_URL: 'wss://midia.exemplo.com',
  LIVEKIT_API_KEY: 'chave',
  LIVEKIT_API_SECRET: 'outro-segredo-com-mais-de-32-caracteres',
};

describe('loadEnv', () => {
  it('aplica padrões e separa as origens', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(3333);
    expect(env.HOST).toBe('127.0.0.1');
    expect(env.TRUSTED_PROXIES).toBe('');
    expect(env.CORS_ORIGINS).toEqual(['app://vortex', 'http://localhost:5173']);
  });

  it.each(['*', 'https://*.exemplo.com', 'http://localhost:5173/', ''])(
    'recusa a origem "%s"',
    (origin) => {
      expect(() => loadEnv({ ...valid, CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/);
    },
  );

  it('exige um segredo próprio em produção', () => {
    const example = 'troque-este-segredo-so-para-desenvolvimento';
    expect(loadEnv({ ...valid, JWT_SECRET: example }).JWT_SECRET).toBe(example);
    const production = { ...valid, NODE_ENV: 'production' };
    expect(() => loadEnv({ ...production, JWT_SECRET: example })).toThrow(/JWT_SECRET/);
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET/);
    expect(loadEnv(production).NODE_ENV).toBe('production');
  });

  it('exige LiveKit criptografado fora de localhost e segredo próprio em produção', () => {
    const withUrl = (LIVEKIT_URL: string) => () => loadEnv({ ...valid, LIVEKIT_URL });
    expect(withUrl('ws://localhost:7880')).not.toThrow();
    expect(withUrl('ws://midia.exemplo.com')).toThrow(/LIVEKIT_URL/);
    expect(withUrl('ws://localhost.mal.com')).toThrow(/LIVEKIT_URL/);
    const LIVEKIT_API_SECRET = 'segredo-do-livekit-so-para-desenvolvimento';
    expect(() => loadEnv({ ...valid, NODE_ENV: 'production', LIVEKIT_API_SECRET })).toThrow(
      /LIVEKIT_API_SECRET/,
    );
  });

  it('não revela valores na mensagem de erro', () => {
    const load = () => loadEnv({ ...valid, DATABASE_URL: 'mysql://root:segredo@host' });
    expect(load).toThrow(/DATABASE_URL/);
    expect(load).not.toThrow(/segredo/);
  });
});

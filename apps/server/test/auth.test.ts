import type { AuthResult, Me } from '@vortex/contracts';
import { SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JWT_SECRET, PASSWORD, startServer, type TestServer } from './support/harness.js';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.stop());

const refresh = (refreshToken: string) =>
  server.call<AuthResult>('POST', '/auth/refresh', { body: { refreshToken } });

describe('cadastro e login', () => {
  it('cadastra, guarda só o hash da senha e não devolve segredos', async () => {
    const user = await server.createUser('Ana');
    const row = await server.database.client.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    const me = await user.get<Me>('/me');
    expect(me.body).toEqual({
      id: user.id,
      username: user.username,
      displayName: 'Ana',
      email: user.email,
    });
  });

  it('guarda só o hash do token de renovação', async () => {
    const user = await server.createUser();
    const [session] = await server.database.client.session.findMany({ where: { userId: user.id } });
    expect(JSON.stringify(session)).not.toContain(user.auth.refreshToken.split('.')[1]);
  });

  it('informa qual campo já está em uso', async () => {
    const { email, username } = await server.createUser();
    const register = (body: object) =>
      server.call('POST', '/auth/register', {
        body: { displayName: 'X', password: PASSWORD, ...body },
      });
    expect((await register({ email, username: 'livre_1234' })).code).toBe('EMAIL_TAKEN');
    expect((await register({ email: `x${email}`, username })).code).toBe('USERNAME_TAKEN');
  });

  it('dá a mesma resposta para senha errada e conta inexistente', async () => {
    const { email } = await server.createUser();
    const login = (body: object) => server.call('POST', '/auth/login', { body });
    const wrong = await login({ email, password: 'errada-errada' });
    const missing = await login({ email: `nao-${email}`, password: PASSWORD });
    expect([wrong.status, wrong.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect([missing.status, missing.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    const ok = await login({ email: email.toUpperCase(), password: PASSWORD });
    expect(ok.status).toBe(200);
  });

  it('recusa dados inválidos', async () => {
    const body = { email: 'x', username: 'a b', displayName: '', password: 'curta' };
    expect((await server.call('POST', '/auth/register', { body })).code).toBe('BAD_REQUEST');
  });

  it('limita tentativas de login', async () => {
    const limited = await startServer({ authAttemptsPerMinute: 2 });
    const body = { email: 'a@example.com', password: 'x' };
    const codes: (string | undefined)[] = [];
    for (let i = 0; i < 3; i += 1) {
      codes.push((await limited.call('POST', '/auth/login', { body })).code);
    }
    expect(codes).toEqual(['INVALID_CREDENTIALS', 'INVALID_CREDENTIALS', 'RATE_LIMITED']);
    await limited.stop();
  });
});

describe('sessões', () => {
  it('troca o token e tolera a repetição imediata do anterior', async () => {
    const { auth } = await server.createUser();
    const first = await refresh(auth.refreshToken);
    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(auth.refreshToken);
    // A resposta se perdeu e o app tenta de novo com o token antigo.
    expect((await refresh(auth.refreshToken)).status).toBe(200);
  });

  it('encerra a sessão quando um token antigo reaparece', async () => {
    const { auth, id } = await server.createUser();
    const next = await refresh(auth.refreshToken);
    await server.database.client.session.updateMany({
      where: { userId: id },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    expect((await refresh(auth.refreshToken)).code).toBe('SESSION_EXPIRED');
    expect((await refresh(next.body.refreshToken)).code).toBe('SESSION_EXPIRED');
  });

  it('suporta duas trocas simultâneas', async () => {
    const { auth } = await server.createUser();
    const results = await Promise.all([refresh(auth.refreshToken), refresh(auth.refreshToken)]);
    expect(results.map(({ status }) => status)).toEqual([200, 200]);
  });

  it('recusa sessão vencida', async () => {
    const { auth, id, get } = await server.createUser();
    await server.database.client.session.updateMany({
      where: { userId: id },
      data: { expiresAt: new Date(0) },
    });
    expect((await get('/me')).code).toBe('UNAUTHENTICATED');
    expect((await refresh(auth.refreshToken)).code).toBe('SESSION_EXPIRED');
  });

  it('sair invalida os dois tokens na hora', async () => {
    const user = await server.createUser();
    const { refreshToken } = user.auth;
    await server.call('POST', '/auth/logout', { body: { refreshToken } });
    expect((await user.get('/me')).code).toBe('UNAUTHENTICATED');
    expect((await refresh(refreshToken)).code).toBe('SESSION_EXPIRED');
  });

  it('não encerra a sessão de outra pessoa com um token forjado', async () => {
    const user = await server.createUser();
    const [sessionId] = user.auth.refreshToken.split('.');
    await server.call('POST', '/auth/logout', { body: { refreshToken: `${sessionId}.forjado` } });
    expect((await user.get('/me')).status).toBe(200);
  });
});

describe('proteção das rotas', () => {
  it.each([
    ['GET', '/me'],
    ['GET', '/friends'],
    ['POST', '/friends/requests'],
    ['POST', '/rooms'],
    ['POST', '/rooms/join'],
    ['GET', '/rooms/current'],
    ['GET', '/rooms/recent'],
    ['GET', '/invites'],
  ] as const)('%s %s exige login', async (method, path) => {
    expect((await server.call(method, path)).code).toBe('UNAUTHENTICATED');
  });

  it('recusa tokens com outra assinatura, vencidos ou de outro emissor', async () => {
    const user = await server.createUser();
    const [sid = ''] = user.auth.refreshToken.split('.');
    const forge = (secret: string, issuer: string, expiration: string) =>
      new SignJWT({ sid })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuer(issuer)
        .setAudience('vortex-app')
        .setIssuedAt()
        .setExpirationTime(expiration)
        .sign(new TextEncoder().encode(secret));
    const tokens = [
      await forge('outro-segredo-com-mais-de-32-caracteres', 'vortex', '5m'),
      await forge(JWT_SECRET, 'vortex', '-1m'),
      await forge(JWT_SECRET, 'outro', '5m'),
    ];
    for (const token of tokens) {
      expect((await server.call('GET', '/me', { token })).code).toBe('UNAUTHENTICATED');
    }
    const valid = await forge(JWT_SECRET, 'vortex', '5m');
    expect((await server.call('GET', '/me', { token: valid })).status).toBe(200);
  });
});

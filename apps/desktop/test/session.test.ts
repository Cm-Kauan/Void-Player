import { meSchema } from '@vortex/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Session, type SessionStorage } from '../src/renderer/services/session/session';

const user = {
  id: '01890a5d-ac96-774b-bcce-b302099a8057',
  username: 'ana',
  displayName: 'Ana',
  email: 'ana@example.com',
};
const credentials = { email: user.email, password: 'uma-senha-bem-longa' };

let issued = 0;
const auth = (expiresIn = 900) => {
  issued += 1;
  return {
    user,
    accessToken: `access-${issued}`,
    refreshToken: `refresh-${issued}`,
    accessTokenExpiresIn: expiresIn,
  };
};
const reply = (status: number, body: unknown) => Response.json(body, { status });
const failure = (status: number, code: string) =>
  reply(status, { error: { code, message: code, requestId: 'x' } });

/** Servidor simulado só na borda de rede: responde por caminho. */
let routes: Record<string, (init: RequestInit) => Response | Promise<Response>>;
const calls: string[] = [];
const tokenOf = (init: RequestInit) => new Headers(init.headers).get('authorization');

function memoryStorage(initial: string | null = null) {
  const state = { token: initial };
  const storage: SessionStorage = {
    loadSession: async () => state.token,
    saveSession: async (token) => void (state.token = token),
    clearSession: async () => void (state.token = null),
  };
  return { state, storage };
}

beforeEach(() => {
  issued = 0;
  calls.length = 0;
  routes = {};
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push(path);
    const route = routes[path];
    if (!route) throw new TypeError('Failed to fetch');
    return route(init);
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('Session', () => {
  it('sem token guardado, pede login sem chamar o servidor', async () => {
    const session = new Session(memoryStorage().storage);
    await session.start();
    expect(session.getState()).toEqual({ status: 'signed-out', expired: false });
    expect(calls).toEqual([]);
  });

  it('retoma a sessão guardada e grava o novo token', async () => {
    const { state, storage } = memoryStorage('refresh-0');
    routes['/auth/refresh'] = () => reply(200, auth());
    const session = new Session(storage);
    await session.start();
    expect(session.getState()).toEqual({ status: 'signed-in', user });
    expect(state.token).toBe('refresh-1');
  });

  it('com o servidor fora do ar, mantém o token e permite tentar de novo', async () => {
    const { state, storage } = memoryStorage('refresh-0');
    const session = new Session(storage);
    await session.start();
    expect(session.getState().status).toBe('unreachable');
    expect(state.token).toBe('refresh-0');
    routes['/auth/refresh'] = () => reply(200, auth());
    await session.start();
    expect(session.getState().status).toBe('signed-in');
  });

  it('se o servidor recusa o token, apaga e avisa que expirou', async () => {
    const { state, storage } = memoryStorage('velho');
    routes['/auth/refresh'] = () => failure(401, 'SESSION_EXPIRED');
    const session = new Session(storage);
    await session.start();
    expect(session.getState()).toEqual({ status: 'signed-out', expired: true });
    expect(state.token).toBeNull();
  });

  it('renova uma vez só para várias chamadas simultâneas', async () => {
    routes['/auth/login'] = () => reply(200, auth(1));
    routes['/auth/refresh'] = () => reply(200, auth());
    routes['/me'] = () => reply(200, user);
    const session = new Session(memoryStorage().storage);
    await session.login(credentials);
    await Promise.all([1, 2, 3].map(() => session.request('/me', meSchema)));
    expect(calls.filter((path) => path === '/auth/refresh')).toHaveLength(1);
  });

  it('repete a chamada depois de o token ser recusado', async () => {
    routes['/auth/login'] = () => reply(200, auth());
    routes['/auth/refresh'] = () => reply(200, auth());
    routes['/me'] = (init) =>
      tokenOf(init) === 'Bearer access-2' ? reply(200, user) : failure(401, 'UNAUTHENTICATED');
    const session = new Session(memoryStorage().storage);
    await session.login(credentials);
    await expect(session.request('/me', meSchema)).resolves.toEqual(user);
  });

  it('sair durante uma renovação não volta a entrar', async () => {
    const { state, storage } = memoryStorage();
    let release: (response: Response) => void = () => undefined;
    routes['/auth/login'] = () => reply(200, auth(1));
    routes['/auth/logout'] = () => new Response(null, { status: 204 });
    routes['/auth/refresh'] = () => new Promise((resolve) => (release = resolve));
    const session = new Session(storage);
    await session.login(credentials);
    const pending = session.getAccessToken();
    const rejected = expect(pending).rejects.toThrow();
    await session.logout();
    release(reply(200, auth()));
    await rejected;
    expect(session.getState()).toEqual({ status: 'signed-out', expired: false });
    expect(state.token).toBeNull();
  });
});

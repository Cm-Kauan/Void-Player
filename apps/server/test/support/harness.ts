import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  authResultSchema,
  type ApiError,
  type AuthResult,
  type ClientEvents,
  type ServerEvents,
} from '@vortex/contracts';
import { io, type Socket } from 'socket.io-client';
import { buildApp, type AppOptions } from '../../src/app.js';
import { createDatabase } from '../../src/db/database.js';
import { testDatabaseUrl } from './test-database.js';

export const PASSWORD = 'uma-senha-bem-longa';
export const JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
export const ORIGIN = 'app://vortex';
export const LIVEKIT = {
  LIVEKIT_URL: 'ws://localhost:7880',
  LIVEKIT_API_KEY: 'vortex_dev',
  LIVEKIT_API_SECRET: 'segredo-do-livekit-so-para-desenvolvimento',
};
const env: AppOptions['env'] = {
  LOG_LEVEL: 'silent',
  CORS_ORIGINS: [ORIGIN],
  JWT_SECRET,
  ...LIVEKIT,
};

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type AppSocket = Socket<ServerEvents, ClientEvents>;

export interface Reply<T> {
  status: number;
  body: T;
  code: string | undefined;
}

/** Servidor real, em porta livre, com PostgreSQL, LiveKit e WebSocket reais. */
export async function startServer(overrides: Partial<AppOptions> = {}) {
  const database = createDatabase(testDatabaseUrl);
  const app = await buildApp({
    env,
    database,
    version: 'teste',
    rateLimitPerMinute: 100_000,
    authAttemptsPerMinute: 100_000,
    offlineGraceMs: 300,
    ...overrides,
  });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const sockets: AppSocket[] = [];

  async function call<T = unknown>(
    method: Method,
    path: string,
    { token, body }: { token?: string; body?: unknown } = {},
  ): Promise<Reply<T>> {
    const response = await fetch(url + path, {
      method,
      headers: {
        ...(token && { authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const json = text ? (JSON.parse(text) as T) : (undefined as T);
    return {
      status: response.status,
      body: json,
      code: (json as ApiError | undefined)?.error?.code,
    };
  }

  function openSocket(token: string): AppSocket {
    const socket: AppSocket = io(url, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      extraHeaders: { origin: ORIGIN },
    });
    sockets.push(socket);
    return socket;
  }

  async function createUser(name = 'Pessoa') {
    const username = `u${randomBytes(8).toString('hex')}`;
    const email = `${username}@example.com`;
    const input = { email, username, displayName: name, password: PASSWORD };
    const { body } = await call('POST', '/auth/register', { body: input });
    const auth: AuthResult = authResultSchema.parse(body);
    const token = auth.accessToken;
    return {
      id: auth.user.id,
      email,
      username,
      auth,
      token,
      get: <T>(path: string) => call<T>('GET', path, { token }),
      post: <T>(path: string, payload?: unknown) => call<T>('POST', path, { token, body: payload }),
      patch: <T>(path: string, payload: unknown) =>
        call<T>('PATCH', path, { token, body: payload }),
      delete: <T>(path: string) => call<T>('DELETE', path, { token }),
      async connect(): Promise<AppSocket> {
        const socket = openSocket(token);
        await new Promise<void>((resolve, reject) => {
          socket.once('connect', resolve);
          socket.once('connect_error', reject);
        });
        return socket;
      },
    };
  }

  return {
    app,
    env,
    url,
    database,
    call,
    openSocket,
    createUser,
    async stop() {
      for (const socket of sockets) socket.disconnect();
      await app.close();
      await database.close();
    },
  };
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;
export type TestUser = Awaited<ReturnType<TestServer['createUser']>>;

export function nextEvent<E extends keyof ServerEvents>(
  socket: AppSocket,
  event: E,
): Promise<Parameters<ServerEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Evento não chegou: ${event}`)), 3_000);
    const untyped = socket as unknown as { once(name: string, fn: (data: never) => void): void };
    untyped.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

export async function befriend(a: TestUser, b: TestUser): Promise<void> {
  await a.post('/friends/requests', { username: b.username });
  await b.post(`/friends/${a.id}/accept`);
}

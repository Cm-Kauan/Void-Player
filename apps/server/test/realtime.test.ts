import { once } from 'node:events';
import { connect } from 'node:net';
import type { Room } from '@vortex/contracts';
import { io } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nextEvent, startServer, type TestServer, type TestUser } from './support/harness.js';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.stop());

const currentRoom = async (user: TestUser) =>
  (await user.get<{ room: Room | null }>('/rooms/current')).body.room;

async function roomWithTwo() {
  const [ana, bia] = await Promise.all([server.createUser(), server.createUser()]);
  const room = (await ana.post<Room>('/rooms', { name: 'Sala' })).body;
  await bia.post('/rooms/join', { code: room.code });
  return { ana, bia, room };
}

const connectError = (socket: ReturnType<TestServer['openSocket']>) =>
  new Promise<string>((resolve) => socket.once('connect_error', ({ message }) => resolve(message)));

describe('conexão', () => {
  it('recusa quem não apresenta um token válido', async () => {
    expect(await connectError(server.openSocket('invalido'))).toBe('UNAUTHENTICATED');
  });

  it('recusa origens desconhecidas', async () => {
    const { token } = await server.createUser();
    const socket = io(server.url, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      extraHeaders: { origin: 'https://mal.example' },
    });
    expect(await connectError(socket)).toBe('websocket error');
  });

  it('cai na hora quando a pessoa sai da conta', async () => {
    const user = await server.createUser();
    const socket = await user.connect();
    const dropped = new Promise((resolve) => socket.once('disconnect', resolve));
    const { refreshToken } = user.auth;
    await server.call('POST', '/auth/logout', { body: { refreshToken } });
    await dropped;
  });
});

it('desliga rápido mesmo com uma conexão aberta e sem uso', async () => {
  const other = await startServer();
  const idle = connect(Number(new URL(other.url).port), '127.0.0.1');
  idle.on('error', () => undefined);
  await once(idle, 'connect');
  const startedAt = Date.now();
  await other.stop();
  expect(Date.now() - startedAt).toBeLessThan(3_000);
});

describe('quedas', () => {
  it('mostra a queda, tira da sala após o prazo e passa a administração', async () => {
    const { ana, bia } = await roomWithTwo();
    const [anaSocket, biaSocket] = await Promise.all([ana.connect(), bia.connect()]);
    const changed = nextEvent(biaSocket, 'room:changed');
    anaSocket.disconnect();
    await changed;
    const during = (await currentRoom(bia))?.participants.find(({ id }) => id === ana.id);
    expect(during?.connected).toBe(false);

    await vi.waitFor(async () => {
      const room = await currentRoom(bia);
      expect(room?.participants.map(({ id }) => id)).toEqual([bia.id]);
      expect(room?.ownerId).toBe(bia.id);
    });
  });

  it('mantém na sala quem reconecta a tempo ou tem outro dispositivo', async () => {
    const { ana, bia } = await roomWithTwo();
    await bia.connect();
    const first = await ana.connect();
    first.disconnect();
    const second = await ana.connect();
    await ana.connect();
    second.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect((await currentRoom(bia))?.participants).toHaveLength(2);
  });

  it('depois de reiniciar, tira da sala só quem não voltou', async () => {
    const { ana, bia } = await roomWithTwo();
    // Mantém as duas conectadas ao primeiro servidor para isolar o efeito do segundo.
    await Promise.all([ana.connect(), bia.connect()]);
    const restarted = await startServer({ offlineGraceMs: 800 });
    const socket = io(restarted.url, {
      auth: { token: bia.token },
      transports: ['websocket'],
      forceNew: true,
    });
    await vi.waitFor(async () => {
      const room = await currentRoom(bia);
      expect(room?.participants.map(({ id }) => id)).toEqual([bia.id]);
    }, 4_000);
    socket.disconnect();
    await restarted.stop();
  });
});

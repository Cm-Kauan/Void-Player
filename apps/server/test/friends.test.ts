import type { Friends } from '@vortex/contracts';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { befriend, nextEvent, startServer, type TestServer } from './support/harness.js';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.stop());

it('envia, avisa e aceita um pedido', async () => {
  const [ana, bia] = await Promise.all([server.createUser('Ana'), server.createUser('Bia')]);
  const socket = await bia.connect();
  const notified = nextEvent(socket, 'friends:changed');
  await ana.post('/friends/requests', { username: bia.username.toUpperCase() });
  await notified;

  expect((await ana.get<Friends>('/friends')).body.outgoing).toHaveLength(1);
  const { incoming } = (await bia.get<Friends>('/friends')).body;
  expect(incoming).toEqual([{ id: ana.id, username: ana.username, displayName: 'Ana' }]);

  // Quem enviou não pode aceitar o próprio pedido.
  expect((await ana.post(`/friends/${bia.id}/accept`)).code).toBe('NOT_FOUND');
  expect((await bia.post(`/friends/${ana.id}/accept`)).status).toBe(204);
  const { friends } = (await ana.get<Friends>('/friends')).body;
  expect(friends).toMatchObject([{ id: bia.id, online: true }]);
});

it('pedidos cruzados e simultâneos viram uma amizade só', async () => {
  const [ana, bia] = await Promise.all([server.createUser(), server.createUser()]);
  const replies = await Promise.all([
    ana.post('/friends/requests', { username: bia.username }),
    bia.post('/friends/requests', { username: ana.username }),
  ]);
  expect(replies.map(({ status }) => status)).toEqual([204, 204]);
  expect((await ana.get<Friends>('/friends')).body.friends).toHaveLength(1);
  expect((await bia.get<Friends>('/friends')).body.friends).toHaveLength(1);
});

it('explica por que um pedido não pode ser feito', async () => {
  const [ana, bia] = await Promise.all([server.createUser(), server.createUser()]);
  const request = (username: string) => ana.post('/friends/requests', { username });
  expect((await request('ninguem_aqui')).code).toBe('USER_NOT_FOUND');
  expect((await request(ana.username)).code).toBe('CANNOT_ADD_SELF');
  await request(bia.username);
  expect((await request(bia.username)).code).toBe('REQUEST_ALREADY_SENT');
  await bia.post(`/friends/${ana.id}/accept`);
  expect((await request(bia.username)).code).toBe('ALREADY_FRIENDS');
});

it('mostra a presença só para amigos e avisa quando muda', async () => {
  const [ana, bia] = await Promise.all([server.createUser(), server.createUser()]);
  await befriend(ana, bia);
  const anaSocket = await ana.connect();

  const cameOnline = nextEvent(anaSocket, 'friends:changed');
  const biaSocket = await bia.connect();
  await cameOnline;
  expect((await ana.get<Friends>('/friends')).body.friends[0]?.online).toBe(true);

  const wentOffline = nextEvent(anaSocket, 'friends:changed');
  biaSocket.disconnect();
  await wentOffline;
  expect((await ana.get<Friends>('/friends')).body.friends[0]?.online).toBe(false);

  await ana.delete(`/friends/${bia.id}`);
  expect((await bia.get<Friends>('/friends')).body.friends).toEqual([]);
});

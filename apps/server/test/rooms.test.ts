import type { ChatMessage, Invite, RecentRoom, Room } from '@vortex/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  befriend,
  nextEvent,
  startServer,
  type TestServer,
  type TestUser,
} from './support/harness.js';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.stop());

const people = <N extends number>(count: N) =>
  Promise.all(Array.from({ length: count }, (_, i) => server.createUser(`Pessoa ${i}`)));

async function openRoom(owner: TestUser, ...guests: TestUser[]): Promise<Room> {
  const { body: room } = await owner.post<Room>('/rooms', { name: 'Sala' });
  for (const guest of guests) await guest.post('/rooms/join', { code: room.code });
  return room;
}

const currentRoom = async (user: TestUser) =>
  (await user.get<{ room: Room | null }>('/rooms/current')).body.room;

async function pair(): Promise<[TestUser, TestUser]> {
  const [a, b] = await people(2);
  if (!a || !b) throw new Error('sem usuários');
  return [a, b];
}

describe('salas', () => {
  it('cria com código único e o criador como administrador', async () => {
    const [ana, bia] = await pair();
    const [first, second] = await Promise.all([openRoom(ana), openRoom(bia)]);
    expect(first.code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    expect(first.code).not.toBe(second.code);
    expect(first.ownerId).toBe(ana.id);
    expect(first.participants.map(({ id }) => id)).toEqual([ana.id]);
  });

  it('entra pelo código, avisa os presentes e aparece para todos', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana);
    const changed = nextEvent(await ana.connect(), 'room:changed');
    const typed = `${room.code.slice(0, 4)}-${room.code.slice(4)}`.toLowerCase();
    expect((await bia.post('/rooms/join', { code: typed })).status).toBe(200);
    await changed;
    expect((await currentRoom(ana))?.participants).toHaveLength(2);
  });

  it('recusa código inexistente e segunda sala', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana);
    await openRoom(bia);
    expect((await bia.post('/rooms/join', { code: 'ZZZZZZZZ' })).code).toBe('ROOM_NOT_FOUND');
    expect((await bia.post('/rooms/join', { code: room.code })).code).toBe('ALREADY_IN_ROOM');
    expect((await ana.post('/rooms', { name: 'Outra' })).code).toBe('ALREADY_IN_ROOM');
  });

  it('criações simultâneas deixam a pessoa em uma sala só', async () => {
    const ana = await server.createUser();
    const replies = await Promise.all(
      Array.from({ length: 4 }, () => ana.post('/rooms', { name: 'Sala' })),
    );
    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409, 409, 409]);
  });

  it('respeita o limite mesmo com entradas simultâneas', async () => {
    const [owner, ...guests] = await people(13);
    if (!owner) throw new Error('sem usuários');
    const room = await openRoom(owner);
    const replies = await Promise.all(
      guests.map((guest) => guest.post('/rooms/join', { code: room.code })),
    );
    expect(replies.filter(({ status }) => status === 200)).toHaveLength(9);
    expect(replies.filter(({ code }) => code === 'ROOM_FULL')).toHaveLength(3);
  });

  it('passa a administração a quem está há mais tempo e fecha quando esvazia', async () => {
    const [ana, bia] = await pair();
    const caio = await server.createUser();
    const room = await openRoom(ana, bia, caio);
    await ana.post(`/rooms/${room.id}/leave`);
    expect((await currentRoom(caio))?.ownerId).toBe(bia.id);
    await bia.post(`/rooms/${room.id}/leave`);
    await caio.post(`/rooms/${room.id}/leave`);
    expect((await ana.post('/rooms/join', { code: room.code })).code).toBe('ROOM_NOT_FOUND');
  });

  it('só o administrador encerra; todos são avisados e a conversa é apagada', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana, bia);
    await bia.post(`/rooms/${room.id}/messages`, { body: 'oi' });
    expect((await bia.post(`/rooms/${room.id}/close`)).code).toBe('NOT_ROOM_OWNER');

    const closed = nextEvent(await bia.connect(), 'room:closed');
    expect((await ana.post(`/rooms/${room.id}/close`)).status).toBe(204);
    expect(await closed).toEqual({ roomId: room.id, roomName: 'Sala' });
    expect(await currentRoom(bia)).toBeNull();
    const { client } = server.database;
    expect(await client.message.count({ where: { roomId: room.id } })).toBe(0);
  });

  it('lista salas recentes, com código só nas abertas', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana, bia);
    await bia.post(`/rooms/${room.id}/leave`);
    const recent = async () =>
      (await bia.get<{ rooms: RecentRoom[] }>('/rooms/recent')).body.rooms[0];
    expect(await recent()).toMatchObject({ id: room.id, code: room.code });
    await ana.post(`/rooms/${room.id}/close`);
    expect(await recent()).toMatchObject({ id: room.id, code: null });
  });
});

describe('permissões de quem está fora', () => {
  it('não lê, não escreve, não convida, não sai e não encerra', async () => {
    const [ana, intruder] = await pair();
    const room = await openRoom(ana);
    await befriend(ana, intruder);
    const base = `/rooms/${room.id}`;
    const replies = await Promise.all([
      intruder.get(`${base}/messages`),
      intruder.post(`${base}/messages`, { body: 'oi' }),
      intruder.post(`${base}/invites`, { userId: ana.id }),
      intruder.post(`${base}/leave`),
      intruder.post(`${base}/close`),
    ]);
    expect(replies.map(({ code }) => code)).toEqual(Array(5).fill('NOT_IN_ROOM'));
    expect(JSON.stringify(replies)).not.toContain(room.code);
  });

  it('quem saiu deixa de ler e de receber mensagens', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana, bia);
    const socket = await bia.connect();
    await bia.post(`/rooms/${room.id}/leave`);
    let received = 0;
    socket.on('chat:message', () => (received += 1));
    await ana.post(`/rooms/${room.id}/messages`, { body: 'segredo' });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(received).toBe(0);
    expect((await bia.get(`/rooms/${room.id}/messages`)).code).toBe('NOT_IN_ROOM');
  });

  it('recusa um id de sala malformado', async () => {
    const ana = await server.createUser();
    expect((await ana.get("/rooms/1'--/messages")).code).toBe('BAD_REQUEST');
  });
});

describe('convites', () => {
  it('só amigos são convidados; entrar consome o convite', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana);
    const invite = () => ana.post(`/rooms/${room.id}/invites`, { userId: bia.id });
    expect((await invite()).code).toBe('NOT_FRIENDS');

    await befriend(ana, bia);
    const notified = nextEvent(await bia.connect(), 'invites:changed');
    expect((await invite()).status).toBe(204);
    await notified;
    const invites = async () => (await bia.get<{ invites: Invite[] }>('/invites')).body.invites;
    expect(await invites()).toMatchObject([{ roomId: room.id, inviter: { id: ana.id } }]);

    await bia.post('/rooms/join', { code: room.code });
    expect(await invites()).toEqual([]);
  });

  it('pode ser recusado e some quando a sala fecha', async () => {
    const [ana, bia] = await pair();
    await befriend(ana, bia);
    const room = await openRoom(ana);
    const invite = () => ana.post(`/rooms/${room.id}/invites`, { userId: bia.id });
    const count = async () =>
      (await bia.get<{ invites: Invite[] }>('/invites')).body.invites.length;
    await invite();
    await bia.delete(`/invites/${room.id}`);
    expect(await count()).toBe(0);
    await invite();
    await ana.post(`/rooms/${room.id}/close`);
    expect(await count()).toBe(0);
  });
});

it('limita a criação de salas por conta, não por rede', async () => {
  const [ana, bia] = await pair();
  const codes: (string | undefined)[] = [];
  for (let i = 0; i < 11; i += 1) codes.push((await ana.post('/rooms', { name: 'Sala' })).code);
  expect(codes.at(-1)).toBe('RATE_LIMITED');
  expect((await bia.post('/rooms', { name: 'Sala' })).status).toBe(201);
});

describe('chat', () => {
  it('entrega na hora e guarda o histórico em ordem', async () => {
    const [ana, bia] = await pair();
    const room = await openRoom(ana, bia);
    const received = nextEvent(await bia.connect(), 'chat:message');
    const sent = await ana.post<ChatMessage>(`/rooms/${room.id}/messages`, { body: '  oi  ' });
    expect(sent.body).toMatchObject({ body: 'oi', author: { id: ana.id } });
    expect(await received).toEqual(sent.body);

    await bia.post(`/rooms/${room.id}/messages`, { body: 'olá' });
    const caio = await server.createUser();
    await caio.post('/rooms/join', { code: room.code });
    const history = await caio.get<{ messages: ChatMessage[] }>(`/rooms/${room.id}/messages`);
    expect(history.body.messages.map(({ body }) => body)).toEqual(['oi', 'olá']);
  });

  it('recusa mensagem vazia ou longa demais', async () => {
    const ana = await server.createUser();
    const room = await openRoom(ana);
    const send = (body: string) => ana.post(`/rooms/${room.id}/messages`, { body });
    expect((await send('   ')).code).toBe('BAD_REQUEST');
    expect((await send('a'.repeat(1001))).code).toBe('BAD_REQUEST');
  });
});

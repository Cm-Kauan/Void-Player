import { createHash } from 'node:crypto';
import { once } from 'node:events';
import type { MediaToken, Room } from '@vortex/contracts';
import { decodeJwt } from 'jose';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LIVEKIT, startServer, type TestServer, type TestUser } from './support/harness.js';

/** LiveKit real, o mesmo do `pnpm infra:up`. */
const livekit = new RoomServiceClient(
  LIVEKIT.LIVEKIT_URL.replace('ws', 'http'),
  LIVEKIT.LIVEKIT_API_KEY,
  LIVEKIT.LIVEKIT_API_SECRET,
);

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.stop());

async function openRoom() {
  const [ana, bia] = await Promise.all([server.createUser('Ana'), server.createUser('Bia')]);
  const { body: room } = await ana.post<Room>('/rooms', { name: 'Sala' });
  await bia.post('/rooms/join', { code: room.code });
  return { ana, bia, room };
}

const askToken = (user: TestUser, roomId: string) =>
  user.post<MediaToken>(`/rooms/${roomId}/media-token`);

/** Entra na sinalização do LiveKit como o app faria, sem publicar nada. */
async function enterMedia(token: string): Promise<WebSocket> {
  const socket = new WebSocket(
    `${LIVEKIT.LIVEKIT_URL}/rtc?access_token=${token}&protocol=15&auto_subscribe=1`,
  );
  await once(socket, 'message');
  return socket;
}

const identities = async (roomId: string) =>
  (await livekit.listParticipants(roomId)).map(({ identity }) => identity).sort();

function signedWebhook(event: object, secret = LIVEKIT.LIVEKIT_API_SECRET) {
  const body = JSON.stringify(event);
  const token = new AccessToken(LIVEKIT.LIVEKIT_API_KEY, secret);
  token.sha256 = createHash('sha256').update(body).digest('base64');
  return { body, token };
}

async function sendWebhook(event: object, secret?: string): Promise<number> {
  const { body, token } = signedWebhook(event, secret);
  const response = await fetch(`${server.url}/livekit/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/webhook+json',
      authorization: await token.toJwt(),
    },
    body,
  });
  return response.status;
}

describe('token de mídia', () => {
  it('vale pouco tempo, só para a sala, e só para voz e tela', async () => {
    const { ana, room } = await openRoom();
    const { status, body } = await askToken(ana, room.id);
    expect(status).toBe(200);
    const claims = decodeJwt(body.token);
    expect(claims.sub).toBe(ana.id);
    expect((claims.exp ?? Infinity) - Date.now() / 1000).toBeLessThanOrEqual(121);
    expect(claims['video']).toEqual({
      roomJoin: true,
      room: room.id,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: ['microphone', 'screen_share', 'screen_share_audio'],
      canPublishData: false,
    });
    expect(JSON.stringify(body)).not.toContain(LIVEKIT.LIVEKIT_API_SECRET);
  });

  it('é negado a quem está de fora, a quem saiu e sem login', async () => {
    const { bia, room } = await openRoom();
    const outsider = await server.createUser();
    expect((await askToken(outsider, room.id)).code).toBe('NOT_IN_ROOM');
    await bia.post(`/rooms/${room.id}/leave`);
    expect((await askToken(bia, room.id)).code).toBe('NOT_IN_ROOM');
    expect((await server.call('POST', `/rooms/${room.id}/media-token`)).status).toBe(401);
  });
});

describe('revogação', () => {
  it('sair corta a mídia só de quem saiu; encerrar corta a de todos', async () => {
    const { ana, bia, room } = await openRoom();
    const sockets = await Promise.all(
      [ana, bia].map(async (user) => enterMedia((await askToken(user, room.id)).body.token)),
    );
    expect(await identities(room.id)).toEqual([ana.id, bia.id].sort());

    await bia.post(`/rooms/${room.id}/leave`);
    await vi.waitFor(async () => expect(await identities(room.id)).toEqual([ana.id]));
    await ana.post(`/rooms/${room.id}/close`);
    await vi.waitFor(async () => expect(await livekit.listRooms([room.id])).toHaveLength(0));
    for (const socket of sockets) socket.close();
  });

  it('expulsa quem usa um token antigo depois de sair', async () => {
    const { ana, bia, room } = await openRoom();
    const { token } = (await askToken(bia, room.id)).body;
    const anaSocket = await enterMedia((await askToken(ana, room.id)).body.token);
    await bia.post(`/rooms/${room.id}/leave`);
    const intruder = await enterMedia(token);
    const joined = (identity: string) => ({
      event: 'participant_joined',
      room: { name: room.id },
      participant: { identity },
    });
    expect(await sendWebhook(joined(ana.id))).toBe(204);
    expect(await sendWebhook(joined(bia.id))).toBe(204);
    await vi.waitFor(async () => expect(await identities(room.id)).toEqual([ana.id]));
    intruder.close();
    anaSocket.close();
  });

  it('recusa avisos sem assinatura válida', async () => {
    const event = { event: 'participant_joined', room: { name: 'x' } };
    expect(await sendWebhook(event, 'outro-segredo-com-mais-de-32-caracteres')).toBe(401);
    const { token } = signedWebhook(event);
    const tampered = await fetch(`${server.url}/livekit/webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/webhook+json',
        authorization: await token.toJwt(),
      },
      body: JSON.stringify({ ...event, room: { name: 'y' } }),
    });
    expect(tampered.status).toBe(401);
  });

  it('com o LiveKit fora do ar, ainda é possível sair da sala', async () => {
    const offline = await startServer({
      env: { ...server.env, LIVEKIT_URL: 'ws://localhost:1' },
    });
    const ana = await offline.createUser();
    const { body: room } = await ana.post<Room>('/rooms', { name: 'Sala' });
    expect((await ana.post(`/rooms/${room.id}/leave`)).status).toBe(204);
    await offline.stop();
  });
});

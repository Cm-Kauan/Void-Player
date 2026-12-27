import { randomUUID } from 'node:crypto';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Env } from './config/env.js';
import type { Database } from './db/database.js';
import { registerErrorHandling } from './http/errors.js';
import { requireAuthentication } from './modules/auth/authenticate.js';
import { registerAuthRoutes } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AccessTokens } from './modules/auth/tokens.js';
import { registerFriendRoutes } from './modules/friends/friends.routes.js';
import { FriendsService } from './modules/friends/friends.service.js';
import { registerHealthRoutes } from './modules/health/health.routes.js';
import { registerMediaRoutes, registerMediaWebhook } from './modules/media/media.routes.js';
import { MediaService, type MediaConfig } from './modules/media/media.service.js';
import { RealtimeHub } from './modules/realtime/hub.js';
import { PresenceTracker } from './modules/realtime/presence.js';
import { registerRoomRoutes } from './modules/rooms/rooms.routes.js';
import { RoomsService } from './modules/rooms/rooms.service.js';
import { registerUserRoutes } from './modules/users/users.routes.js';

export interface AppOptions {
  env: Pick<Env, 'LOG_LEVEL' | 'CORS_ORIGINS' | 'JWT_SECRET'> & MediaConfig;
  database: Pick<Database, 'ping' | 'client'>;
  version: string;
  /** Endereços dos proxies reversos, para saber o IP real de quem chama. */
  trustedProxies?: string;
  rateLimitPerMinute?: number;
  authAttemptsPerMinute?: number;
  /** Quanto tempo alguém sem conexão continua na sala. */
  offlineGraceMs?: number;
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const { env, database, version } = options;
  const app = Fastify({
    bodyLimit: 64 * 1024,
    trustProxy: options.trustedProxies || false,
    genReqId: () => randomUUID(),
    logger: {
      level: env.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
  });

  registerErrorHandling(app);
  app.decorateRequest('identity', null);
  await app.register(helmet);
  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  });
  await app.register(rateLimit, {
    max: options.rateLimitPerMinute ?? 600,
    timeWindow: '1 minute',
    // Por conta quando há login, para que amigos na mesma rede não dividam o limite.
    keyGenerator: (request) => request.identity?.userId ?? request.ip,
  });

  const db = database.client;
  const hub = new RealtimeHub();
  const auth = new AuthService(db, new AccessTokens(env.JWT_SECRET), (sessionId) =>
    hub.disconnectSession(sessionId),
  );
  const friends = new FriendsService(db, hub);
  const media = new MediaService(env, app.log);
  const rooms = new RoomsService(db, hub, friends, media);
  const presence = new PresenceTracker(friends, rooms, app.log, options.offlineGraceMs ?? 45_000);

  hub.attach(app, {
    corsOrigins: env.CORS_ORIGINS,
    authenticate: (token) => auth.authenticate(token),
    onPresenceChange: (userId, online) => presence.handleChange(userId, online),
  });
  app.addHook('onListen', () => presence.resume());
  app.addHook('preClose', () => {
    presence.stop();
    // Navegadores mantêm conexões de reserva, sem pedido, que prenderiam o desligamento.
    // O prazo deixa terminar as respostas em andamento.
    setTimeout(() => app.server.closeAllConnections(), 1_000).unref();
  });

  registerHealthRoutes(app, { version, database });
  registerAuthRoutes(app, auth, options.authAttemptsPerMinute ?? 10);
  await registerMediaWebhook(app, media, rooms);
  await app.register(async (secured) => {
    requireAuthentication(secured, auth);
    registerUserRoutes(secured, db, async (userId) => {
      await Promise.all([friends.notifyFriendsOf(userId), rooms.notifyRoomOf(userId)]);
    });
    registerFriendRoutes(secured, friends);
    registerRoomRoutes(secured, rooms);
    registerMediaRoutes(secured, media, rooms);
  });
  return app;
}

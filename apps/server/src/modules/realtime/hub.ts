import type { ClientEvents, ServerEvents } from '@vortex/contracts';
import type { FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import type { Identity } from '../auth/tokens.js';

type HubServer = Server<ClientEvents, ServerEvents, Record<never, never>, Identity>;

interface HubOptions {
  corsOrigins: string[];
  authenticate: (accessToken: string) => Promise<Identity>;
  /** Chamado na primeira conexão e na última queda de cada pessoa. */
  onPresenceChange: (userId: string, online: boolean) => void;
}

const userChannel = (id: string) => `user:${id}`;
const sessionChannel = (id: string) => `session:${id}`;

/**
 * Entrega eventos por pessoa e sabe quem está online.
 * A presença fica na memória: por enquanto, o servidor roda em uma única instância.
 */
export class RealtimeHub {
  readonly #connections = new Map<string, number>();
  #io: HubServer | undefined;
  #closing = false;

  attach(app: FastifyInstance, options: HubOptions): void {
    const io: HubServer = new Server(app.server, {
      transports: ['websocket'],
      cors: { origin: options.corsOrigins },
      // O navegador não aplica CORS a WebSocket, então a origem é conferida aqui.
      allowRequest: (request, callback) => {
        const { origin } = request.headers;
        callback(null, origin === undefined || options.corsOrigins.includes(origin));
      },
      maxHttpBufferSize: 10_000,
      serveClient: false,
    });
    this.#io = io;

    io.use((socket, next) => {
      const token: unknown = socket.handshake.auth['token'];
      options.authenticate(typeof token === 'string' ? token : '').then(
        (identity) => {
          Object.assign(socket.data, identity);
          next();
        },
        () => next(new Error('UNAUTHENTICATED')),
      );
    });

    io.on('connection', (socket) => {
      const { userId, sessionId } = socket.data;
      void socket.join([userChannel(userId), sessionChannel(sessionId)]);
      const count = (this.#connections.get(userId) ?? 0) + 1;
      this.#connections.set(userId, count);
      if (count === 1) options.onPresenceChange(userId, true);

      socket.on('disconnect', () => {
        const remaining = (this.#connections.get(userId) ?? 1) - 1;
        if (remaining > 0) {
          this.#connections.set(userId, remaining);
          return;
        }
        this.#connections.delete(userId);
        // Ao desligar o servidor todos caem, mas ninguém saiu de verdade.
        if (!this.#closing) options.onPresenceChange(userId, false);
      });
    });

    app.addHook('preClose', () => {
      this.#closing = true;
      io.disconnectSockets(true);
      io.engine.close();
    });
  }

  isOnline(userId: string): boolean {
    return this.#connections.has(userId);
  }

  send<E extends keyof ServerEvents>(
    userIds: string[],
    event: E,
    ...args: Parameters<ServerEvents[E]>
  ): void {
    if (userIds.length === 0 || !this.#io) return;
    this.#io.to(userIds.map(userChannel)).emit(event, ...args);
  }

  disconnectSession(sessionId: string): void {
    this.#io?.in(sessionChannel(sessionId)).disconnectSockets(true);
  }
}

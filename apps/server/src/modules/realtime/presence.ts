import type { FastifyBaseLogger } from 'fastify';
import type { FriendsService } from '../friends/friends.service.js';
import type { RoomsService } from '../rooms/rooms.service.js';

/** Propaga entradas e quedas, e tira da sala quem não reconecta dentro do prazo. */
export class PresenceTracker {
  readonly #timers = new Map<string, NodeJS.Timeout>();
  #stopped = false;

  constructor(
    private readonly friends: FriendsService,
    private readonly rooms: RoomsService,
    private readonly log: FastifyBaseLogger,
    private readonly graceMs: number,
  ) {}

  handleChange(userId: string, online: boolean): void {
    clearTimeout(this.#timers.get(userId));
    this.#timers.delete(userId);
    if (!online) this.#scheduleLeave(userId);
    this.#run(Promise.all([this.friends.notifyFriendsOf(userId), this.rooms.notifyRoomOf(userId)]));
  }

  /** Depois de reiniciar, dá o mesmo prazo a quem estava em sala. */
  async resume(): Promise<void> {
    for (const userId of await this.rooms.activeUserIds()) this.#scheduleLeave(userId);
  }

  stop(): void {
    this.#stopped = true;
    for (const timer of this.#timers.values()) clearTimeout(timer);
    this.#timers.clear();
  }

  #scheduleLeave(userId: string): void {
    if (this.#stopped || this.#timers.has(userId)) return;
    const timer = setTimeout(() => {
      this.#timers.delete(userId);
      this.#run(this.rooms.leaveIfOffline(userId));
    }, this.graceMs);
    this.#timers.set(userId, timer);
  }

  #run(task: Promise<unknown>): void {
    task.catch((error: unknown) => {
      if (!this.#stopped) this.log.error({ err: error }, 'falha ao atualizar presença');
    });
  }
}

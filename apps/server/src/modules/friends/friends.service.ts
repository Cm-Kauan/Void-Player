import type { Friends } from '@vortex/contracts';
import { isUniqueViolation } from '../../db/prisma-errors.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../http/app-error.js';
import type { RealtimeHub } from '../realtime/hub.js';
import { publicUserSelect } from '../users/user-view.js';

/** Ordem canônica do par, igual à restrição do banco. */
const pairOf = (a: string, b: string) =>
  a < b ? { lowId: a, highId: b } : { lowId: b, highId: a };

export class FriendsService {
  constructor(
    private readonly db: PrismaClient,
    private readonly hub: RealtimeHub,
  ) {}

  async list(userId: string): Promise<Friends> {
    const rows = await this.db.friendship.findMany({
      where: { OR: [{ lowId: userId }, { highId: userId }] },
      include: { low: { select: publicUserSelect }, high: { select: publicUserSelect } },
    });
    const result: Friends = { friends: [], incoming: [], outgoing: [] };
    for (const { low, high, status, requesterId } of rows) {
      const other = low.id === userId ? high : low;
      if (status === 'ACCEPTED') {
        result.friends.push({ ...other, online: this.hub.isOnline(other.id) });
      } else if (requesterId === userId) result.outgoing.push(other);
      else result.incoming.push(other);
    }
    const byName = (a: { displayName: string }, b: { displayName: string }) =>
      a.displayName.localeCompare(b.displayName, 'pt-BR');
    result.friends.sort((a, b) => Number(b.online) - Number(a.online) || byName(a, b));
    result.incoming.sort(byName);
    result.outgoing.sort(byName);
    return result;
  }

  /** Envia um pedido. Se a outra pessoa já pediu, a amizade é aceita. */
  async request(userId: string, username: string): Promise<void> {
    const target = await this.db.user.findUnique({ where: { username }, select: { id: true } });
    if (!target) throw new AppError('USER_NOT_FOUND');
    if (target.id === userId) throw new AppError('CANNOT_ADD_SELF');

    const pair = pairOf(userId, target.id);
    try {
      await this.db.friendship.create({ data: { ...pair, requesterId: userId } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const { count } = await this.db.friendship.updateMany({
        where: { ...pair, status: 'PENDING', requesterId: target.id },
        data: { status: 'ACCEPTED' },
      });
      if (count === 0) {
        const existing = await this.db.friendship.findUnique({ where: { lowId_highId: pair } });
        throw new AppError(
          existing?.status === 'PENDING' ? 'REQUEST_ALREADY_SENT' : 'ALREADY_FRIENDS',
        );
      }
    }
    this.hub.send([userId, target.id], 'friends:changed');
  }

  async accept(userId: string, requesterId: string): Promise<void> {
    const { count } = await this.db.friendship.updateMany({
      where: { ...pairOf(userId, requesterId), status: 'PENDING', requesterId },
      data: { status: 'ACCEPTED' },
    });
    if (count === 0) throw new AppError('NOT_FOUND');
    this.hub.send([userId, requesterId], 'friends:changed');
  }

  /** Desfaz a amizade, recusa ou cancela um pedido. */
  async remove(userId: string, otherId: string): Promise<void> {
    const { count } = await this.db.friendship.deleteMany({ where: pairOf(userId, otherId) });
    if (count === 0) throw new AppError('NOT_FOUND');
    this.hub.send([userId, otherId], 'friends:changed');
  }

  async areFriends(a: string, b: string): Promise<boolean> {
    const count = await this.db.friendship.count({
      where: { ...pairOf(a, b), status: 'ACCEPTED' },
    });
    return count > 0;
  }

  /** Avisa os amigos que algo visível desta pessoa mudou, como nome ou presença. */
  async notifyFriendsOf(userId: string): Promise<void> {
    const rows = await this.db.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ lowId: userId }, { highId: userId }] },
      select: { lowId: true, highId: true },
    });
    const friendIds = rows.map(({ lowId, highId }) => (lowId === userId ? highId : lowId));
    this.hub.send(friendIds, 'friends:changed');
  }
}

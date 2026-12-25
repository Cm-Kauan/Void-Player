import {
  MAX_ROOM_PARTICIPANTS,
  type ChatMessage,
  type Invite,
  type RecentRoom,
  type Room,
} from '@vortex/contracts';
import { isUniqueViolation } from '../../db/prisma-errors.js';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../http/app-error.js';
import type { FriendsService } from '../friends/friends.service.js';
import type { MediaService } from '../media/media.service.js';
import type { RealtimeHub } from '../realtime/hub.js';
import { publicUserSelect } from '../users/user-view.js';
import { generateRoomCode } from './room-code.js';

type Tx = Prisma.TransactionClient;

const RECENT_ROOMS = 8;
const HISTORY_MESSAGES = 200;

interface LockedRoom {
  id: string;
  name: string;
  owner_id: string;
}

/**
 * Regras das salas. Toda mudança trava a linha da sala, então entradas, saídas,
 * mensagens e encerramentos simultâneos acontecem um de cada vez.
 */
export class RoomsService {
  constructor(
    private readonly db: PrismaClient,
    private readonly hub: RealtimeHub,
    private readonly friends: FriendsService,
    private readonly media: Pick<MediaService, 'removeParticipant' | 'closeRoom'>,
  ) {}

  async create(userId: string, name: string): Promise<Room> {
    for (let attempt = 1; ; attempt += 1) {
      if (await this.#activeRoomId(userId)) throw new AppError('ALREADY_IN_ROOM');
      try {
        await this.db.room.create({
          data: {
            name,
            code: generateRoomCode(),
            ownerId: userId,
            members: { create: { userId } },
          },
        });
        break;
      } catch (error) {
        // Código repetido (raríssimo) ou duas criações simultâneas da mesma pessoa.
        if (!isUniqueViolation(error) || attempt === 3) throw error;
      }
    }
    this.hub.send([userId], 'room:changed');
    return this.#requireCurrent(userId);
  }

  async join(userId: string, code: string): Promise<Room> {
    const memberIds = await this.db
      .$transaction(async (tx) => {
        const [room] = await tx.$queryRaw<LockedRoom[]>`
          SELECT id, name, owner_id FROM rooms
          WHERE code = ${code} AND closed_at IS NULL FOR UPDATE`;
        if (!room) throw new AppError('ROOM_NOT_FOUND');

        const ids = await this.#activeMemberIds(tx, room.id);
        if (!ids.includes(userId)) {
          if (ids.length >= MAX_ROOM_PARTICIPANTS) throw new AppError('ROOM_FULL');
          await tx.roomMember.upsert({
            where: { roomId_userId: { roomId: room.id, userId } },
            create: { roomId: room.id, userId },
            update: { joinedAt: new Date(), leftAt: null },
          });
          ids.push(userId);
        }
        await tx.roomInvite.deleteMany({ where: { roomId: room.id, inviteeId: userId } });
        return ids;
      })
      .catch((error: unknown) => {
        // O índice do banco garante uma sala por pessoa.
        throw isUniqueViolation(error) ? new AppError('ALREADY_IN_ROOM') : error;
      });
    this.hub.send(memberIds, 'room:changed');
    this.hub.send([userId], 'invites:changed');
    return this.#requireCurrent(userId);
  }

  /** Sai da sala. O administrador passa a vez a quem está há mais tempo; vazia, a sala fecha. */
  async leave(userId: string, roomId: string): Promise<void> {
    const { remaining, invitees } = await this.db.$transaction(async (tx) => {
      const room = await this.#lockOpenRoom(tx, roomId);
      const ids = await this.#activeMemberIds(tx, roomId);
      if (!ids.includes(userId)) throw new AppError('NOT_IN_ROOM');
      await tx.roomMember.update({
        where: { roomId_userId: { roomId, userId } },
        data: { leftAt: new Date() },
      });
      const others = ids.filter((id) => id !== userId);
      const [nextOwner] = others;
      if (!nextOwner) return { remaining: [], invitees: await this.#closeInside(tx, roomId) };
      if (room.owner_id === userId) {
        await tx.room.update({ where: { id: roomId }, data: { ownerId: nextOwner } });
      }
      return { remaining: others, invitees: [] };
    });
    if (remaining.length > 0) this.media.removeParticipant(userId, roomId);
    else this.media.closeRoom(roomId);
    this.hub.send([userId, ...remaining], 'room:changed');
    this.hub.send(invitees, 'invites:changed');
  }

  async close(userId: string, roomId: string): Promise<void> {
    const { room, memberIds, invitees } = await this.db.$transaction(async (tx) => {
      const locked = await this.#lockOpenRoom(tx, roomId);
      const ids = await this.#activeMemberIds(tx, roomId);
      // Quem está de fora não descobre nem que a sala existe.
      if (!ids.includes(userId)) throw new AppError('NOT_IN_ROOM');
      if (locked.owner_id !== userId) throw new AppError('NOT_ROOM_OWNER');
      return { room: locked, memberIds: ids, invitees: await this.#closeInside(tx, roomId) };
    });
    this.media.closeRoom(roomId);
    const others = memberIds.filter((id) => id !== userId);
    this.hub.send(others, 'room:closed', { roomId, roomName: room.name });
    this.hub.send(memberIds, 'room:changed');
    this.hub.send(invitees, 'invites:changed');
  }

  async current(userId: string): Promise<Room | null> {
    const membership = await this.db.roomMember.findFirst({
      where: { userId, leftAt: null },
      select: {
        room: {
          include: {
            members: {
              where: { leftAt: null },
              orderBy: { joinedAt: 'asc' },
              select: { user: { select: publicUserSelect } },
            },
          },
        },
      },
    });
    if (!membership) return null;
    const { id, name, code, ownerId, members } = membership.room;
    return {
      id,
      name,
      code,
      ownerId,
      participants: members.map(({ user }) => ({
        ...user,
        connected: this.hub.isOnline(user.id),
      })),
    };
  }

  async recent(userId: string): Promise<RecentRoom[]> {
    const rows = await this.db.roomMember.findMany({
      where: { userId, leftAt: { not: null } },
      orderBy: { joinedAt: 'desc' },
      take: RECENT_ROOMS,
      include: { room: { include: { owner: { select: { displayName: true } } } } },
    });
    return rows.map(({ room, joinedAt }) => ({
      id: room.id,
      name: room.name,
      ownerName: room.owner.displayName,
      lastJoinedAt: joinedAt.toISOString(),
      code: room.closedAt ? null : room.code,
    }));
  }

  async invite(userId: string, roomId: string, inviteeId: string): Promise<void> {
    if (!(await this.friends.areFriends(userId, inviteeId))) throw new AppError('NOT_FRIENDS');
    await this.db.$transaction(async (tx) => {
      await this.#lockOpenRoom(tx, roomId);
      const ids = await this.#activeMemberIds(tx, roomId);
      if (!ids.includes(userId)) throw new AppError('NOT_IN_ROOM');
      if (ids.includes(inviteeId)) return;
      await tx.roomInvite.upsert({
        where: { roomId_inviteeId: { roomId, inviteeId } },
        create: { roomId, inviteeId, inviterId: userId },
        update: { inviterId: userId },
      });
    });
    this.hub.send([inviteeId], 'invites:changed');
  }

  async invites(userId: string): Promise<Invite[]> {
    const rows = await this.db.roomInvite.findMany({
      where: { inviteeId: userId, room: { closedAt: null } },
      orderBy: { createdAt: 'desc' },
      include: { room: true, inviter: { select: publicUserSelect } },
    });
    return rows.map(({ room, inviter }) => ({
      roomId: room.id,
      roomName: room.name,
      code: room.code,
      inviter,
    }));
  }

  async declineInvite(userId: string, roomId: string): Promise<void> {
    await this.db.roomInvite.deleteMany({ where: { roomId, inviteeId: userId } });
    this.hub.send([userId], 'invites:changed');
  }

  async sendMessage(userId: string, roomId: string, body: string): Promise<ChatMessage> {
    const { message, memberIds } = await this.db.$transaction(async (tx) => {
      const ids = await this.#requireMembership(tx, userId, roomId);
      const created = await tx.message.create({
        data: { roomId, authorId: userId, body },
        include: { author: { select: publicUserSelect } },
      });
      return { message: toChatMessage(created), memberIds: ids };
    });
    this.hub.send(memberIds, 'chat:message', message);
    return message;
  }

  /** As mensagens mais recentes da sessão, da mais antiga para a mais nova. */
  async messages(userId: string, roomId: string): Promise<ChatMessage[]> {
    const rows = await this.db.$transaction(async (tx) => {
      await this.#requireMembership(tx, userId, roomId);
      return tx.message.findMany({
        where: { roomId },
        orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
        take: HISTORY_MESSAGES,
        include: { author: { select: publicUserSelect } },
      });
    });
    return rows.reverse().map(toChatMessage);
  }

  async isMember(userId: string, roomId: string): Promise<boolean> {
    return (await this.#activeRoomId(userId)) === roomId;
  }

  /** Avisa a sala que a conexão ou o nome desta pessoa mudou. */
  async notifyRoomOf(userId: string): Promise<void> {
    const roomId = await this.#activeRoomId(userId);
    if (roomId) this.hub.send(await this.#activeMemberIds(this.db, roomId), 'room:changed');
  }

  /** Tira da sala quem caiu e não voltou. */
  async leaveIfOffline(userId: string): Promise<void> {
    const roomId = await this.#activeRoomId(userId);
    if (roomId && !this.hub.isOnline(userId)) await this.leave(userId, roomId);
  }

  /** Todos que constam em alguma sala aberta. */
  async activeUserIds(): Promise<string[]> {
    const rows = await this.db.roomMember.findMany({
      where: { leftAt: null },
      select: { userId: true },
    });
    return rows.map(({ userId }) => userId);
  }

  async #requireCurrent(userId: string): Promise<Room> {
    const room = await this.current(userId);
    if (!room) throw new AppError('ROOM_NOT_FOUND');
    return room;
  }

  async #activeRoomId(userId: string): Promise<string | undefined> {
    const row = await this.db.roomMember.findFirst({
      where: { userId, leftAt: null },
      select: { roomId: true },
    });
    return row?.roomId;
  }

  async #activeMemberIds(tx: Tx, roomId: string): Promise<string[]> {
    const rows = await tx.roomMember.findMany({
      where: { roomId, leftAt: null },
      orderBy: { joinedAt: 'asc' },
      select: { userId: true },
    });
    return rows.map(({ userId }) => userId);
  }

  async #lockOpenRoom(tx: Tx, roomId: string): Promise<LockedRoom> {
    const [room] = await tx.$queryRaw<LockedRoom[]>`
      SELECT id, name, owner_id FROM rooms
      WHERE id = ${roomId}::uuid AND closed_at IS NULL FOR UPDATE`;
    if (!room) throw new AppError('ROOM_NOT_FOUND');
    return room;
  }

  async #requireMembership(tx: Tx, userId: string, roomId: string): Promise<string[]> {
    await this.#lockOpenRoom(tx, roomId);
    const ids = await this.#activeMemberIds(tx, roomId);
    if (!ids.includes(userId)) throw new AppError('NOT_IN_ROOM');
    return ids;
  }

  /** Fecha a sala e apaga conversa e convites. Devolve quem tinha convite pendente. */
  async #closeInside(tx: Tx, roomId: string): Promise<string[]> {
    const now = new Date();
    const invites = await tx.roomInvite.findMany({
      where: { roomId },
      select: { inviteeId: true },
    });
    await tx.room.update({ where: { id: roomId }, data: { closedAt: now } });
    await tx.roomMember.updateMany({ where: { roomId, leftAt: null }, data: { leftAt: now } });
    await tx.roomInvite.deleteMany({ where: { roomId } });
    await tx.message.deleteMany({ where: { roomId } });
    return invites.map(({ inviteeId }) => inviteeId);
  }
}

function toChatMessage(row: {
  id: string;
  roomId: string;
  body: string;
  sentAt: Date;
  author: ChatMessage['author'];
}): ChatMessage {
  const { id, roomId, body, sentAt, author } = row;
  return { id, roomId, author, body, sentAt: sentAt.toISOString() };
}

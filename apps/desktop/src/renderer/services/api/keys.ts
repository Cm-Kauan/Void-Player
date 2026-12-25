/** Chaves do cache. Os eventos em tempo real invalidam por elas. */
export const queryKeys = {
  friends: ['friends'],
  invites: ['invites'],
  room: ['room'],
  recentRooms: ['recent-rooms'],
  messages: (roomId: string) => ['messages', roomId],
} as const;

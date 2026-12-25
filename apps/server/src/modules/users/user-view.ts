import type { Me, PublicUser } from '@vortex/contracts';

export const publicUserSelect = { id: true, username: true, displayName: true } as const;
export const meSelect = { ...publicUserSelect, email: true } as const;

/** Copia só os campos públicos, para nunca vazar o restante do registro. */
export const toPublicUser = ({ id, username, displayName }: PublicUser): PublicUser => ({
  id,
  username,
  displayName,
});

export const toMe = ({ email, ...user }: Me): Me => ({ ...toPublicUser(user), email });

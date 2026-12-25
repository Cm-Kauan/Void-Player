import { z } from 'zod';
import { publicUserSchema, usernameSchema } from './user.js';

export const friendSchema = publicUserSchema.extend({ online: z.boolean() });
export type Friend = z.infer<typeof friendSchema>;

export const friendsSchema = z.object({
  friends: z.array(friendSchema),
  incoming: z.array(publicUserSchema),
  outgoing: z.array(publicUserSchema),
});
export type Friends = z.infer<typeof friendsSchema>;

export const friendRequestInputSchema = z.object({ username: usernameSchema });
export type FriendRequestInput = z.infer<typeof friendRequestInputSchema>;

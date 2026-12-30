import { z } from 'zod';

/** Профиль, который Telegram вернул при проверке входа. */
export const telegramProfileSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  username: z.string().optional(),
  picture: z.string().optional(),
});

export type TelegramProfile = z.infer<typeof telegramProfileSchema>;

export const authCheckSchema = z.object({
  configured: z.boolean(),
  profile: telegramProfileSchema.nullable(),
});

export type AuthCheck = z.infer<typeof authCheckSchema>;

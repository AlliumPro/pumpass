import { z } from 'zod';

/** Какие способы входа включены на сервере. */
export const authConfigSchema = z.object({
  telegram: z.boolean(),
  devLogin: z.boolean(),
});

export type AuthConfig = z.infer<typeof authConfigSchema>;

export const meSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});

export type Me = z.infer<typeof meSchema>;

export const profileInputSchema = z.object({ name: z.string().trim().min(1).max(64) });

/** Маленькая квадратная картинка прямо в строке: не нужно хранилище и работает без сети. */
export const avatarInputSchema = z.object({
  image: z
    .string()
    .max(200_000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
});

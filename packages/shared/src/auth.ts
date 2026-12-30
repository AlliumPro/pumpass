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

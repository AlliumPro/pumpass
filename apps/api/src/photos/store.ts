import { del, get, put } from '@vercel/blob';

/** Приватное хранилище файлов. В тестах подменяется картой в памяти. */
export type PhotoStore = {
  put: (path: string, data: ArrayBuffer, contentType: string) => Promise<void>;
  get: (path: string) => Promise<ReadableStream | null>;
  del: (path: string) => Promise<void>;
};

/** `null`, если хранилище не настроено. */
export function blobStore(env: Record<string, string | undefined>): PhotoStore | null {
  // Локально вход по токену. На Vercel токена нет: там ID хранилища и OIDC, который SDK берёт сам.
  const token = env.BLOB_READ_WRITE_TOKEN;
  const storeId = env.BLOB_STORE_ID ?? env.BLOB_READ_WRITE_TOKEN_STORE_ID;
  if (!token && !storeId) return null;
  const auth = token ? { token } : { storeId };

  return {
    put: async (path, data, contentType) => {
      await put(path, data, { ...auth, access: 'private', contentType });
    },
    get: async (path) => {
      const result = await get(path, { ...auth, access: 'private' });
      return result?.statusCode === 200 ? result.stream : null;
    },
    del: async (path) => {
      await del(path, auth);
    },
  };
}

import { createApp } from '../server.ts';

let cachedHandler: Awaited<ReturnType<typeof createApp>> | null = null;

export default async function handler(req: unknown, res: unknown) {
  if (!cachedHandler) {
    cachedHandler = await createApp();
  }
  return cachedHandler(req as never, res as never);
}

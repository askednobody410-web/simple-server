import { timingSafeEqual } from 'node:crypto';
import { fireAll } from '../src/store.js';

function authed(req: Request): boolean {
  const secret = process.env.OWNER_SECRET;
  if (!secret) return false;
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  const a = Buffer.from(token);
  const b = Buffer.from(secret.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    if (!authed(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { event, args, ownerHash } = await req.json() as {
      event?: string;
      args?: Record<string, unknown>;
      ownerHash?: string;
    };
    if (!event) return Response.json({ error: 'Missing event' }, { status: 400 });

    const queued = fireAll(event, args ?? {}, ownerHash);
    return Response.json({ ok: true, queued });
  },
};

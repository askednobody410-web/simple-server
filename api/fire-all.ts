import { timingSafeEqual } from 'node:crypto';
import { fireAllClients } from '../src/store.js';

function normalizeSecret(value: string): string {
  return value.trim().toLowerCase();
}

function isAuthorized(request: Request): boolean {
  const secret = process.env.OWNER_SECRET;
  if (!secret || !secret.trim()) {
    return false;
  }

  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) {
    return false;
  }

  const a = Buffer.from(normalizeSecret(token), 'utf8');
  const b = Buffer.from(normalizeSecret(secret), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    if (!isAuthorized(request)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Body must be an object' }, { status: 400 });
    }

    const { event, args, ownerHwid } = body as {
      event?: unknown;
      args?: unknown;
      ownerHwid?: unknown;
    };

    if (typeof event !== 'string' || !event.trim()) {
      return Response.json({ error: 'Missing event name' }, { status: 400 });
    }

    const safeArgs =
      args && typeof args === 'object' && !Array.isArray(args)
        ? (args as Record<string, unknown>)
        : {};

    const headerOwnerHwid = request.headers.get('x-owner-hwid')?.trim() || '';
    const bodyOwnerHwid = typeof ownerHwid === 'string' ? ownerHwid.trim() : '';
    const excludedHwid = bodyOwnerHwid || headerOwnerHwid || undefined;

    const result = fireAllClients(event.trim(), safeArgs, excludedHwid);
    return Response.json({ ok: true, ...result });
  },
};

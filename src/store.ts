import { createHash, randomBytes } from 'node:crypto';

export interface Command {
  id: string;
  event: string;
  args: Record<string, unknown>;
}

const g = globalThis as typeof globalThis & {
  __ipHashes?: Map<string, string>;
  __queues?: Map<string, Command[]>;
};

const ipHashes = (g.__ipHashes ??= new Map<string, string>());
const queues = (g.__queues ??= new Map<string, Command[]>());

export function getIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export function getHash(ip: string): string {
  const existing = ipHashes.get(ip);
  if (existing) {
    if (!queues.has(existing)) queues.set(existing, []);
    return existing;
  }

  const salt = randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(`${salt}:${ip}`).digest('hex');
  ipHashes.set(ip, hash);
  if (!queues.has(hash)) queues.set(hash, []);
  return hash;
}

export function fireAll(event: string, args: Record<string, unknown>, ownerHash?: string): number {
  const cmd: Command = { id: crypto.randomUUID(), event, args };
  let count = 0;

  for (const [hash, list] of queues) {
    if (ownerHash && hash === ownerHash) continue;
    list.push(cmd);
    count++;
  }

  return count;
}

export function pollQueue(hash: string): Command[] {
  const list = queues.get(hash) ?? [];
  queues.set(hash, []);
  return list;
}

import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface Command {
  id: string;
  event: string;
  args: Record<string, unknown>;
}

const dbPath = resolve(process.env.DB_PATH || 'data/app.db');
mkdirSync(dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    ip TEXT PRIMARY KEY,
    hash TEXT NOT NULL
  )
`);

const selectHash = db.prepare('SELECT hash FROM clients WHERE ip = ?');
const insertHash = db.prepare('INSERT OR IGNORE INTO clients (ip, hash) VALUES (?, ?)');

const queues = new Map<string, Command[]>();

export function getIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export function getHash(ip: string): string {
  const row = selectHash.get(ip) as { hash: string } | undefined;
  if (row) return row.hash;

  const salt = randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(`${salt}:${ip}`).digest('hex');
  insertHash.run(ip, hash);

  const created = selectHash.get(ip) as { hash: string } | undefined;
  const finalHash = created?.hash ?? hash;
  if (!queues.has(finalHash)) queues.set(finalHash, []);
  return finalHash;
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

import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = resolve(process.env.HWID_DB_PATH || 'data/hwids.db');
mkdirSync(dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS ip_hwids (
    ip TEXT PRIMARY KEY,
    salt TEXT NOT NULL,
    hwid TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);

const selectByIp = db.prepare('SELECT hwid FROM ip_hwids WHERE ip = ?');
const insertByIp = db.prepare(
  'INSERT OR IGNORE INTO ip_hwids (ip, salt, hwid, created_at) VALUES (?, ?, ?, ?)',
);

function hashIpWithSalt(ip: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export function getOrCreateHwid(ip: string): string {
  const cleanIp = ip.trim() || 'unknown';
  const existing = selectByIp.get(cleanIp) as { hwid: string } | undefined;
  if (existing?.hwid) {
    return existing.hwid;
  }

  const salt = randomBytes(32).toString('hex');
  const hwid = hashIpWithSalt(cleanIp, salt);
  insertByIp.run(cleanIp, salt, hwid, new Date().toISOString());

  const row = selectByIp.get(cleanIp) as { hwid: string } | undefined;
  return row?.hwid ?? hwid;
}

import { getOrCreateHwid } from '../src/hwid-store.js';
import { drainCommands } from '../src/store.js';
import { extractIp } from '../src/logger.js';

export default {
  async fetch(request: Request): Promise<Response> {
    const ip = extractIp(request);
    const hwid = getOrCreateHwid(ip);
    const commands = drainCommands(hwid);
    return Response.json({ ok: true, hwid, commands });
  },
};

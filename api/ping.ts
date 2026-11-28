import { getHash, getIp } from '../src/store.js';

export default {
  async fetch(req: Request): Promise<Response> {
    const ip = getIp(req);
    const hash = getHash(ip);
    console.log(JSON.stringify({ time: new Date().toISOString(), path: new URL(req.url).pathname, hash }));
    return Response.json({ ok: true, hash });
  },
};

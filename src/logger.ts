import { getOrCreateHwid } from './hwid-store.js';
import { registerClient } from './store.js';

export interface ClientLogRecord {
  timestamp: string;
  request: {
    method: string;
    endpoint: string;
    query: Record<string, string>;
    body: Record<string, unknown> | string | null;
  };
  client: {
    ip: string;
    hwid: string;
    country: string;
    userAgent: string;
  };
  response: {
    ok: boolean;
    endpoint: string;
    ip: string;
    hwid: string;
  };
}

function parseJsonObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) {
      return first;
    }
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function handleTrackedRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawBody =
    request.method !== 'GET' && request.method !== 'HEAD'
      ? await request.text()
      : null;
  const parsedBody = parseJsonObject(rawBody);
  const ip = extractIp(request);
  const hwid = getOrCreateHwid(ip);
  registerClient(hwid);

  const responsePayload = {
    ok: true,
    endpoint: url.pathname,
    ip,
    hwid,
  };

  const record: ClientLogRecord = {
    timestamp: new Date().toISOString(),
    request: {
      method: request.method,
      endpoint: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      body: parsedBody ?? rawBody,
    },
    client: {
      ip,
      hwid,
      country: request.headers.get('x-vercel-ip-country') ?? 'unknown',
      userAgent: request.headers.get('user-agent') ?? 'unknown',
    },
    response: responsePayload,
  };

  console.log(JSON.stringify(record));

  return Response.json(responsePayload);
}

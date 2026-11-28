export interface OutboundCommand {
  id: string;
  event: string;
  args: Record<string, unknown>;
  createdAt: string;
}

const globalForStore = globalThis as typeof globalThis & {
  __clientQueues?: Map<string, OutboundCommand[]>;
  __knownHwids?: Set<string>;
};

const clientQueues = (globalForStore.__clientQueues ??= new Map());
const knownHwids = (globalForStore.__knownHwids ??= new Set());

export function registerClient(hwid: string): void {
  if (hwid && hwid !== 'unknown') {
    knownHwids.add(hwid);
    if (!clientQueues.has(hwid)) {
      clientQueues.set(hwid, []);
    }
  }
}

export function fireAllClients(
  event: string,
  args: Record<string, unknown>,
  excludedHwid?: string,
): { id: string; queuedCount: number } {
  const id = crypto.randomUUID();
  const cmd: OutboundCommand = {
    id,
    event,
    args,
    createdAt: new Date().toISOString(),
  };

  const target = excludedHwid?.trim() || null;
  let queuedCount = 0;

  for (const hwid of knownHwids) {
    if (target && hwid === target) {
      continue;
    }
    const queue = clientQueues.get(hwid) ?? [];
    queue.push(cmd);
    clientQueues.set(hwid, queue);
    queuedCount += 1;
  }

  return { id, queuedCount };
}

export function drainCommands(hwid: string): OutboundCommand[] {
  registerClient(hwid);
  const queue = clientQueues.get(hwid) ?? [];
  clientQueues.set(hwid, []);
  return queue;
}

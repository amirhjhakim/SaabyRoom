import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomStatePayload {
  expenses: unknown[];
  inventory: unknown[];
  settlements: unknown[];
  shoppingList: unknown[];
  activities: unknown[];
  archivedMonths: string[];
  updatedAt: number;
  clientId?: string;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'room-state.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readPersistedState(): RoomStatePayload | null {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as RoomStatePayload;
    if (
      parsed &&
      Array.isArray(parsed.expenses) &&
      Array.isArray(parsed.inventory) &&
      Array.isArray(parsed.settlements) &&
      Array.isArray(parsed.shoppingList) &&
      Array.isArray(parsed.activities) &&
      Array.isArray(parsed.archivedMonths)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writePersistedState(state: RoomStatePayload): void {
  ensureDataDir();
  const tempFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state), 'utf-8');
  fs.renameSync(tempFile, STATE_FILE);
}

let cachedState: RoomStatePayload | null = readPersistedState();
const sseClients = new Set<Response>();

function broadcastState(state: RoomStatePayload): void {
  const payload = `event: sync\ndata: ${JSON.stringify(state)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Real-time room state REST endpoint
  app.get('/api/room/state', (_req: Request, res: Response) => {
    if (!cachedState) {
      res.json({ initialized: false });
      return;
    }
    res.json({ initialized: true, state: cachedState });
  });

  app.put('/api/room/state', (req: Request, res: Response) => {
    const body = req.body as Partial<RoomStatePayload> | null;
    if (
      !body ||
      !Array.isArray(body.expenses) ||
      !Array.isArray(body.inventory) ||
      !Array.isArray(body.settlements) ||
      !Array.isArray(body.shoppingList) ||
      !Array.isArray(body.activities) ||
      !Array.isArray(body.archivedMonths)
    ) {
      res.status(400).json({ error: 'Invalid room state payload' });
      return;
    }

    const incomingTimestamp =
      typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt)
        ? body.updatedAt
        : Date.now();

    const nextState: RoomStatePayload = {
      expenses: body.expenses,
      inventory: body.inventory,
      settlements: body.settlements,
      shoppingList: body.shoppingList,
      activities: body.activities,
      archivedMonths: body.archivedMonths,
      updatedAt: Math.max(incomingTimestamp, (cachedState?.updatedAt || 0) + 1),
      clientId: typeof body.clientId === 'string' ? body.clientId : undefined,
    };

    cachedState = nextState;
    writePersistedState(nextState);
    broadcastState(nextState);

    res.json({ ok: true, updatedAt: nextState.updatedAt });
  });

  // Real-time Server-Sent Events stream for instant multi-device sync
  app.get('/api/room/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    if (cachedState) {
      res.write(`event: sync\ndata: ${JSON.stringify(cachedState)}\n\n`);
    }

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hamotaghi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

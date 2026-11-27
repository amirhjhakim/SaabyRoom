import { useCallback, useEffect, useRef } from 'react';
import {
  ActivityLog,
  Expense,
  InventoryItem,
  Settlement,
  ShoppingItem,
} from '../types';

export interface SyncedRoomState {
  expenses: Expense[];
  inventory: InventoryItem[];
  settlements: Settlement[];
  shoppingList: ShoppingItem[];
  activities: ActivityLog[];
  archivedMonths: string[];
  updatedAt: number;
  clientId?: string;
}

const CLIENT_ID = `client-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
const PENDING_SYNC_KEY = 'hamotaghi_pending_sync_v1';
const LAST_SYNC_TS_KEY = 'hamotaghi_last_sync_ts_v1';
const CHANNEL_NAME = 'hamotaghi_room_sync_v1';

/**
 * Real-time & offline-first synchronization hook.
 * - Hydrates from server `/api/room/state` on startup (or seeds server if fresh).
 * - Subscribes to `/api/room/events` (SSE) + `BroadcastChannel` for instant updates across devices/tabs.
 * - Queues failed offline writes in `localStorage` and flushes automatically on reconnect.
 */
function getInitialSyncTimestamp(): number {
  try {
    const saved = Number(localStorage.getItem(LAST_SYNC_TS_KEY) || '0');
    return Number.isFinite(saved) ? saved : 0;
  } catch {
    return 0;
  }
}

export function useRoomSync({
  state,
  onApplyRemoteState,
}: {
  state: Omit<SyncedRoomState, 'updatedAt' | 'clientId'>;
  onApplyRemoteState: (remote: SyncedRoomState) => void;
}) {
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const lastUpdatedAtRef = useRef<number>(getInitialSyncTimestamp());

  const onApplyRef = useRef(onApplyRemoteState);
  onApplyRef.current = onApplyRemoteState;

  const isApplyingRemoteRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const pushStateToServer = useCallback(async (payload: SyncedRoomState) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(payload));
        return;
      }

      const res = await fetch('/api/room/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(payload));
        return;
      }

      const data = (await res.json()) as { updatedAt?: number };
      if (typeof data.updatedAt === 'number') {
        lastUpdatedAtRef.current = data.updatedAt;
        localStorage.setItem(LAST_SYNC_TS_KEY, String(data.updatedAt));
      }
      localStorage.removeItem(PENDING_SYNC_KEY);
    } catch {
      try {
        localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const broadcastMutation = useCallback(
    (nextState: Omit<SyncedRoomState, 'updatedAt' | 'clientId'>) => {
      const updatedAt = Math.max(Date.now(), lastUpdatedAtRef.current + 1);
      lastUpdatedAtRef.current = updatedAt;
      const payload: SyncedRoomState = {
        ...nextState,
        updatedAt,
        clientId: CLIENT_ID,
      };

      try {
        localStorage.setItem(LAST_SYNC_TS_KEY, String(updatedAt));
      } catch {
        // Ignore
      }

      try {
        channelRef.current?.postMessage(payload);
      } catch {
        // Ignore
      }

      void pushStateToServer(payload);
    },
    [pushStateToServer]
  );

  useEffect(() => {
    let active = true;

    const applyIfNewer = (remote: SyncedRoomState) => {
      if (!active || !remote) return;
      if (remote.clientId === CLIENT_ID) return;
      if (remote.updatedAt <= lastUpdatedAtRef.current) return;

      isApplyingRemoteRef.current = true;
      lastUpdatedAtRef.current = remote.updatedAt;
      try {
        localStorage.setItem(LAST_SYNC_TS_KEY, String(remote.updatedAt));
      } catch {
        // Ignore
      }
      onApplyRef.current(remote);
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 50);
    };

    // 1. Cross-tab BroadcastChannel sync
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (event: MessageEvent<SyncedRoomState>) => {
        applyIfNewer(event.data);
      };
    }

    // 2. Flush any offline pending sync or hydrate from server
    const initializeSync = async () => {
      try {
        const pendingRaw = localStorage.getItem(PENDING_SYNC_KEY);
        if (pendingRaw) {
          const pending = JSON.parse(pendingRaw) as SyncedRoomState;
          await pushStateToServer(pending);
          return;
        }

        const res = await fetch('/api/room/state');
        if (!res.ok) return;
        const data = (await res.json()) as {
          initialized?: boolean;
          state?: SyncedRoomState;
        };

        if (!active) return;

        if (data.initialized && data.state) {
          if (data.state.updatedAt > lastUpdatedAtRef.current) {
            applyIfNewer(data.state);
          }
        } else {
          // Server has no persisted state yet — seed it with current local state
          const seedPayload: SyncedRoomState = {
            ...latestStateRef.current,
            updatedAt: Math.max(Date.now(), lastUpdatedAtRef.current + 1),
            clientId: CLIENT_ID,
          };
          await pushStateToServer(seedPayload);
        }
      } catch {
        // Offline mode: continue with localStorage data seamlessly
      }
    };

    void initializeSync();

    // 3. Server-Sent Events subscription for real-time updates from other phones/devices
    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/room/events');
      eventSource.addEventListener('sync', (event) => {
        try {
          const parsed = JSON.parse((event as MessageEvent<string>).data) as SyncedRoomState;
          applyIfNewer(parsed);
        } catch {
          // Ignore malformed SSE payload
        }
      });
    }

    // 4. Online reconnect handler to flush offline queue
    const handleOnline = () => {
      try {
        const pendingRaw = localStorage.getItem(PENDING_SYNC_KEY);
        if (pendingRaw) {
          const pending = JSON.parse(pendingRaw) as SyncedRoomState;
          void pushStateToServer(pending);
        }
      } catch {
        // Ignore
      }
    };

    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      eventSource?.close();
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [pushStateToServer]);

  return { broadcastMutation };
}

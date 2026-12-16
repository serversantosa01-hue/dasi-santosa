import { useCallback, useEffect, useRef, useState } from 'react';
import type { PpdbmCounterStatus, PpdbmQueueAnnouncement } from '../types/school';

export interface PublicQueueSnapshot {
  lastTicketSeq: number;
  counters: Record<number, PpdbmCounterStatus>;
  lastAnnouncement?: PpdbmQueueAnnouncement;
  waitingTickets: Array<{
    id: string;
    seq: number;
    noAntrian: string;
    namaPemohon: string;
    noPendaftaran?: string;
    status: string;
  }>;
  recentCalls: Array<{
    id: string;
    noAntrian: string;
    namaPemohon: string;
    meja: number | null;
    status: string;
    calledAt?: string;
  }>;
  waitingCount: number;
  completedCount: number;
  deskCount: number;
}

export function usePpdbmQueueRealtime(
  initialSnapshot?: PublicQueueSnapshot | null,
  onAnnouncement?: (announcement: PpdbmQueueAnnouncement) => void
) {
  const [snapshot, setSnapshot] = useState<PublicQueueSnapshot | null>(initialSnapshot || null);
  const [connected, setConnected] = useState(false);
  const lastAnnouncedIdRef = useRef<string | null>(
    initialSnapshot?.lastAnnouncement?.eventId || null
  );
  const onAnnouncementRef = useRef(onAnnouncement);
  onAnnouncementRef.current = onAnnouncement;

  useEffect(() => {
    if (initialSnapshot) {
      setSnapshot(initialSnapshot);
    }
  }, [initialSnapshot]);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch('/api/ppdbm/queue/public-state');
      if (!res.ok) return;
      const data = (await res.json()) as { publicQueue: PublicQueueSnapshot };
      if (data.publicQueue) {
        setSnapshot(data.publicQueue);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed || typeof window === 'undefined') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/ppdbm-queue`;

      try {
        ws = new WebSocket(url);
      } catch {
        setConnected(false);
        return;
      }

      ws.onopen = () => {
        if (disposed) return;
        setConnected(true);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(String(event.data || '{}')) as {
            type?: 'queue:init' | 'queue:update' | 'queue:called';
            publicQueue?: PublicQueueSnapshot;
          };
          if (!msg.publicQueue) return;
          setSnapshot(msg.publicQueue);
          const ann = msg.publicQueue.lastAnnouncement;
          if (
            msg.type === 'queue:called' &&
            ann?.eventId &&
            ann.eventId !== lastAnnouncedIdRef.current
          ) {
            lastAnnouncedIdRef.current = ann.eventId;
            onAnnouncementRef.current?.(ann);
          } else if (msg.type === 'queue:init' && ann?.eventId && !lastAnnouncedIdRef.current) {
            lastAnnouncedIdRef.current = ann.eventId;
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnected(false);
        reconnectTimer = window.setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  return { snapshot, connected, setSnapshot, refreshSnapshot: fetchLatest };
}

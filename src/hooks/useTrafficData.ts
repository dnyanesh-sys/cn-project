import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppSettings,
  CaptureMode,
  CaptureStatus,
  NetworkInterfaceInfo,
  PacketsQueryState,
  PacketsResponse,
  TrafficStatistics,
} from '../types/network';
import { buildApiUrl } from '../utils/format';

const SETTINGS_KEY = 'nta_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  backendUrl: '',
  maxPackets: 5000,
  autoRefresh: true,
};

const EMPTY_STATS: TrafficStatistics = {
  total_packets: 0,
  tcp_packets: 0,
  udp_packets: 0,
  icmp_packets: 0,
  other_packets: 0,
  total_bytes: 0,
  average_packet_size: 0,
  incoming_packets: 0,
  incoming_bytes: 0,
  outgoing_packets: 0,
  outgoing_bytes: 0,
  internal_packets: 0,
  internal_bytes: 0,
  unique_source_ips: 0,
  unique_destination_ips: 0,
  protocol_distribution: [],
  size_distribution: [
    { range: '0–64 B', count: 0 },
    { range: '65–128 B', count: 0 },
    { range: '129–256 B', count: 0 },
    { range: '257–512 B', count: 0 },
    { range: '513–1024 B', count: 0 },
    { range: '1025–1500 B', count: 0 },
    { range: '>1500 B', count: 0 },
  ],
  top_source_ips: [],
  top_destination_ips: [],
  timeline: [],
  note: 'Values reflect observed packet header metadata, not measured ISP internet speed.',
};

const EMPTY_PACKETS: PacketsResponse = {
  packets: [],
  total: 0,
  page: 1,
  page_size: 25,
  total_pages: 1,
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      backendUrl: typeof parsed.backendUrl === 'string' ? parsed.backendUrl : '',
      maxPackets:
        typeof parsed.maxPackets === 'number' && Number.isFinite(parsed.maxPackets)
          ? Math.max(100, Math.min(50000, parsed.maxPackets))
          : 5000,
      autoRefresh: typeof parsed.autoRefresh === 'boolean' ? parsed.autoRefresh : true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function parseFilenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = header.match(/filename="?([^";\n]+)"?/i);
  return match?.[1] ? match[1] : fallback;
}

export function useTrafficData() {
  const [settings, setSettingsState] = useState<AppSettings>(loadInitialSettings);
  const [interfaces, setInterfaces] = useState<NetworkInterfaceInfo[]>([]);
  const [selectedInterface, setSelectedInterface] = useState<string>('');
  const [mode, setMode] = useState<CaptureMode>('live');
  const [status, setStatus] = useState<CaptureStatus | null>(null);
  const [stats, setStats] = useState<TrafficStatistics>(EMPTY_STATS);
  const [packetsPage, setPacketsPage] = useState<PacketsResponse>(EMPTY_PACKETS);
  const [query, setQuery] = useState<PacketsQueryState>({
    search: '',
    protocol: 'ALL',
    sortBy: 'id',
    sortDir: 'desc',
    page: 1,
    pageSize: 25,
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [connected, setConnected] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const queryRef = useRef(query);
  queryRef.current = query;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const api = useCallback(
    (path: string) => buildApiUrl(settingsRef.current.backendUrl, path),
    [],
  );

  const fetchPackets = useCallback(
    async (override?: Partial<PacketsQueryState>) => {
      const q = { ...queryRef.current, ...override };
      const params = new URLSearchParams({
        search: q.search,
        protocol: q.protocol,
        sortBy: q.sortBy,
        sortDir: q.sortDir,
        page: String(q.page),
        pageSize: String(q.pageSize),
      });
      const res = await fetch(api(`/api/packets?${params.toString()}`));
      if (!res.ok) throw new Error(`Failed to fetch packets (${res.status})`);
      const data = (await res.json()) as PacketsResponse;
      setPacketsPage(data);
    },
    [api],
  );

  const fetchSnapshot = useCallback(async () => {
    try {
      const [ifaceRes, statusRes, statsRes] = await Promise.all([
        fetch(api('/api/interfaces')),
        fetch(api('/api/status')),
        fetch(api('/api/statistics')),
      ]);

      if (!ifaceRes.ok || !statusRes.ok || !statsRes.ok) {
        throw new Error('Backend API returned an error response.');
      }

      const ifaceData = (await ifaceRes.json()) as { interfaces: NetworkInterfaceInfo[] };
      const statusData = (await statusRes.json()) as CaptureStatus;
      const statsData = (await statsRes.json()) as TrafficStatistics;

      setInterfaces(ifaceData.interfaces || []);
      setSelectedInterface((prev) =>
        prev && (ifaceData.interfaces || []).some((i) => i.id === prev)
          ? prev
          : ifaceData.interfaces?.[0]?.id || '',
      );
      setStatus(statusData);
      setStats(statsData);
      setConnected(true);
      setError((prev) =>
        prev && prev.startsWith('Unable to reach backend API:') ? null : prev,
      );
      await fetchPackets();
    } catch (err) {
      setConnected(false);
      setError(
        err instanceof Error
          ? `Unable to reach backend API: ${err.message}`
          : 'Unable to reach backend API.',
      );
    } finally {
      setLoading(false);
    }
  }, [api, fetchPackets]);

  // Initial load & re-connect when backend URL changes
  useEffect(() => {
    setLoading(true);
    setError(null);
    void fetchSnapshot();
  }, [settings.backendUrl, fetchSnapshot]);

  // Refetch packets when table query changes
  useEffect(() => {
    if (!connected) return;
    void fetchPackets(query).catch(() => {
      // handled on snapshot poll
    });
  }, [query, connected, fetchPackets]);

  // Real-time stream (SSE works for both Express preview and Python Flask backend) + poll fallback
  useEffect(() => {
    let eventSource: EventSource | null = null;
    let packetDebounce: number | null = null;

    const schedulePacketRefresh = () => {
      if (!settingsRef.current.autoRefresh || packetDebounce !== null) return;
      packetDebounce = window.setTimeout(() => {
        packetDebounce = null;
        void fetchPackets().catch(() => undefined);
      }, 300);
    };

    if (typeof EventSource !== 'undefined') {
      const streamUrl = buildApiUrl(settings.backendUrl, '/api/stream');
      eventSource = new EventSource(streamUrl);
      eventSource.onopen = () => setConnected(true);
      eventSource.onerror = () => setConnected(false);

      eventSource.addEventListener('capture_status', (event) => {
        try {
          setStatus(JSON.parse((event as MessageEvent).data) as CaptureStatus);
        } catch {
          // ignore malformed payload
        }
      });
      eventSource.addEventListener('stats_update', (event) => {
        try {
          setStats(JSON.parse((event as MessageEvent).data) as TrafficStatistics);
        } catch {
          // ignore malformed payload
        }
      });
      eventSource.addEventListener('packet_captured', () => {
        schedulePacketRefresh();
      });
      eventSource.addEventListener('capture_error', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as { message?: string };
          if (payload.message) setError(payload.message);
        } catch {
          // ignore
        }
      });
    }

    const pollInterval = window.setInterval(() => {
      if (!settingsRef.current.autoRefresh) return;
      if (!eventSource || eventSource.readyState !== EventSource.OPEN) {
        void fetchSnapshot();
      }
    }, 2000);

    return () => {
      if (eventSource) eventSource.close();
      if (packetDebounce !== null) window.clearTimeout(packetDebounce);
      window.clearInterval(pollInterval);
    };
  }, [settings.backendUrl, fetchPackets, fetchSnapshot]);

  const startCapture = useCallback(
    async (overrideMode?: CaptureMode) => {
      const targetMode = overrideMode || mode;
      setActionLoading(true);
      setError(null);
      try {
        const res = await fetch(api('/api/capture/start'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            interface: selectedInterface || undefined,
            mode: targetMode,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          status?: CaptureStatus;
        };
        if (!res.ok || data.ok === false) {
          setError(data.error || 'Failed to start packet capture.');
          return false;
        }
        if (overrideMode) setMode(overrideMode);
        if (data.status) setStatus(data.status);
        await fetchSnapshot();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to start capture.');
        return false;
      } finally {
        setActionLoading(false);
      }
    },
    [api, mode, selectedInterface, fetchSnapshot],
  );

  const stopCapture = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await fetch(api('/api/capture/stop'), { method: 'POST' });
      const data = (await res.json()) as { status?: CaptureStatus };
      if (data.status) setStatus(data.status);
      await fetchSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop capture.');
    } finally {
      setActionLoading(false);
    }
  }, [api, fetchSnapshot]);

  const clearPackets = useCallback(async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(api('/api/packets/clear'), { method: 'POST' });
      if (!res.ok) throw new Error('Failed to clear packet history.');
      setQuery((prev) => ({ ...prev, page: 1 }));
      setStats(EMPTY_STATS);
      setPacketsPage(EMPTY_PACKETS);
      await fetchSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear history.');
    } finally {
      setActionLoading(false);
    }
  }, [api, fetchSnapshot]);

  const updateSettings = useCallback(
    async (next: Partial<AppSettings>): Promise<{ ok: boolean; error?: string }> => {
      const merged: AppSettings = { ...settingsRef.current, ...next };
      setSettingsState(merged);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage quota issues
      }
      if (typeof next.maxPackets === 'number') {
        try {
          const res = await fetch(buildApiUrl(merged.backendUrl, '/api/settings'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ maxPackets: merged.maxPackets }),
          });
          if (!res.ok) {
            return { ok: false, error: `Backend rejected settings (${res.status}).` };
          }
        } catch {
          return {
            ok: false,
            error: 'Saved locally, but could not sync max packets with backend.',
          };
        }
      }
      return { ok: true };
    },
    [],
  );

  const testConnection = useCallback(
    async (candidateUrl: string): Promise<{ ok: boolean; message: string }> => {
      const started = performance.now();
      try {
        const res = await fetch(buildApiUrl(candidateUrl, '/api/health'));
        if (!res.ok) {
          return { ok: false, message: `Server returned HTTP ${res.status}.` };
        }
        const data = (await res.json()) as { service?: string };
        const ms = Math.round(performance.now() - started);
        return {
          ok: true,
          message: `Connected to ${data.service || 'backend'} (${ms} ms).`,
        };
      } catch {
        return {
          ok: false,
          message:
            'Could not reach server. Verify python backend/app.py is running and CORS is allowed.',
        };
      }
    },
    [],
  );

  const exportReport = useCallback(
    async (
      reportType: 'packets' | 'protocols' | 'ips' | 'summary',
    ): Promise<{ ok: boolean; filename?: string; error?: string }> => {
      try {
        const res = await fetch(api(`/api/export/${reportType}`));
        if (!res.ok) {
          const message = `Export failed (HTTP ${res.status}).`;
          setError(message);
          return { ok: false, error: message };
        }
        const blob = await res.blob();
        const filename = parseFilenameFromDisposition(
          res.headers.get('Content-Disposition'),
          `${reportType}_report.csv`,
        );
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        return { ok: true, filename };
      } catch (err) {
        const message =
          err instanceof Error ? `Export failed: ${err.message}` : 'Export failed.';
        setError(message);
        return { ok: false, error: message };
      }
    },
    [api],
  );

  const downloadBackendBundle = useCallback(() => {
    const link = document.createElement('a');
    link.href = '/api/bundle/backend';
    link.download = 'network-traffic-analyzer-python-backend.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  return {
    settings,
    updateSettings,
    testConnection,
    interfaces,
    selectedInterface,
    setSelectedInterface,
    mode,
    setMode,
    status,
    stats,
    packetsPage,
    query,
    setQuery,
    loading,
    actionLoading,
    connected,
    error,
    setError,
    refresh: fetchSnapshot,
    startCapture,
    stopCapture,
    clearPackets,
    exportReport,
    downloadBackendBundle,
  };
}

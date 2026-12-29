import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Play,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type {
  CaptureMode,
  CaptureStatus,
  NetworkInterfaceInfo,
  PacketsQueryState,
  PacketsResponse,
  ProtocolFilter,
} from '../types/network';
import { getProtocolTextClass } from '../utils/format';
import { EmptyState } from './EmptyState';

interface LiveMonitoringViewProps {
  interfaces: NetworkInterfaceInfo[];
  selectedInterface: string;
  onSelectInterface: (id: string) => void;
  mode: CaptureMode;
  onChangeMode: (mode: CaptureMode) => void;
  status: CaptureStatus | null;
  autoRefresh: boolean;
  packetsPage: PacketsResponse;
  query: PacketsQueryState;
  onChangeQuery: Dispatch<SetStateAction<PacketsQueryState>>;
  onStartCapture: (overrideMode?: CaptureMode) => void;
  onStopCapture: () => void;
  onClearPackets: () => void;
  onRefresh: () => void;
  actionLoading: boolean;
}

const PROTOCOL_FILTERS: ProtocolFilter[] = [
  'ALL',
  'TCP',
  'UDP',
  'ICMP',
  'DNS',
  'ARP',
  'HTTP',
  'HTTPS',
  'Other',
];

export function LiveMonitoringView({
  interfaces,
  selectedInterface,
  onSelectInterface,
  mode,
  onChangeMode,
  status,
  autoRefresh,
  packetsPage,
  query,
  onChangeQuery,
  onStartCapture,
  onStopCapture,
  onClearPackets,
  onRefresh,
  actionLoading,
}: LiveMonitoringViewProps) {
  const isCapturing = Boolean(status?.is_capturing);
  const isPythonLiveBackend = status?.diagnostics?.runtime === 'python-flask-scapy';

  const toggleSort = (column: 'id' | 'timestamp' | 'size') => {
    onChangeQuery((prev) => ({
      ...prev,
      sortBy: column,
      sortDir: prev.sortBy === column && prev.sortDir === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const renderSortIcon = (column: 'id' | 'timestamp' | 'size') => {
    if (query.sortBy !== column) return <ArrowUpDown className="h-3 w-3 text-slate-500" />;
    return query.sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-sky-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-sky-400" />
    );
  };

  return (
    <div className="space-y-5">
      {/* Capture Controls */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
            {/* Interface selector */}
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Network Interface</span>
              <select
                value={selectedInterface}
                onChange={(e) => onSelectInterface(e.target.value)}
                disabled={isCapturing}
                className="w-full rounded-lg border border-slate-700/90 bg-[#060C18] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
              >
                {interfaces.length === 0 ? (
                  <option value="">No interfaces detected</option>
                ) : (
                  interfaces.map((iface) => (
                    <option key={iface.id} value={iface.id}>
                      {iface.description} — {iface.ip}
                    </option>
                  ))
                )}
              </select>
            </label>

            {/* Mode selector */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-400">Capture Mode</span>
              <div className="inline-flex w-full rounded-lg border border-slate-800 bg-[#060C18] p-1">
                <button
                  type="button"
                  disabled={isCapturing}
                  onClick={() => onChangeMode('live')}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${
                    mode === 'live'
                      ? 'bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Live (Scapy)
                </button>
                <button
                  type="button"
                  disabled={isCapturing || isPythonLiveBackend}
                  title={
                    isPythonLiveBackend
                      ? 'Python Flask backend supports authorized Live (Scapy) capture only.'
                      : 'Simulate packet headers to preview the dashboard'
                  }
                  onClick={() => onChangeMode('demo')}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 ${
                    mode === 'demo' && !isPythonLiveBackend
                      ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-inset ring-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Demo Simulation
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isCapturing ? (
              <button
                type="button"
                onClick={onStopCapture}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Stop Capture
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartCapture(isPythonLiveBackend ? 'live' : mode)}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Start Capture
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClearPackets}
              disabled={actionLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-60 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear History
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/80 bg-[#0B1426] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query.search}
            onChange={(e) =>
              onChangeQuery((prev) => ({ ...prev, search: e.target.value, page: 1 }))
            }
            placeholder="Search by source or destination IP..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#060C18] py-2 pl-9 pr-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          {query.search ? (
            <button
              type="button"
              onClick={() => onChangeQuery((prev) => ({ ...prev, search: '', page: 1 }))}
              aria-label="Clear IP search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by protocol">
          {PROTOCOL_FILTERS.map((proto) => {
            const active = query.protocol === proto;
            return (
              <button
                key={proto}
                type="button"
                onClick={() =>
                  onChangeQuery((prev) => ({ ...prev, protocol: proto, page: 1 }))
                }
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 ring-1 ring-inset ring-sky-500/35'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                {proto === 'ALL' ? 'All' : proto}
              </button>
            );
          })}
        </div>
      </div>

      {/* Packet Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0B1426]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-5 py-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Showing{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {packetsPage.packets.length}
              </span>{' '}
              of{' '}
              <span className="font-mono tabular-nums text-slate-200">{packetsPage.total}</span>{' '}
              matching packets
            </span>
            {!autoRefresh ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Auto-refresh paused</span>
              </>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <span>Rows per page</span>
            <select
              value={query.pageSize}
              onChange={(e) =>
                onChangeQuery((prev) => ({
                  ...prev,
                  pageSize: Number(e.target.value),
                  page: 1,
                }))
              }
              className="rounded border border-slate-700 bg-[#060C18] px-2 py-1 font-mono text-[11px] text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>

        {packetsPage.packets.length === 0 ? (
          <div className="p-6">
            <EmptyState
              compact
              title={
                query.search || query.protocol !== 'ALL'
                  ? 'No packets match your current filter'
                  : 'No packet records available'
              }
              description={
                query.search || query.protocol !== 'ALL'
                  ? 'Try clearing the IP search query or switching the protocol filter back to All.'
                  : 'Select an authorized interface and start capture. In this hosted preview, switch to Demo Simulation to test live table streaming.'
              }
              action={
                query.search || query.protocol !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeQuery((prev) => ({
                        ...prev,
                        search: '',
                        protocol: 'ALL',
                        page: 1,
                      }))
                    }
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Reset Filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartCapture('demo')}
                    disabled={actionLoading}
                    className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                  >
                    Run Demo Simulation
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="border-b border-slate-800/80 bg-[#080F1D] text-[11px] font-medium text-slate-400">
                <tr>
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('id')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-100 whitespace-nowrap"
                    >
                      Packet Number {renderSortIcon('id')}
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('timestamp')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-100 whitespace-nowrap"
                    >
                      Time {renderSortIcon('timestamp')}
                    </button>
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Source IP</th>
                  <th className="px-3 py-3 whitespace-nowrap">Destination IP</th>
                  <th className="px-3 py-3 whitespace-nowrap">Protocol</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Source Port</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Destination Port</th>
                  <th className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('size')}
                      className="inline-flex items-center gap-1.5 hover:text-slate-100 whitespace-nowrap"
                    >
                      Packet Size {renderSortIcon('size')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 font-mono tabular-nums">
                {packetsPage.packets.map((pkt) => (
                  <tr key={pkt.id} className="h-10 hover:bg-slate-800/35">
                    <td className="px-5 py-2 text-slate-300">{pkt.id}</td>
                    <td className="px-3 py-2 text-slate-400">{pkt.time}</td>
                    <td className="px-3 py-2 text-slate-100">{pkt.source_ip}</td>
                    <td className="px-3 py-2 text-slate-100">{pkt.destination_ip}</td>
                    <td className={`px-3 py-2 font-medium ${getProtocolTextClass(pkt.protocol)}`}>
                      {pkt.protocol}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-400">
                      {pkt.source_port ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-400">
                      {pkt.destination_port ?? '—'}
                    </td>
                    <td className="px-5 py-2 text-right text-slate-200">{pkt.size} B</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex items-center justify-between border-t border-slate-800/80 px-5 py-3 text-xs text-slate-400">
          <span className="font-mono tabular-nums">
            Page {packetsPage.page} of {packetsPage.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={packetsPage.page <= 1}
              onClick={() =>
                onChangeQuery((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
              }
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={packetsPage.page >= packetsPage.total_pages}
              onClick={() =>
                onChangeQuery((prev) => ({
                  ...prev,
                  page: Math.min(packetsPage.total_pages, prev.page + 1),
                }))
              }
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

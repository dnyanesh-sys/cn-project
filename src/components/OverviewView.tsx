import {
  ArrowDownLeft,
  ArrowUpRight,
  Layers,
  Play,
  Square,
  Download,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CaptureMode,
  CaptureStatus,
  NavSection,
  PacketRecord,
  TrafficStatistics,
} from '../types/network';
import {
  formatBytes,
  formatNumber,
  getProtocolColor,
  getProtocolTextClass,
} from '../utils/format';
import { EmptyState } from './EmptyState';

interface OverviewViewProps {
  stats: TrafficStatistics;
  status: CaptureStatus | null;
  selectedInterface: string;
  recentPackets: PacketRecord[];
  mode: CaptureMode;
  onStartCapture: (overrideMode?: CaptureMode) => void;
  onStopCapture: () => void;
  onNavigate: (section: NavSection) => void;
  onDownloadBackend: () => void;
  actionLoading: boolean;
}

export function OverviewView({
  stats,
  status,
  selectedInterface,
  recentPackets,
  mode,
  onStartCapture,
  onStopCapture,
  onNavigate,
  onDownloadBackend,
  actionLoading,
}: OverviewViewProps) {
  const isCapturing = Boolean(status?.is_capturing);
  const canLive = Boolean(status?.diagnostics?.can_capture_live);
  const activeInterfaceLabel = status?.interface || selectedInterface || 'No interface selected';

  const cards = [
    {
      label: 'Total Packets Captured',
      value: formatNumber(stats.total_packets),
      sub: stats.total_packets === 0 ? 'Waiting for capture' : `Avg ${stats.average_packet_size} B / pkt`,
    },
    {
      label: 'TCP Packets',
      value: formatNumber(stats.tcp_packets),
      sub: stats.total_packets
        ? `${((stats.tcp_packets / stats.total_packets) * 100).toFixed(1)}% of total`
        : '0.0% of total',
    },
    {
      label: 'UDP Packets',
      value: formatNumber(stats.udp_packets),
      sub: stats.total_packets
        ? `${((stats.udp_packets / stats.total_packets) * 100).toFixed(1)}% of total`
        : '0.0% of total',
    },
    {
      label: 'ICMP Packets',
      value: formatNumber(stats.icmp_packets),
      sub: stats.total_packets
        ? `${((stats.icmp_packets / stats.total_packets) * 100).toFixed(1)}% of total`
        : '0.0% of total',
    },
    {
      label: 'Other Packets',
      value: formatNumber(stats.other_packets),
      sub: 'ARP and other headers',
    },
    {
      label: 'Total Data Transferred',
      value: formatBytes(stats.total_bytes),
      sub: 'Observed metadata volume',
    },
    {
      label: 'Incoming Traffic',
      value: formatNumber(stats.incoming_packets),
      sub: formatBytes(stats.incoming_bytes),
      icon: ArrowDownLeft,
    },
    {
      label: 'Outgoing Traffic',
      value: formatNumber(stats.outgoing_packets),
      sub: formatBytes(stats.outgoing_bytes),
      icon: ArrowUpRight,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Capture Environment Summary */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-800/80 bg-[#0B1426] p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{mode === 'live' ? 'Live Capture Mode' : 'Demo Simulation Mode'}</span>
            <span aria-hidden="true">·</span>
            <span>{activeInterfaceLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{isCapturing ? 'Active stream' : 'Standby'}</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-100">
            {mode === 'live'
              ? canLive
                ? 'Authorized live capture ready'
                : 'Live packet capture requires Python + Scapy on your machine'
              : 'Simulation mode active for dashboard preview'}
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-400">
            {mode === 'live' && !canLive
              ? 'Live mode strictly reports real packet counts (0 when unavailable) and never mixes mock data. Download the complete Windows 10 Python backend or start Demo Mode to explore charts, filters, and CSV exports.'
              : 'Header metadata only is analyzed — TCP, UDP, ICMP, DNS, ARP, HTTP, and HTTPS — without capturing packet payloads, passwords, or private contents.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isCapturing ? (
            <button
              type="button"
              onClick={onStopCapture}
              disabled={actionLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Stop Capture
            </button>
          ) : canLive ? (
            <button
              type="button"
              onClick={() => onStartCapture('live')}
              disabled={actionLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Start Live Capture
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onStartCapture('demo')}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Run Demo Mode
              </button>
              <button
                type="button"
                onClick={onDownloadBackend}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Python Backend
              </button>
            </>
          )}
        </div>
      </div>

      {/* 8 Statistic Cards */}
      <section aria-label="Traffic overview metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5 transition-colors hover:border-slate-700/80"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-400">
                  <span className="truncate">{card.label}</span>
                  {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" /> : null}
                </div>
                <div className="mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-50">
                  {card.value}
                </div>
                <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                  {card.sub}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      {stats.total_packets === 0 ? (
        <EmptyState
          title="No packets captured yet"
          description={
            canLive
              ? 'Click Start Live Capture to begin monitoring packet header metadata on the selected authorized interface.'
              : 'Start an authorized live capture using your Windows 10 Python Flask + Scapy backend, or launch Demo Mode to inspect live packet streaming, protocol charts, IP rankings, and CSV reports.'
          }
          action={
            <>
              <button
                type="button"
                onClick={() => onStartCapture(canLive ? 'live' : 'demo')}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {canLive ? 'Start Live Capture' : 'Start Demo Preview'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                Windows 10 Setup Guide
              </button>
            </>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {/* Traffic Over Time */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Traffic Over Time</h3>
                  <p className="text-xs text-slate-400">Observed packets per second</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {stats.timeline.length}s window
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.timeline} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="overviewPacketsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="time"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={{ stroke: '#1e293b' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#e2e8f0',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="packets"
                      name="Packets"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      fill="url(#overviewPacketsFill)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Protocol Comparison */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Protocol Mix</h3>
                  <p className="text-xs text-slate-400">Distribution by header type</p>
                </div>
                <Layers className="h-4 w-4 text-slate-500" aria-hidden="true" />
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.protocol_distribution}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {stats.protocol_distribution.map((entry) => (
                        <Cell key={entry.name} fill={getProtocolColor(entry.name)} stroke="#0b1426" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#1e293b',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#e2e8f0',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {stats.protocol_distribution.slice(0, 6).map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate text-slate-300">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{ backgroundColor: getProtocolColor(item.name) }}
                        aria-hidden="true"
                      />
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Packets Preview */}
          <div className="rounded-xl border border-slate-800/80 bg-[#0B1426]">
            <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Recent Packets</h3>
                <p className="text-xs text-slate-400">Latest observed header records</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('live')}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Open Live Table
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400">
                  <tr>
                    <th className="px-5 py-2.5">Packet #</th>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Source IP</th>
                    <th className="px-3 py-2.5">Destination IP</th>
                    <th className="px-3 py-2.5">Protocol</th>
                    <th className="px-3 py-2.5 text-right">Ports</th>
                    <th className="px-5 py-2.5 text-right">Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {recentPackets.slice(0, 6).map((pkt) => (
                    <tr key={pkt.id} className="hover:bg-slate-800/30">
                      <td className="px-5 py-2.5 text-slate-300">{pkt.id}</td>
                      <td className="px-3 py-2.5 text-slate-400">{pkt.time}</td>
                      <td className="px-3 py-2.5 text-slate-200">{pkt.source_ip}</td>
                      <td className="px-3 py-2.5 text-slate-200">{pkt.destination_ip}</td>
                      <td className={`px-3 py-2.5 font-medium ${getProtocolTextClass(pkt.protocol)}`}>
                        {pkt.protocol}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-400">
                        {pkt.source_port ?? '—'} → {pkt.destination_port ?? '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">{pkt.size} B</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { Info, Play } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CaptureMode, TrafficStatistics } from '../types/network';
import { formatBytes, formatNumber } from '../utils/format';
import { EmptyState } from './EmptyState';

interface StatisticsViewProps {
  stats: TrafficStatistics;
  onStartCapture: (overrideMode?: CaptureMode) => void;
  actionLoading: boolean;
}

export function StatisticsView({
  stats,
  onStartCapture,
  actionLoading,
}: StatisticsViewProps) {
  const tcpUdpData = [
    { name: 'TCP', packets: stats.tcp_packets },
    { name: 'UDP', packets: stats.udp_packets },
    { name: 'ICMP', packets: stats.icmp_packets },
    { name: 'Other', packets: stats.other_packets },
  ];

  const directionData = [
    { name: 'Incoming', packets: stats.incoming_packets, bytes: stats.incoming_bytes },
    { name: 'Outgoing', packets: stats.outgoing_packets, bytes: stats.outgoing_bytes },
    { name: 'Internal', packets: stats.internal_packets, bytes: stats.internal_bytes },
  ];

  if (stats.total_packets === 0) {
    return (
      <EmptyState
        title="No network statistics recorded yet"
        description="Begin capturing on an authorized interface or launch Demo Simulation Mode to compute average packet size, traffic direction totals, and throughput volume over time."
        action={
          <button
            type="button"
            onClick={() => onStartCapture('demo')}
            disabled={actionLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Run Demo Simulation
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Measurement Distinction Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-slate-100">Observed Traffic vs. Internet Speed:</strong>{' '}
          All byte totals and bytes/second graphs below measure only the packet headers observed on the selected interface during this session. They are{' '}
          <span className="text-sky-300">not</span> a measurement of your ISP bandwidth or maximum internet speed.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs text-slate-400">Total Packets</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatNumber(stats.total_packets)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs text-slate-400">Total Bytes</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatBytes(stats.total_bytes)}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {formatNumber(stats.total_bytes)} B
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs text-slate-400">Average Packet Size</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-sky-300">
            {stats.average_packet_size.toFixed(1)} B
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs text-slate-400">Incoming Packets</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatNumber(stats.incoming_packets)}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {formatBytes(stats.incoming_bytes)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs text-slate-400">Outgoing Packets</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatNumber(stats.outgoing_packets)}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {formatBytes(stats.outgoing_bytes)}
          </div>
        </div>
      </div>

      {/* Bytes Over Time */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
        <h3 className="text-sm font-semibold text-slate-100">
          Observed Data Volume Over Time (Bytes / Second)
        </h3>
        <p className="mb-4 text-xs text-slate-400">
          Total header-reported frame bytes seen per second in the active window
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stats.timeline} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="bytesVolumeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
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
                tickFormatter={(value) => formatBytes(Number(value))}
              />
              <Tooltip
                formatter={(value) => [formatBytes(Number(value)), 'Observed Bytes']}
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
                dataKey="bytes"
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#bytesVolumeFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* TCP/UDP & Direction Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-slate-100">TCP / UDP Distribution</h3>
          <p className="mb-4 text-xs text-slate-400">Comparison across transport categories</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tcpUdpData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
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
                <Bar dataKey="packets" name="Packets" fill="#38bdf8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Traffic Direction Breakdown</h3>
          <p className="mb-4 text-xs text-slate-400">Incoming vs outgoing relative to host interface</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={directionData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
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
                <Bar dataKey="packets" name="Packets" fill="#22d3ee" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

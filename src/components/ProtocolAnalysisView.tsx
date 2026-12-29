import { Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CaptureMode, TrafficStatistics } from '../types/network';
import { formatNumber, getProtocolColor, getProtocolTextClass } from '../utils/format';
import { EmptyState } from './EmptyState';

interface ProtocolAnalysisViewProps {
  stats: TrafficStatistics;
  onStartCapture: (overrideMode?: CaptureMode) => void;
  actionLoading: boolean;
}

export function ProtocolAnalysisView({
  stats,
  onStartCapture,
  actionLoading,
}: ProtocolAnalysisViewProps) {
  const transportBreakdown = [
    { name: 'TCP', count: stats.tcp_packets, color: '#38bdf8' },
    { name: 'UDP', count: stats.udp_packets, color: '#22d3ee' },
    { name: 'ICMP', count: stats.icmp_packets, color: '#f59e0b' },
    { name: 'Other', count: stats.other_packets, color: '#64748b' },
  ];

  if (stats.total_packets === 0) {
    return (
      <EmptyState
        title="No protocol distribution data yet"
        description="Capture live packets with Scapy or start Demo Simulation Mode to populate TCP, UDP, ICMP, DNS, ARP, HTTP, and HTTPS charts."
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
      {/* 4 Transport Protocol Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {transportBreakdown.map((item) => {
          const share = stats.total_packets ? (item.count / stats.total_packets) * 100 : 0;
          return (
            <div
              key={item.name}
              className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5"
            >
              <div className="text-xs font-medium text-slate-400">{item.name} Distribution</div>
              <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                {formatNumber(item.count)}
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(100, share)}%`, backgroundColor: item.color }}
                />
              </div>
              <div className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                {share.toFixed(1)}% of captured packets
              </div>
            </div>
          );
        })}
      </div>

      {/* Pie + Transport Bar */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-slate-100">Protocol Comparison Pie Chart</h3>
          <p className="mb-4 text-xs text-slate-400">
            Includes TCP, UDP, ICMP, DNS, ARP, HTTP, HTTPS, and Other
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.protocol_distribution}
                  dataKey="count"
                  nameKey="name"
                  outerRadius={96}
                  innerRadius={50}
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
                <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-slate-100">
            Packet Size Analysis (Bytes)
          </h3>
          <p className="mb-4 text-xs text-slate-400">
            Histogram of observed packet frame lengths
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.size_distribution}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="range"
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
                <Bar
                  dataKey="count"
                  name="Packets"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Traffic Over Time Multi-Protocol Line Chart */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
        <h3 className="text-sm font-semibold text-slate-100">
          Protocol Traffic Over Time
        </h3>
        <p className="mb-4 text-xs text-slate-400">
          Per-second packet counts split by TCP, UDP, ICMP, and Other
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.timeline} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line type="monotone" dataKey="tcp" name="TCP" stroke="#38bdf8" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="udp" name="UDP" stroke="#22d3ee" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="icmp" name="ICMP" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="other" name="Other" stroke="#64748b" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Breakdown Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0B1426]">
        <div className="border-b border-slate-800/80 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-100">Detailed Protocol Counts</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-[#080F1D] text-[11px] font-medium text-slate-400">
              <tr>
                <th className="px-5 py-2.5">Protocol</th>
                <th className="px-5 py-2.5 text-right">Packet Count</th>
                <th className="px-5 py-2.5 text-right">Share (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 font-mono tabular-nums">
              {stats.protocol_distribution.map((row) => (
                <tr key={row.name} className="hover:bg-slate-800/30">
                  <td className={`px-5 py-2.5 font-medium ${getProtocolTextClass(row.name)}`}>
                    {row.name}
                  </td>
                  <td className="px-5 py-2.5 text-right text-slate-200">
                    {formatNumber(row.count)}
                  </td>
                  <td className="px-5 py-2.5 text-right text-slate-400">
                    {row.percentage.toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

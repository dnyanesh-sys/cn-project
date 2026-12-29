import { Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CaptureMode, IpEntry, TrafficStatistics } from '../types/network';
import { formatBytes, formatNumber } from '../utils/format';
import { EmptyState } from './EmptyState';

interface IpAnalysisViewProps {
  stats: TrafficStatistics;
  onStartCapture: (overrideMode?: CaptureMode) => void;
  actionLoading: boolean;
}

function IpRankingCard({
  title,
  subtitle,
  entries,
  barColor,
}: {
  title: string;
  subtitle: string;
  entries: IpEntry[];
  barColor: string;
}) {
  return (
    <div className="space-y-4 rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={entries.slice(0, 8)}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
          >
            <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={{ stroke: '#1e293b' }}
              tickLine={false}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="ip"
              width={112}
              tick={{ fill: '#cbd5e1', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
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
              dataKey="packets"
              name="Packets"
              fill={barColor}
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto border-t border-slate-800/80 pt-3">
        <table className="w-full text-left text-xs">
          <thead className="text-[11px] font-medium text-slate-400">
            <tr>
              <th className="py-2 pr-3">IP Address</th>
              <th className="py-2 px-3 text-right">Packets</th>
              <th className="py-2 px-3 text-right">Volume</th>
              <th className="py-2 pl-3 text-right">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50 font-mono tabular-nums">
            {entries.map((row) => (
              <tr key={row.ip} className="hover:bg-slate-800/30">
                <td className="py-2 pr-3 text-slate-100">{row.ip}</td>
                <td className="py-2 px-3 text-right text-slate-200">{formatNumber(row.packets)}</td>
                <td className="py-2 px-3 text-right text-slate-400">{formatBytes(row.bytes)}</td>
                <td className="py-2 pl-3 text-right text-slate-400">
                  {row.percentage.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function IpAnalysisView({ stats, onStartCapture, actionLoading }: IpAnalysisViewProps) {
  if (stats.total_packets === 0) {
    return (
      <EmptyState
        title="No IP address statistics yet"
        description="Start capturing packets on an authorized interface or launch Demo Simulation Mode to inspect unique and most frequently observed IP addresses."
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs font-medium text-slate-400">Unique Source IPs</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatNumber(stats.unique_source_ips)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Observed sender addresses</div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs font-medium text-slate-400">Unique Destination IPs</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-50">
            {formatNumber(stats.unique_destination_ips)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Observed receiver addresses</div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs font-medium text-slate-400">Top Source IP</div>
          <div className="mt-2 truncate font-mono text-lg font-semibold tabular-nums text-sky-300">
            {stats.top_source_ips[0]?.ip || '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {formatNumber(stats.top_source_ips[0]?.packets || 0)} packets
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="text-xs font-medium text-slate-400">Top Destination IP</div>
          <div className="mt-2 truncate font-mono text-lg font-semibold tabular-nums text-cyan-300">
            {stats.top_destination_ips[0]?.ip || '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {formatNumber(stats.top_destination_ips[0]?.packets || 0)} packets
          </div>
        </div>
      </div>

      <p className="rounded-lg border border-slate-800/80 bg-[#0A1222] px-4 py-2.5 text-xs text-slate-400">
        Passive metadata observation only. This application does not run active port scans, WHOIS lookups, or intrusive IP geolocation.
      </p>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <IpRankingCard
          title="Most Frequently Observed Source IPs"
          subtitle="Ranked by outbound/originating packet count"
          entries={stats.top_source_ips}
          barColor="#38bdf8"
        />
        <IpRankingCard
          title="Most Frequently Observed Destination IPs"
          subtitle="Ranked by receiving packet count"
          entries={stats.top_destination_ips}
          barColor="#22d3ee"
        />
      </div>
    </div>
  );
}

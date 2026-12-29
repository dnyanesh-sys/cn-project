import {
  Activity,
  BarChart3,
  Download,
  Globe,
  LayoutDashboard,
  PieChart,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/network';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  open: boolean;
  onClose: () => void;
  isCapturing: boolean;
  captureMode: 'live' | 'demo';
  packetCount: number;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live', label: 'Live Packet Monitoring', icon: Activity },
  { id: 'protocols', label: 'Protocol Analysis', icon: PieChart },
  { id: 'ips', label: 'IP Address Analysis', icon: Globe },
  { id: 'statistics', label: 'Network Statistics', icon: BarChart3 },
  { id: 'exports', label: 'Export Reports', icon: Download },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  active,
  onSelect,
  open,
  onClose,
  isCapturing,
  captureMode,
  packetCount,
}: SidebarProps) {
  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#080F1D] transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-semibold tracking-wide text-slate-100">
                Network Analyzer
              </div>
              <div className="truncate text-[11px] text-slate-400">Packet Metadata Suite</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  isActive
                    ? 'bg-sky-500/12 text-sky-300 ring-1 ring-inset ring-sky-500/25'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer Session Summary */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Capture state</span>
              <span className="flex items-center gap-1.5 font-medium text-slate-200">
                {isCapturing ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse"
                    aria-hidden="true"
                  />
                ) : null}
                {isCapturing ? (captureMode === 'demo' ? 'Simulating' : 'Capturing') : 'Idle'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Buffered</span>
              <span className="font-mono tabular-nums text-slate-200">
                {packetCount.toLocaleString('en-US')} pkts
              </span>
            </div>
            <p className="pt-2 text-[11px] leading-relaxed text-slate-500">
              Header metadata only. No payloads or credentials are captured.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

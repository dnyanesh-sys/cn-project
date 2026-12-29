import { useState } from 'react';
import { AlertCircle, Menu, Play, Square, X } from 'lucide-react';
import { ExportReportsView } from './components/ExportReportsView';
import { IpAnalysisView } from './components/IpAnalysisView';
import { LiveMonitoringView } from './components/LiveMonitoringView';
import { OverviewView } from './components/OverviewView';
import { ProtocolAnalysisView } from './components/ProtocolAnalysisView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StatisticsView } from './components/StatisticsView';
import { useTrafficData } from './hooks/useTrafficData';
import type { NavSection } from './types/network';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'NETWORK TRAFFIC ANALYZER',
    subtitle: 'Real-Time Network Monitoring and Packet Analysis',
  },
  live: {
    title: 'Live Packet Monitoring',
    subtitle: 'Authorized interface capture, filtering, and packet header table',
  },
  protocols: {
    title: 'Protocol Analysis',
    subtitle: 'Distribution charts for TCP, UDP, ICMP, DNS, ARP, HTTP, and HTTPS',
  },
  ips: {
    title: 'IP Address Analysis',
    subtitle: 'Unique and most frequently observed source and destination addresses',
  },
  statistics: {
    title: 'Network Statistics',
    subtitle: 'Observed packet volume, averages, and traffic direction totals',
  },
  exports: {
    title: 'Export Reports',
    subtitle: 'Download CSV reports, Python backend source code, and documentation',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Backend connection, environment diagnostics, Windows 10 guide, and viva docs',
  },
};

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const data = useTrafficData();
  const isCapturing = Boolean(data.status?.is_capturing);
  const current = SECTION_META[section];

  return (
    <div className="flex min-h-screen bg-[#060C18] text-slate-100">
      <Sidebar
        active={section}
        onSelect={setSection}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCapturing={isCapturing}
        captureMode={data.status?.mode || data.mode}
        packetCount={data.stats.total_packets}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#060C18]/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800/70 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-slate-50 sm:text-lg">
                {current.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-400 sm:block">
                {current.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden text-xs text-slate-400 md:inline whitespace-nowrap">
              {isCapturing
                ? data.status?.mode === 'demo'
                  ? 'Demo active'
                  : 'Capturing live'
                : data.connected
                  ? 'Backend ready'
                  : 'Connecting'}
            </span>
            {isCapturing ? (
              <button
                type="button"
                onClick={() => void data.stopCapture()}
                disabled={data.actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Stop Capture
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void data.startCapture(data.mode)}
                disabled={data.actionLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Start Capture
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {/* Error Banner */}
          {data.error ? (
            <div
              role="alert"
              className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="leading-relaxed">
                  {data.error}
                  {!isCapturing &&
                  data.mode === 'live' &&
                  data.status?.diagnostics?.runtime !== 'python-flask-scapy' ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          data.setMode('demo');
                          void data.startCapture('demo');
                        }}
                        className="rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
                      >
                        Switch to Demo Simulation
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('settings')}
                        className="rounded-md border border-amber-400/30 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/10"
                      >
                        Open Windows 10 Setup
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => data.setError(null)}
                className="rounded p-1 text-amber-200 hover:bg-amber-500/15"
                aria-label="Dismiss alert"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {data.loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-xl border border-slate-800/70 bg-[#0B1426]"
                />
              ))}
            </div>
          ) : (
            <>
              {section === 'overview' ? (
                <OverviewView
                  stats={data.stats}
                  status={data.status}
                  selectedInterface={data.selectedInterface}
                  recentPackets={data.packetsPage.packets}
                  mode={data.mode}
                  onStartCapture={(overrideMode) => void data.startCapture(overrideMode)}
                  onStopCapture={() => void data.stopCapture()}
                  onNavigate={setSection}
                  onDownloadBackend={data.downloadBackendBundle}
                  actionLoading={data.actionLoading}
                />
              ) : null}

              {section === 'live' ? (
                <LiveMonitoringView
                  interfaces={data.interfaces}
                  selectedInterface={data.selectedInterface}
                  onSelectInterface={data.setSelectedInterface}
                  mode={data.mode}
                  onChangeMode={data.setMode}
                  status={data.status}
                  autoRefresh={data.settings.autoRefresh}
                  packetsPage={data.packetsPage}
                  query={data.query}
                  onChangeQuery={data.setQuery}
                  onStartCapture={(overrideMode) => void data.startCapture(overrideMode)}
                  onStopCapture={() => void data.stopCapture()}
                  onClearPackets={() => void data.clearPackets()}
                  onRefresh={() => void data.refresh()}
                  actionLoading={data.actionLoading}
                />
              ) : null}

              {section === 'protocols' ? (
                <ProtocolAnalysisView
                  stats={data.stats}
                  onStartCapture={(overrideMode) => void data.startCapture(overrideMode)}
                  actionLoading={data.actionLoading}
                />
              ) : null}

              {section === 'ips' ? (
                <IpAnalysisView
                  stats={data.stats}
                  onStartCapture={(overrideMode) => void data.startCapture(overrideMode)}
                  actionLoading={data.actionLoading}
                />
              ) : null}

              {section === 'statistics' ? (
                <StatisticsView
                  stats={data.stats}
                  onStartCapture={(overrideMode) => void data.startCapture(overrideMode)}
                  actionLoading={data.actionLoading}
                />
              ) : null}

              {section === 'exports' ? (
                <ExportReportsView
                  stats={data.stats}
                  onExportCsv={data.exportReport}
                  onDownloadBackend={data.downloadBackendBundle}
                />
              ) : null}

              {section === 'settings' ? (
                <SettingsView
                  settings={data.settings}
                  onUpdateSettings={data.updateSettings}
                  onTestConnection={data.testConnection}
                  status={data.status}
                  connected={data.connected}
                  onDownloadBackend={data.downloadBackendBundle}
                />
              ) : null}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ShieldAlert, XCircle } from 'lucide-react';
import type { AppSettings, CaptureStatus } from '../types/network';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => Promise<{ ok: boolean; error?: string }>;
  onTestConnection: (url: string) => Promise<{ ok: boolean; message: string }>;
  status: CaptureStatus | null;
  connected: boolean;
  onDownloadBackend: () => void;
}

type SettingsTab = 'config' | 'windows' | 'report';

export function SettingsView({
  settings,
  onUpdateSettings,
  onTestConnection,
  status,
  connected,
  onDownloadBackend,
}: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>('config');
  const [backendUrlInput, setBackendUrlInput] = useState(settings.backendUrl);
  const [maxPacketsInput, setMaxPacketsInput] = useState(String(settings.maxPackets));
  const [savedNotice, setSavedNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [docContent, setDocContent] = useState<Record<'readme' | 'report', string>>({
    readme: '',
    report: '',
  });
  const [docLoading, setDocLoading] = useState(false);

  useEffect(() => {
    setBackendUrlInput(settings.backendUrl);
    setMaxPacketsInput(String(settings.maxPackets));
  }, [settings.backendUrl, settings.maxPackets]);

  useEffect(() => {
    const loadDoc = async (key: 'readme' | 'report', label: string) => {
      setDocLoading(true);
      try {
        const res = await fetch(`/api/docs/${key}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        setDocContent((prev) => ({ ...prev, [key]: text }));
      } catch {
        setDocContent((prev) => ({ ...prev, [key]: `Could not load ${label} from server.` }));
      } finally {
        setDocLoading(false);
      }
    };
    if (tab === 'windows' && !docContent.readme) {
      void loadDoc('readme', 'README.md');
    }
    if (tab === 'report' && !docContent.report) {
      void loadDoc('report', 'ACADEMIC_REPORT.md');
    }
  }, [tab, docContent.readme, docContent.report]);

  const handleSave = async () => {
    const parsedMax = Number(maxPacketsInput);
    if (!Number.isFinite(parsedMax) || parsedMax < 100 || parsedMax > 50000) {
      setSavedNotice({ ok: false, text: 'Max packets must be between 100 and 50,000.' });
      return;
    }
    const maxPackets = Math.round(parsedMax);
    const result = await onUpdateSettings({
      backendUrl: backendUrlInput.trim(),
      maxPackets,
    });
    if (result.ok) {
      setSavedNotice({ ok: true, text: 'Settings saved.' });
      window.setTimeout(() => setSavedNotice(null), 2500);
    } else {
      setSavedNotice({ ok: false, text: result.error || 'Could not sync settings.' });
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await onTestConnection(backendUrlInput);
    setTestResult(result);
    setTesting(false);
  };

  const diag = status?.diagnostics;

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-[#0A1222] p-1">
        {[
          { id: 'config' as const, label: 'Configuration & Diagnostics' },
          { id: 'windows' as const, label: 'Windows 10 Setup Guide' },
          { id: 'report' as const, label: 'Academic Report & 30 Viva Q&A' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'config' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Backend & Buffer Settings */}
          <div className="space-y-5 rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Backend Connection</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Leave blank to use this built-in server. To connect this dashboard directly to your local Windows 10 Python Flask + Scapy backend, enter{' '}
                <code className="font-mono text-sky-300">http://127.0.0.1:5000</code>.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Backend API Base URL</span>
                <input
                  type="url"
                  value={backendUrlInput}
                  onChange={(e) => setBackendUrlInput(e.target.value)}
                  placeholder="Leave empty for built-in server, or http://127.0.0.1:5000"
                  className="w-full rounded-lg border border-slate-700 bg-[#060C18] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </label>

              {testResult ? (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    testResult.ok
                      ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              ) : null}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Max Packets Kept in Memory (100 – 50,000)
                </span>
                <input
                  type="number"
                  min={100}
                  max={50000}
                  value={maxPacketsInput}
                  onChange={(e) => setMaxPacketsInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060C18] px-3 py-2 font-mono text-xs tabular-nums text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#080F1D] px-3.5 py-3">
                <div>
                  <div className="text-xs font-medium text-slate-200">Automatic Live Updates</div>
                  <div className="text-[11px] text-slate-400">
                    Stream new packets and refresh charts automatically
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoRefresh}
                  onChange={(e) => void onUpdateSettings({ autoRefresh: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-sky-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSave()}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
              >
                Save Settings
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTest()}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                {testing ? 'Testing…' : 'Test Connection'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackendUrlInput('');
                  setTestResult(null);
                  void onUpdateSettings({ backendUrl: '' });
                }}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                Use Built-In Server
              </button>
              {savedNotice ? (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs ${
                    savedNotice.ok ? 'text-cyan-300' : 'text-rose-300'
                  }`}
                >
                  {savedNotice.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {savedNotice.text}
                </span>
              ) : null}
            </div>
          </div>

          {/* Environment Diagnostics */}
          <div className="space-y-4 rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Capture Environment Diagnostics
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Real runtime checks reported by the connected backend
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadBackend}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Python ZIP
              </button>
            </div>

            <dl className="divide-y divide-slate-800/60 text-xs">
              {[
                ['API Connection', connected ? 'Connected' : 'Disconnected'],
                ['Runtime', diag?.runtime || '—'],
                ['Operating System', diag?.os || '—'],
                ['Python Version', diag?.python_version || '—'],
                ['Scapy Library', diag?.scapy_available ? 'Available' : 'Not installed'],
                ['Npcap / Packet Driver', diag?.npcap_installed ? 'Available / Not needed' : 'Missing'],
                ['Elevated Privileges', diag?.is_admin ? 'Administrator / Root' : 'Standard user'],
                ['Live Capture Ready', diag?.can_capture_live ? 'Yes' : 'No (use local Python backend)'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-400">{label}</dt>
                  <dd className="text-right font-mono text-slate-100">{value}</dd>
                </div>
              ))}
            </dl>

            {diag?.issues && diag.issues.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs text-amber-200">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  Requirements for live Scapy packet capture
                </div>
                <ul className="list-disc space-y-1 pl-5 text-amber-100/85">
                  {diag.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-lg border border-slate-800/80 bg-[#080F1D] p-3.5 text-xs leading-relaxed text-slate-400">
              <strong className="font-semibold text-slate-200">Educational Use Policy:</strong>{' '}
              Monitor only devices and networks you own or have explicit permission to inspect. This project analyzes packet headers strictly and never captures passwords, credentials, or private payloads.
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                {tab === 'windows'
                  ? 'Windows 10 & VS Code Setup Guide (README.md)'
                  : 'Academic Project Report & 30 Viva Questions'}
              </h2>
              <p className="text-xs text-slate-400">
                Complete documentation ready for lab review and viva preparation
              </p>
            </div>
            <a
              href={tab === 'windows' ? '/api/docs/readme' : '/api/docs/report'}
              download={tab === 'windows' ? 'README.md' : 'ACADEMIC_REPORT.md'}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Markdown
            </a>
          </div>
          {docLoading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading document…</div>
          ) : (
            <pre className="max-h-[68vh] overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-300">
              {tab === 'windows' ? docContent.readme : docContent.report}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

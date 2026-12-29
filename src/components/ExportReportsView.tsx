import { useState } from 'react';
import { CheckCircle2, Download, FileArchive, FileSpreadsheet, FileText } from 'lucide-react';
import type { TrafficStatistics } from '../types/network';
import { formatBytes, formatNumber } from '../utils/format';

interface ExportReportsViewProps {
  stats: TrafficStatistics;
  onExportCsv: (
    reportType: 'packets' | 'protocols' | 'ips' | 'summary',
  ) => Promise<{ ok: boolean; filename?: string; error?: string }>;
  onDownloadBackend: () => void;
}

export function ExportReportsView({
  stats,
  onExportCsv,
  onDownloadBackend,
}: ExportReportsViewProps) {
  const [exporting, setExporting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reports: Array<{
    type: 'packets' | 'protocols' | 'ips' | 'summary';
    title: string;
    description: string;
    meta: string;
  }> = [
    {
      type: 'packets',
      title: 'Packet Details CSV',
      description:
        'Exports Packet ID, timestamp, source and destination IPs, protocol, ports, packet size in bytes, and traffic direction. No raw payloads are included.',
      meta: `${formatNumber(stats.total_packets)} rows`,
    },
    {
      type: 'protocols',
      title: 'Protocol Statistics CSV',
      description:
        'Exports aggregated counts and percentage share for TCP, UDP, ICMP, DNS, ARP, HTTP, HTTPS, and Other protocols.',
      meta: `${stats.protocol_distribution.length} protocols`,
    },
    {
      type: 'ips',
      title: 'IP Address Statistics CSV',
      description:
        'Exports ranked source and destination IP addresses along with packet counts, transferred bytes, and percentage share.',
      meta: `${stats.unique_source_ips + stats.unique_destination_ips} unique entries`,
    },
    {
      type: 'summary',
      title: 'Traffic Summary CSV',
      description:
        'Exports high-level session totals including packets, bytes transferred, average packet size, incoming/outgoing/internal counts, and unique IP totals.',
      meta: formatBytes(stats.total_bytes),
    },
  ];

  const handleExport = async (type: 'packets' | 'protocols' | 'ips' | 'summary') => {
    setExporting(type);
    setNotice(null);
    const result = await onExportCsv(type);
    setExporting(null);
    if (result.ok) {
      setNotice(`Downloaded ${result.filename || `${type}_report.csv`}`);
      window.setTimeout(() => setNotice(null), 3500);
    }
  };

  const downloadDoc = async (name: 'readme' | 'report', filename: string) => {
    const res = await fetch(`/api/docs/${name}`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">CSV Traffic Reports</h2>
            <p className="text-xs text-slate-400">
              Generate spreadsheet-ready reports from the current capture buffer. When using the Python backend, copies are also saved inside the local{' '}
              <code className="font-mono text-slate-300">exports/</code> folder.
            </p>
          </div>
          {notice ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-cyan-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {notice}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reports.map((report) => (
            <div
              key={report.type}
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1426] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FileSpreadsheet className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-slate-100">{report.title}</h3>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {report.meta}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  {report.description}
                </p>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  disabled={exporting === report.type}
                  onClick={() => void handleExport(report.type)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {exporting === report.type ? 'Preparing CSV…' : 'Download CSV'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Python Backend &amp; Academic Submission Files
          </h2>
          <p className="text-xs text-slate-400">
            Download the complete Windows 10 Flask + Scapy source bundle and project documentation directly for your Computer Networks lab submission.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <FileArchive className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-100">Python Backend Bundle</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Includes <code className="font-mono text-slate-300">app.py</code>,{' '}
                <code className="font-mono text-slate-300">packet_capture.py</code>,{' '}
                <code className="font-mono text-slate-300">packet_analyzer.py</code>,{' '}
                <code className="font-mono text-slate-300">network_utils.py</code>,{' '}
                <code className="font-mono text-slate-300">statistics.py</code>,{' '}
                <code className="font-mono text-slate-300">export_utils.py</code>, and{' '}
                <code className="font-mono text-slate-300">requirements.txt</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadBackend}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download ZIP
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-100">Windows 10 Setup Guide</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Step-by-step README covering Python, virtual environment, Npcap, Scapy, Flask-SocketIO, Administrator setup, and VS Code execution.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void downloadDoc('readme', 'README.md')}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download README.md
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B1426] p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-blue-400" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-100">Academic Report &amp; Viva</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Complete documentation from Abstract through Conclusion, architecture, DFD, algorithms, testing checklist, and 30 viva Q&amp;As.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void downloadDoc('report', 'ACADEMIC_REPORT.md')}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Report
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

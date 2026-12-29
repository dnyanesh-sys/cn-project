export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exp]}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-US');
}

export const PROTOCOL_COLORS: Record<string, string> = {
  TCP: '#38bdf8',
  HTTPS: '#3b82f6',
  HTTP: '#60a5fa',
  UDP: '#22d3ee',
  DNS: '#2dd4bf',
  ICMP: '#f59e0b',
  ARP: '#a78bfa',
  Other: '#64748b',
};

export function getProtocolColor(protocol: string): string {
  return PROTOCOL_COLORS[protocol] || '#64748b';
}

export function getProtocolTextClass(protocol: string): string {
  switch (protocol) {
    case 'TCP':
      return 'text-sky-300';
    case 'HTTPS':
      return 'text-blue-400';
    case 'HTTP':
      return 'text-sky-400';
    case 'UDP':
      return 'text-cyan-300';
    case 'DNS':
      return 'text-teal-300';
    case 'ICMP':
      return 'text-amber-300';
    case 'ARP':
      return 'text-violet-300';
    default:
      return 'text-slate-400';
  }
}

export function buildApiUrl(backendUrl: string, path: string): string {
  const trimmed = backendUrl.trim().replace(/\/+$/, '');
  return trimmed ? `${trimmed}${path}` : path;
}

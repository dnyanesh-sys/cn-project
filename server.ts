import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type CaptureMode = 'live' | 'demo';

interface NetworkInterfaceInfo {
  id: string;
  name: string;
  description: string;
  ip: string;
  ipv6: string;
  mac: string;
  is_up: boolean;
  is_loopback: boolean;
}

interface PacketRecord {
  id: number;
  timestamp: string;
  time: string;
  source_ip: string;
  destination_ip: string;
  protocol: 'TCP' | 'UDP' | 'ICMP' | 'DNS' | 'ARP' | 'HTTP' | 'HTTPS' | 'Other';
  transport: 'TCP' | 'UDP' | 'ICMP' | 'ARP' | 'Other';
  source_port: number | null;
  destination_port: number | null;
  size: number;
  direction: 'incoming' | 'outgoing' | 'internal' | 'unknown';
  flags: string | null;
}

interface TimelineBucket {
  time: string;
  packets: number;
  bytes: number;
  tcp: number;
  udp: number;
  icmp: number;
  other: number;
}

interface EnvironmentDiagnostics {
  runtime: string;
  os: string;
  python_version: string;
  scapy_available: boolean;
  flask_available: boolean;
  npcap_installed: boolean;
  is_admin: boolean;
  can_capture_live: boolean;
  issues: string[];
}

const SIZE_BUCKETS: Array<[string, number, number]> = [
  ['0–64 B', 0, 64],
  ['65–128 B', 65, 128],
  ['129–256 B', 129, 256],
  ['257–512 B', 257, 512],
  ['513–1024 B', 513, 1024],
  ['1025–1500 B', 1025, 1500],
  ['>1500 B', 1501, Number.MAX_SAFE_INTEGER],
];

function checkPythonModule(moduleName: string): boolean {
  try {
    execFileSync('python3', ['-c', `import ${moduleName}`], {
      stdio: 'ignore',
      timeout: 2000,
    });
    return true;
  } catch {
    return false;
  }
}

function getPythonVersion(): string {
  try {
    const out = execFileSync('python3', ['--version'], {
      encoding: 'utf8',
      timeout: 2000,
    }).trim();
    return out.replace(/^Python\s+/i, '');
  } catch {
    return 'Not installed';
  }
}

const cachedDiagnostics: EnvironmentDiagnostics = (() => {
  const platform = os.platform();
  const isWin = platform === 'win32';
  const pyVersion = getPythonVersion();
  const scapyOk = pyVersion !== 'Not installed' && checkPythonModule('scapy');
  const flaskOk = pyVersion !== 'Not installed' && checkPythonModule('flask');
  const isAdmin =
    !isWin && typeof process.geteuid === 'function' ? process.geteuid() === 0 : false;
  const npcapInstalled = !isWin
    ? true
    : fs.existsSync('C:\\Windows\\System32\\Npcap\\wpcap.dll');

  const issues: string[] = [];
  if (!scapyOk) {
    issues.push(
      'Scapy is not installed in this hosted preview environment. Install backend/requirements.txt on your Windows 10 machine for live capture.',
    );
  }
  if (!flaskOk) {
    issues.push(
      'Flask / Flask-SocketIO are not installed in this hosted preview environment. Run the included Python backend locally on Windows 10.',
    );
  }
  if (isWin && !npcapInstalled) {
    issues.push(
      'Npcap driver was not detected. Install Npcap with WinPcap API-compatible mode enabled.',
    );
  }
  if (!isAdmin) {
    issues.push(
      'Raw socket capture requires Administrator privileges (Windows 10) or root / CAP_NET_RAW (Linux/macOS).',
    );
  }

  return {
    runtime: 'hosted-web-preview',
    os: `${os.type()} ${os.release()}`,
    python_version: pyVersion,
    scapy_available: scapyOk,
    flask_available: flaskOk,
    npcap_installed: npcapInstalled,
    is_admin: isAdmin,
    can_capture_live: scapyOk && npcapInstalled && isAdmin,
    issues,
  };
})();

function listRealInterfaces(): NetworkInterfaceInfo[] {
  const raw = os.networkInterfaces();
  const result: NetworkInterfaceInfo[] = [];

  for (const [name, addrs] of Object.entries(raw)) {
    if (!addrs || addrs.length === 0) continue;
    const v4 = addrs.find((a) => a.family === 'IPv4');
    const v6 = addrs.find((a) => a.family === 'IPv6');
    const isLoopback = Boolean(v4?.internal || v6?.internal || name.toLowerCase().startsWith('lo'));
    const mac = v4?.mac || v6?.mac || '—';

    result.push({
      id: name,
      name,
      description: isLoopback
        ? `${name} (Loopback Interface)`
        : `${name} (Host Network Interface)`,
      ip: v4?.address || '—',
      ipv6: v6?.address || '',
      mac: mac === '00:00:00:00:00:00' ? '—' : mac,
      is_up: true,
      is_loopback: isLoopback,
    });
  }

  result.sort((a, b) => {
    if (a.is_loopback !== b.is_loopback) return a.is_loopback ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
  return result;
}

class TrafficStore {
  maxPackets = 5000;
  packets: PacketRecord[] = [];
  nextId = 1;
  isCapturing = false;
  activeMode: CaptureMode = 'live';
  activeInterface: string | null = null;
  startedAt: string | null = null;
  lastError: string | null = null;
  private demoTimer: NodeJS.Timeout | null = null;
  private statsTimer: NodeJS.Timeout | null = null;
  private sseClients = new Set<Response>();

  // Aggregated counters
  totalPackets = 0;
  totalBytes = 0;
  incomingPackets = 0;
  incomingBytes = 0;
  outgoingPackets = 0;
  outgoingBytes = 0;
  internalPackets = 0;
  internalBytes = 0;

  protocolCounts = new Map<string, number>();
  transportCounts = new Map<string, number>();
  sourceIpCounts = new Map<string, number>();
  sourceIpBytes = new Map<string, number>();
  destinationIpCounts = new Map<string, number>();
  destinationIpBytes = new Map<string, number>();
  sizeBuckets = new Map<string, number>();
  timelineMap = new Map<string, TimelineBucket>();
  timelineOrder: string[] = [];

  constructor() {
    this.statsTimer = setInterval(() => {
      if (this.isCapturing) {
        this.broadcast('stats_update', this.getStatistics());
      }
    }, 1000);
    this.statsTimer.unref();
  }

  addSseClient(res: Response) {
    this.sseClients.add(res);
    this.sendEvent(res, 'capture_status', this.getStatus());
    this.sendEvent(res, 'stats_update', this.getStatistics());
  }

  removeSseClient(res: Response) {
    this.sseClients.delete(res);
  }

  private sendEvent(res: Response, event: string, data: unknown) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  private broadcast(event: string, data: unknown) {
    for (const client of this.sseClients) {
      try {
        this.sendEvent(client, event, data);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  setMaxPackets(limit: number) {
    const clamped = Math.max(100, Math.min(50000, Math.round(limit)));
    this.maxPackets = clamped;
    if (this.packets.length > clamped) {
      this.packets = this.packets.slice(this.packets.length - clamped);
    }
    this.broadcast('capture_status', this.getStatus());
  }

  getStatus() {
    return {
      is_capturing: this.isCapturing,
      mode: this.activeMode,
      interface: this.activeInterface,
      started_at: this.startedAt,
      last_error: this.lastError,
      stored_packets: this.packets.length,
      max_packets: this.maxPackets,
      diagnostics: cachedDiagnostics,
    };
  }

  clear() {
    this.packets = [];
    this.nextId = 1;
    this.totalPackets = 0;
    this.totalBytes = 0;
    this.incomingPackets = 0;
    this.incomingBytes = 0;
    this.outgoingPackets = 0;
    this.outgoingBytes = 0;
    this.internalPackets = 0;
    this.internalBytes = 0;
    this.protocolCounts.clear();
    this.transportCounts.clear();
    this.sourceIpCounts.clear();
    this.sourceIpBytes.clear();
    this.destinationIpCounts.clear();
    this.destinationIpBytes.clear();
    this.sizeBuckets.clear();
    this.timelineMap.clear();
    this.timelineOrder = [];
    this.broadcast('stats_update', this.getStatistics());
    this.broadcast('capture_status', this.getStatus());
  }

  recordPacket(packet: PacketRecord) {
    this.packets.push(packet);
    if (this.packets.length > this.maxPackets) {
      this.packets.shift();
    }

    this.totalPackets += 1;
    this.totalBytes += packet.size;

    if (packet.direction === 'incoming') {
      this.incomingPackets += 1;
      this.incomingBytes += packet.size;
    } else if (packet.direction === 'outgoing') {
      this.outgoingPackets += 1;
      this.outgoingBytes += packet.size;
    } else if (packet.direction === 'internal') {
      this.internalPackets += 1;
      this.internalBytes += packet.size;
    }

    this.protocolCounts.set(packet.protocol, (this.protocolCounts.get(packet.protocol) || 0) + 1);
    const transportBucket =
      packet.transport === 'TCP' || packet.transport === 'UDP' || packet.transport === 'ICMP'
        ? packet.transport
        : 'Other';
    this.transportCounts.set(
      transportBucket,
      (this.transportCounts.get(transportBucket) || 0) + 1,
    );

    if (packet.source_ip && packet.source_ip !== '—') {
      this.sourceIpCounts.set(
        packet.source_ip,
        (this.sourceIpCounts.get(packet.source_ip) || 0) + 1,
      );
      this.sourceIpBytes.set(
        packet.source_ip,
        (this.sourceIpBytes.get(packet.source_ip) || 0) + packet.size,
      );
    }

    if (packet.destination_ip && packet.destination_ip !== '—') {
      this.destinationIpCounts.set(
        packet.destination_ip,
        (this.destinationIpCounts.get(packet.destination_ip) || 0) + 1,
      );
      this.destinationIpBytes.set(
        packet.destination_ip,
        (this.destinationIpBytes.get(packet.destination_ip) || 0) + packet.size,
      );
    }

    for (const [label, low, high] of SIZE_BUCKETS) {
      if (packet.size >= low && packet.size <= high) {
        this.sizeBuckets.set(label, (this.sizeBuckets.get(label) || 0) + 1);
        break;
      }
    }

    const sec = packet.time.split('.')[0];
    let bucket = this.timelineMap.get(sec);
    if (!bucket) {
      if (this.timelineOrder.length >= 60) {
        const oldest = this.timelineOrder.shift();
        if (oldest) this.timelineMap.delete(oldest);
      }
      bucket = { time: sec, packets: 0, bytes: 0, tcp: 0, udp: 0, icmp: 0, other: 0 };
      this.timelineMap.set(sec, bucket);
      this.timelineOrder.push(sec);
    }
    bucket.packets += 1;
    bucket.bytes += packet.size;
    if (transportBucket === 'TCP') bucket.tcp += 1;
    else if (transportBucket === 'UDP') bucket.udp += 1;
    else if (transportBucket === 'ICMP') bucket.icmp += 1;
    else bucket.other += 1;

    this.broadcast('packet_captured', packet);
  }

  getStatistics(topN = 12) {
    const avg = this.totalPackets ? this.totalBytes / this.totalPackets : 0;
    const protocolDistribution = Array.from(this.protocolCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: this.totalPackets ? Number(((count / this.totalPackets) * 100).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const sizeDistribution = SIZE_BUCKETS.map(([range]) => ({
      range,
      count: this.sizeBuckets.get(range) || 0,
    }));

    const topSourceIps = Array.from(this.sourceIpCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, topN)
      .map(([ip, packets]) => ({
        ip,
        packets,
        bytes: this.sourceIpBytes.get(ip) || 0,
        percentage: this.totalPackets ? Number(((packets / this.totalPackets) * 100).toFixed(2)) : 0,
      }));

    const topDestinationIps = Array.from(this.destinationIpCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, topN)
      .map(([ip, packets]) => ({
        ip,
        packets,
        bytes: this.destinationIpBytes.get(ip) || 0,
        percentage: this.totalPackets ? Number(((packets / this.totalPackets) * 100).toFixed(2)) : 0,
      }));

    const timeline = this.timelineOrder
      .map((k) => this.timelineMap.get(k))
      .filter((item): item is TimelineBucket => Boolean(item));

    return {
      total_packets: this.totalPackets,
      tcp_packets: this.transportCounts.get('TCP') || 0,
      udp_packets: this.transportCounts.get('UDP') || 0,
      icmp_packets: this.transportCounts.get('ICMP') || 0,
      other_packets: this.transportCounts.get('Other') || 0,
      total_bytes: this.totalBytes,
      average_packet_size: Number(avg.toFixed(2)),
      incoming_packets: this.incomingPackets,
      incoming_bytes: this.incomingBytes,
      outgoing_packets: this.outgoingPackets,
      outgoing_bytes: this.outgoingBytes,
      internal_packets: this.internalPackets,
      internal_bytes: this.internalBytes,
      unique_source_ips: this.sourceIpCounts.size,
      unique_destination_ips: this.destinationIpCounts.size,
      protocol_distribution: protocolDistribution,
      size_distribution: sizeDistribution,
      top_source_ips: topSourceIps,
      top_destination_ips: topDestinationIps,
      timeline,
      mode: this.activeMode,
      note: 'Values reflect observed packet header metadata, not measured ISP internet speed.',
    };
  }

  getFilteredPackets(params: {
    search?: string;
    protocol?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    pageSize?: number;
  }) {
    let items = [...this.packets];
    const query = (params.search || '').trim().toLowerCase();
    const proto = (params.protocol || 'ALL').trim().toUpperCase();

    if (query) {
      items = items.filter(
        (p) =>
          p.source_ip.toLowerCase().includes(query) ||
          p.destination_ip.toLowerCase().includes(query),
      );
    }
    if (proto && proto !== 'ALL') {
      items = items.filter(
        (p) => p.protocol.toUpperCase() === proto || p.transport.toUpperCase() === proto,
      );
    }

    const desc = (params.sortDir || 'desc').toLowerCase() !== 'asc';
    const sortBy = params.sortBy || 'id';
    items.sort((a, b) => {
      let diff = 0;
      if (sortBy === 'size') diff = a.size - b.size;
      else if (sortBy === 'timestamp') diff = a.timestamp.localeCompare(b.timestamp);
      else diff = a.id - b.id;
      return desc ? -diff : diff;
    });

    const total = items.length;
    const rawPageSize = Number(params.pageSize);
    const pageSize = Number.isFinite(rawPageSize)
      ? Math.max(10, Math.min(200, Math.round(rawPageSize)))
      : 25;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const rawPage = Number(params.page);
    const page = Number.isFinite(rawPage)
      ? Math.max(1, Math.min(totalPages, Math.round(rawPage)))
      : 1;
    const start = (page - 1) * pageSize;

    return {
      packets: items.slice(start, start + pageSize),
      total,
      page,
      page_size: pageSize,
      total_pages: totalPages,
    };
  }

  start(options: { interfaceId?: string; mode: CaptureMode }) {
    if (this.isCapturing) {
      return { ok: false, error: 'A capture session is already running. Stop it first.' };
    }

    const interfaces = listRealInterfaces();
    const selected =
      interfaces.find((i) => i.id === options.interfaceId) || interfaces[0] || null;
    if (!selected) {
      const error = 'No network interfaces were detected on this host.';
      this.lastError = error;
      this.broadcast('capture_error', { message: error });
      return { ok: false, error };
    }

    this.activeMode = options.mode;
    this.activeInterface = selected.id;

    // Live mode strictly refuses to emit simulated packets!
    if (options.mode === 'live' && !cachedDiagnostics.can_capture_live) {
      const error =
        'Live Scapy capture cannot open raw sockets inside this hosted non-root preview container. ' +
        'Download the Python backend bundle to run real packet capture on Windows 10 (with Npcap + Administrator), ' +
        'or switch to Demo Simulation Mode to preview charts, filters, and CSV exports.';
      this.lastError = error;
      this.broadcast('capture_error', { message: error });
      this.broadcast('capture_status', this.getStatus());
      return { ok: false, error };
    }

    this.isCapturing = true;
    this.lastError = null;
    this.startedAt = new Date().toISOString();

    if (options.mode === 'demo') {
      const hostIp = selected.ip !== '—' ? selected.ip : '192.168.1.42';
      this.startDemoLoop(hostIp);
    }

    this.broadcast('capture_status', this.getStatus());
    return { ok: true, status: this.getStatus() };
  }

  stop() {
    if (this.demoTimer) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
    this.isCapturing = false;
    this.broadcast('capture_status', this.getStatus());
    this.broadcast('stats_update', this.getStatistics());
    return { ok: true, status: this.getStatus() };
  }

  private startDemoLoop(hostIp: string) {
    // Realistic RFC-5737 documentation/example peers for clearly-labelled Demo Mode
    const remotePeers = [
      '142.250.190.78',
      '1.1.1.1',
      '8.8.8.8',
      '198.51.100.24',
      '203.0.113.55',
      '192.0.2.17',
      '104.16.132.229',
      '13.107.21.200',
    ];
    const lanPeers = ['192.168.1.1', '192.168.1.105', '192.168.1.18'];

    const weightedProtocols: Array<PacketRecord['protocol']> = [
      'HTTPS',
      'HTTPS',
      'HTTPS',
      'HTTPS',
      'TCP',
      'TCP',
      'TCP',
      'UDP',
      'UDP',
      'DNS',
      'DNS',
      'HTTP',
      'ICMP',
      'ARP',
      'Other',
    ];

    const emitOne = () => {
      if (!this.isCapturing || this.activeMode !== 'demo') return;
      const now = new Date();
      const pad = (n: number, len = 2) => String(n).padStart(len, '0');
      const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${pad(now.getMilliseconds(), 3)}`;
      const protocol = weightedProtocols[Math.floor(Math.random() * weightedProtocols.length)];
      const isOutgoing = Math.random() > 0.48;
      const remoteIp =
        protocol === 'DNS'
          ? Math.random() > 0.5
            ? '1.1.1.1'
            : '8.8.8.8'
          : protocol === 'ARP'
            ? lanPeers[Math.floor(Math.random() * lanPeers.length)]
            : remotePeers[Math.floor(Math.random() * remotePeers.length)];

      const ephemeral = 49152 + Math.floor(Math.random() * 16000);
      let transport: PacketRecord['transport'] = 'Other';
      let srcPort: number | null = null;
      let dstPort: number | null = null;
      let size = 60;
      let flags: string | null = null;

      switch (protocol) {
        case 'HTTPS':
          transport = 'TCP';
          srcPort = isOutgoing ? ephemeral : 443;
          dstPort = isOutgoing ? 443 : ephemeral;
          size = Math.floor(120 + Math.random() * 1360);
          flags = Math.random() > 0.7 ? 'PA' : 'A';
          break;
        case 'HTTP':
          transport = 'TCP';
          srcPort = isOutgoing ? ephemeral : 80;
          dstPort = isOutgoing ? 80 : ephemeral;
          size = Math.floor(160 + Math.random() * 1100);
          flags = Math.random() > 0.6 ? 'PA' : 'S';
          break;
        case 'TCP': {
          transport = 'TCP';
          const servicePorts = [22, 5432, 3306, 8080, 9000];
          const svc = servicePorts[Math.floor(Math.random() * servicePorts.length)];
          srcPort = isOutgoing ? ephemeral : svc;
          dstPort = isOutgoing ? svc : ephemeral;
          size = Math.floor(54 + Math.random() * 980);
          flags = ['A', 'S', 'SA', 'PA', 'FA'][Math.floor(Math.random() * 5)];
          break;
        }
        case 'DNS':
          transport = 'UDP';
          srcPort = isOutgoing ? ephemeral : 53;
          dstPort = isOutgoing ? 53 : ephemeral;
          size = Math.floor(68 + Math.random() * 140);
          break;
        case 'UDP': {
          transport = 'UDP';
          const udpPorts = [123, 443, 5353, 1900];
          const svc = udpPorts[Math.floor(Math.random() * udpPorts.length)];
          srcPort = isOutgoing ? ephemeral : svc;
          dstPort = isOutgoing ? svc : ephemeral;
          size = Math.floor(60 + Math.random() * 1240);
          break;
        }
        case 'ICMP':
          transport = 'ICMP';
          size = 74;
          break;
        case 'ARP':
          transport = 'ARP';
          size = 42;
          break;
        default:
          transport = 'Other';
          size = Math.floor(56 + Math.random() * 240);
          break;
      }

      const packet: PacketRecord = {
        id: this.nextId++,
        timestamp: now.toISOString(),
        time,
        source_ip: isOutgoing ? hostIp : remoteIp,
        destination_ip: isOutgoing ? remoteIp : hostIp,
        protocol,
        transport,
        source_port: srcPort,
        destination_port: dstPort,
        size,
        direction: isOutgoing ? 'outgoing' : 'incoming',
        flags,
      };
      this.recordPacket(packet);
    };

    // Emit initial burst so charts populate right away when Demo Mode starts
    for (let i = 0; i < 4; i++) emitOne();
    this.demoTimer = setInterval(() => {
      const burst = Math.random() > 0.65 ? 2 : 1;
      for (let i = 0; i < burst; i++) emitOne();
    }, 650);
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(reportType: string, store: TrafficStore): { filename: string; content: string } {
  const stats = store.getStatistics(100);
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
  const kind = reportType.toLowerCase();
  let headers: string[] = [];
  let rows: unknown[][] = [];
  let filename = '';

  if (kind === 'packets') {
    headers = [
      'Packet ID',
      'Timestamp',
      'Time',
      'Source IP',
      'Destination IP',
      'Protocol',
      'Transport',
      'Source Port',
      'Destination Port',
      'Packet Size (Bytes)',
      'Direction',
    ];
    rows = store.packets.map((p) => [
      p.id,
      p.timestamp,
      p.time,
      p.source_ip,
      p.destination_ip,
      p.protocol,
      p.transport,
      p.source_port ?? '',
      p.destination_port ?? '',
      p.size,
      p.direction,
    ]);
    filename = `packet_details_${stamp}.csv`;
  } else if (kind === 'protocols') {
    headers = ['Protocol', 'Packet Count', 'Percentage (%)'];
    rows = stats.protocol_distribution.map((item) => [item.name, item.count, item.percentage]);
    filename = `protocol_statistics_${stamp}.csv`;
  } else if (kind === 'ips') {
    headers = ['Role', 'IP Address', 'Packet Count', 'Total Bytes', 'Share (%)'];
    rows = [
      ...stats.top_source_ips.map((item) => [
        'Source',
        item.ip,
        item.packets,
        item.bytes,
        item.percentage,
      ]),
      ...stats.top_destination_ips.map((item) => [
        'Destination',
        item.ip,
        item.packets,
        item.bytes,
        item.percentage,
      ]),
    ];
    filename = `ip_address_statistics_${stamp}.csv`;
  } else if (kind === 'summary') {
    headers = ['Metric', 'Value', 'Notes'];
    rows = [
      ['Total Packets Captured', stats.total_packets, `Mode: ${stats.mode}`],
      ['TCP Packets', stats.tcp_packets, 'Transport protocol TCP'],
      ['UDP Packets', stats.udp_packets, 'Transport protocol UDP'],
      ['ICMP Packets', stats.icmp_packets, 'Diagnostic/control protocol ICMP'],
      ['Other Packets', stats.other_packets, 'ARP and other protocols'],
      ['Total Data Transferred (Bytes)', stats.total_bytes, 'Observed packet volume (not ISP speed)'],
      ['Average Packet Size (Bytes)', stats.average_packet_size, 'Mean captured packet length'],
      ['Incoming Packets', stats.incoming_packets, 'Destination matches monitored host'],
      ['Outgoing Packets', stats.outgoing_packets, 'Source matches monitored host'],
      ['Internal Packets', stats.internal_packets, 'Both source and destination match host'],
      ['Internal Bytes', stats.internal_bytes, 'Observed internal packet bytes'],
      ['Unique Source IPs', stats.unique_source_ips, 'Distinct observed source addresses'],
      ['Unique Destination IPs', stats.unique_destination_ips, 'Distinct observed destination addresses'],
    ];
    filename = `traffic_summary_${stamp}.csv`;
  } else {
    throw new Error(`Unsupported report type: ${reportType}`);
  }

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return { filename, content: lines.join('\r\n') };
}

async function createServer() {
  const app = express();
  app.use(express.json());

  const store = new TrafficStore();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'network-traffic-analyzer-server' });
  });

  app.get('/api/status', (_req: Request, res: Response) => {
    res.json(store.getStatus());
  });

  app.get('/api/diagnostics', (_req: Request, res: Response) => {
    res.json(cachedDiagnostics);
  });

  app.get('/api/interfaces', (_req: Request, res: Response) => {
    res.json({
      interfaces: listRealInterfaces(),
      diagnostics: cachedDiagnostics,
    });
  });

  app.get('/api/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    store.addSseClient(res);

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      store.removeSseClient(res);
    });
  });

  app.post('/api/capture/start', (req: Request, res: Response) => {
    const interfaceId = typeof req.body?.interface === 'string' ? req.body.interface : undefined;
    const mode: CaptureMode = req.body?.mode === 'demo' ? 'demo' : 'live';
    const result = store.start({ interfaceId, mode });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/capture/stop', (_req: Request, res: Response) => {
    res.json(store.stop());
  });

  app.get('/api/packets', (req: Request, res: Response) => {
    res.json(
      store.getFilteredPackets({
        search: String(req.query.search || ''),
        protocol: String(req.query.protocol || 'ALL'),
        sortBy: String(req.query.sortBy || 'id'),
        sortDir: String(req.query.sortDir || 'desc'),
        page: Number(req.query.page || 1),
        pageSize: Number(req.query.pageSize || 25),
      }),
    );
  });

  app.post('/api/packets/clear', (_req: Request, res: Response) => {
    store.clear();
    res.json({ ok: true });
  });

  app.get('/api/statistics', (_req: Request, res: Response) => {
    res.json(store.getStatistics());
  });

  app.post('/api/settings', (req: Request, res: Response) => {
    if (typeof req.body?.maxPackets === 'number' && Number.isFinite(req.body.maxPackets)) {
      store.setMaxPackets(req.body.maxPackets);
    }
    res.json({ ok: true, status: store.getStatus() });
  });

  app.get('/api/export/:reportType', (req: Request, res: Response) => {
    try {
      const { filename, content } = buildCsv(String(req.params.reportType || ''), store);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content);
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Export failed' });
    }
  });

  const allowedDocs: Record<string, string> = {
    readme: 'README.md',
    report: 'ACADEMIC_REPORT.md',
  };

  app.get('/api/docs/:name', (req: Request, res: Response) => {
    const targetFile = allowedDocs[String(req.params.name || '').toLowerCase()];
    if (!targetFile) {
      res.status(404).json({ ok: false, error: 'Document not found' });
      return;
    }
    const fullPath = path.join(__dirname, targetFile);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ ok: false, error: 'Document not yet generated' });
      return;
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(fs.readFileSync(fullPath, 'utf8'));
  });

  app.get('/api/bundle/backend', async (_req: Request, res: Response) => {
    try {
      const zip = new JSZip();
      const backendFiles = [
        'app.py',
        'packet_capture.py',
        'packet_analyzer.py',
        'network_utils.py',
        'statistics.py',
        'export_utils.py',
        'requirements.txt',
      ];
      for (const file of backendFiles) {
        const filePath = path.join(__dirname, 'backend', file);
        if (fs.existsSync(filePath)) {
          zip.file(`network-traffic-analyzer/backend/${file}`, fs.readFileSync(filePath, 'utf8'));
        }
      }
      for (const extra of ['README.md', 'ACADEMIC_REPORT.md']) {
        const extraPath = path.join(__dirname, extra);
        if (fs.existsSync(extraPath)) {
          zip.file(`network-traffic-analyzer/${extra}`, fs.readFileSync(extraPath, 'utf8'));
        }
      }
      zip.file('network-traffic-analyzer/exports/.gitkeep', '# CSV exports directory\n');

      const buffer = await zip.generateAsync({ type: 'nodebuffer' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="network-traffic-analyzer-python-backend.zip"',
      );
      res.send(buffer);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to package Python backend',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Network Traffic Analyzer server running on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    store.stop();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

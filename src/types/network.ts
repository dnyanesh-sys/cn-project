export type NavSection =
  | 'overview'
  | 'live'
  | 'protocols'
  | 'ips'
  | 'statistics'
  | 'exports'
  | 'settings';

export type CaptureMode = 'live' | 'demo';

export type ProtocolFilter =
  | 'ALL'
  | 'TCP'
  | 'UDP'
  | 'ICMP'
  | 'DNS'
  | 'ARP'
  | 'HTTP'
  | 'HTTPS'
  | 'Other';

export interface NetworkInterfaceInfo {
  id: string;
  name: string;
  description: string;
  ip: string;
  ipv6: string;
  mac: string;
  is_up: boolean;
  is_loopback: boolean;
}

export interface EnvironmentDiagnostics {
  runtime: string;
  os: string;
  python_version: string;
  scapy_available: boolean;
  flask_available?: boolean;
  npcap_installed: boolean;
  is_admin: boolean;
  can_capture_live: boolean;
  issues: string[];
}

export interface CaptureStatus {
  is_capturing: boolean;
  mode: CaptureMode;
  interface: string | null;
  started_at: string | null;
  last_error: string | null;
  stored_packets: number;
  max_packets: number;
  diagnostics: EnvironmentDiagnostics;
}

export interface PacketRecord {
  id: number;
  timestamp: string;
  time: string;
  source_ip: string;
  destination_ip: string;
  protocol: string;
  transport: string;
  source_port: number | null;
  destination_port: number | null;
  size: number;
  direction: 'incoming' | 'outgoing' | 'internal' | 'unknown';
  flags: string | null;
}

export interface ProtocolShare {
  name: string;
  count: number;
  percentage: number;
}

export interface SizeBucket {
  range: string;
  count: number;
}

export interface IpEntry {
  ip: string;
  packets: number;
  bytes: number;
  percentage: number;
}

export interface TimelinePoint {
  time: string;
  packets: number;
  bytes: number;
  tcp: number;
  udp: number;
  icmp: number;
  other: number;
}

export interface TrafficStatistics {
  total_packets: number;
  tcp_packets: number;
  udp_packets: number;
  icmp_packets: number;
  other_packets: number;
  total_bytes: number;
  average_packet_size: number;
  incoming_packets: number;
  incoming_bytes: number;
  outgoing_packets: number;
  outgoing_bytes: number;
  internal_packets: number;
  internal_bytes: number;
  unique_source_ips: number;
  unique_destination_ips: number;
  protocol_distribution: ProtocolShare[];
  size_distribution: SizeBucket[];
  top_source_ips: IpEntry[];
  top_destination_ips: IpEntry[];
  timeline: TimelinePoint[];
  mode?: CaptureMode;
  note: string;
}

export interface PacketsQueryState {
  search: string;
  protocol: ProtocolFilter;
  sortBy: 'id' | 'timestamp' | 'size';
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface PacketsResponse {
  packets: PacketRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AppSettings {
  backendUrl: string; // Empty string = same-origin server
  maxPackets: number;
  autoRefresh: boolean;
}

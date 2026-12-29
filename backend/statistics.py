"""
statistics.py
-------------
Thread-safe network traffic statistics engine built with Python collections.

Clearly distinguishes observed packet metadata volume (captured bytes/sec)
from measured ISP or link-layer internet speed.
"""

from __future__ import annotations

import threading
from collections import Counter, defaultdict, deque
from typing import Any, Deque, Dict, List


PRIMARY_TRANSPORT_BUCKETS = ("TCP", "UDP", "ICMP", "Other")
SIZE_BUCKETS = [
    ("0–64 B", 0, 64),
    ("65–128 B", 65, 128),
    ("129–256 B", 129, 256),
    ("257–512 B", 257, 512),
    ("513–1024 B", 513, 1024),
    ("1025–1500 B", 1025, 1500),
    (">1500 B", 1501, 10**9),
]


class TrafficStatistics:
    """Thread-safe accumulator for real-time packet metadata statistics."""

    def __init__(self, timeline_window: int = 60) -> None:
        self._lock = threading.Lock()
        self._timeline_window = timeline_window
        self.reset()

    def reset(self) -> None:
        with self._lock:
            self.total_packets: int = 0
            self.total_bytes: int = 0
            self.incoming_packets: int = 0
            self.incoming_bytes: int = 0
            self.outgoing_packets: int = 0
            self.outgoing_bytes: int = 0
            self.internal_packets: int = 0
            self.internal_bytes: int = 0

            self.protocol_counts: Counter[str] = Counter()
            self.transport_counts: Counter[str] = Counter()
            self.source_ip_counts: Counter[str] = Counter()
            self.source_ip_bytes: Counter[str] = Counter()
            self.destination_ip_counts: Counter[str] = Counter()
            self.destination_ip_bytes: Counter[str] = Counter()
            self.size_buckets: Counter[str] = Counter()

            # Per-second ring buffer for traffic over time line chart
            self._timeline_map: Dict[str, Dict[str, Any]] = defaultdict(
                lambda: {
                    "time": "",
                    "packets": 0,
                    "bytes": 0,
                    "tcp": 0,
                    "udp": 0,
                    "icmp": 0,
                    "other": 0,
                }
            )
            self._timeline_order: Deque[str] = deque(maxlen=self._timeline_window)

    def record(self, packet: Dict[str, Any]) -> None:
        """Update all counters using a single parsed packet metadata dict."""
        size = int(packet.get("size", 0))
        protocol = str(packet.get("protocol", "Other"))
        transport = str(packet.get("transport", "Other"))
        src_ip = str(packet.get("source_ip", "—"))
        dst_ip = str(packet.get("destination_ip", "—"))
        direction = str(packet.get("direction", "unknown"))
        time_sec = str(packet.get("time", "00:00:00")).split(".")[0]

        with self._lock:
            self.total_packets += 1
            self.total_bytes += size

            if direction == "incoming":
                self.incoming_packets += 1
                self.incoming_bytes += size
            elif direction == "outgoing":
                self.outgoing_packets += 1
                self.outgoing_bytes += size
            elif direction == "internal":
                self.internal_packets += 1
                self.internal_bytes += size

            self.protocol_counts[protocol] += 1

            # Primary 4-bucket transport classification (matches Overview cards)
            if transport in ("TCP", "UDP", "ICMP"):
                self.transport_counts[transport] += 1
            else:
                self.transport_counts["Other"] += 1

            if src_ip and src_ip != "—":
                self.source_ip_counts[src_ip] += 1
                self.source_ip_bytes[src_ip] += size
            if dst_ip and dst_ip != "—":
                self.destination_ip_counts[dst_ip] += 1
                self.destination_ip_bytes[dst_ip] += size

            for label, low, high in SIZE_BUCKETS:
                if low <= size <= high:
                    self.size_buckets[label] += 1
                    break

            if time_sec not in self._timeline_map:
                if len(self._timeline_order) >= self._timeline_window:
                    oldest = self._timeline_order.popleft()
                    self._timeline_map.pop(oldest, None)
                self._timeline_order.append(time_sec)
                self._timeline_map[time_sec]["time"] = time_sec

            bucket = self._timeline_map[time_sec]
            bucket["packets"] += 1
            bucket["bytes"] += size
            if transport == "TCP":
                bucket["tcp"] += 1
            elif transport == "UDP":
                bucket["udp"] += 1
            elif transport == "ICMP":
                bucket["icmp"] += 1
            else:
                bucket["other"] += 1

    def snapshot(self, top_n: int = 12) -> Dict[str, Any]:
        """Return a JSON-serializable snapshot of current traffic metrics."""
        with self._lock:
            avg_size = (self.total_bytes / self.total_packets) if self.total_packets else 0.0

            tcp_count = self.transport_counts.get("TCP", 0)
            udp_count = self.transport_counts.get("UDP", 0)
            icmp_count = self.transport_counts.get("ICMP", 0)
            other_count = self.transport_counts.get("Other", 0)

            protocol_distribution: List[Dict[str, Any]] = [
                {
                    "name": proto,
                    "count": count,
                    "percentage": round((count / self.total_packets) * 100, 2) if self.total_packets else 0.0,
                }
                for proto, count in self.protocol_counts.most_common()
            ]

            size_distribution = [
                {"range": label, "count": self.size_buckets.get(label, 0)}
                for label, _, _ in SIZE_BUCKETS
            ]

            top_source_ips = [
                {
                    "ip": ip,
                    "packets": count,
                    "bytes": self.source_ip_bytes.get(ip, 0),
                    "percentage": round((count / self.total_packets) * 100, 2) if self.total_packets else 0.0,
                }
                for ip, count in self.source_ip_counts.most_common(top_n)
            ]

            top_destination_ips = [
                {
                    "ip": ip,
                    "packets": count,
                    "bytes": self.destination_ip_bytes.get(ip, 0),
                    "percentage": round((count / self.total_packets) * 100, 2) if self.total_packets else 0.0,
                }
                for ip, count in self.destination_ip_counts.most_common(top_n)
            ]

            timeline = [dict(self._timeline_map[k]) for k in self._timeline_order if k in self._timeline_map]

            return {
                "total_packets": self.total_packets,
                "tcp_packets": tcp_count,
                "udp_packets": udp_count,
                "icmp_packets": icmp_count,
                "other_packets": other_count,
                "total_bytes": self.total_bytes,
                "average_packet_size": round(avg_size, 2),
                "incoming_packets": self.incoming_packets,
                "incoming_bytes": self.incoming_bytes,
                "outgoing_packets": self.outgoing_packets,
                "outgoing_bytes": self.outgoing_bytes,
                "internal_packets": self.internal_packets,
                "internal_bytes": self.internal_bytes,
                "unique_source_ips": len(self.source_ip_counts),
                "unique_destination_ips": len(self.destination_ip_counts),
                "protocol_distribution": protocol_distribution,
                "size_distribution": size_distribution,
                "top_source_ips": top_source_ips,
                "top_destination_ips": top_destination_ips,
                "timeline": timeline,
                "mode": "live",
                "note": "Values reflect observed captured packet metadata, not measured ISP internet speed.",
            }

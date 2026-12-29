"""
packet_analyzer.py
------------------
Header-only packet metadata parser for educational Computer Networks analysis.

SECURITY GUARANTEE:
This module NEVER extracts, logs, stores, or returns application payloads,
HTTP request bodies, cookies, passwords, authorization headers, or raw packet
bytes. Only L2/L3/L4 header metadata is inspected.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional, Set

try:
    from scapy.layers.inet import IP, TCP, UDP, ICMP  # type: ignore
    from scapy.layers.inet6 import IPv6  # type: ignore
    from scapy.layers.l2 import ARP  # type: ignore
    from scapy.layers.dns import DNS  # type: ignore
except Exception:  # pragma: no cover - allows syntax/module inspection without Scapy
    IP = TCP = UDP = ICMP = IPv6 = ARP = DNS = None  # type: ignore


HTTP_PORTS = {80, 8080, 8000, 8888}
HTTPS_PORTS = {443, 8443}
DNS_PORT = 53


def _classify_direction(src_ip: str, dst_ip: str, local_ips: Set[str]) -> str:
    """
    Determine packet direction relative to the monitored host interface.
    Returns 'outgoing', 'incoming', 'internal', or 'unknown'.
    """
    if not src_ip or not dst_ip or src_ip == "—" or dst_ip == "—":
        return "unknown"

    src_local = src_ip in local_ips
    dst_local = dst_ip in local_ips

    if src_local and not dst_local:
        return "outgoing"
    if dst_local and not src_local:
        return "incoming"
    if src_local and dst_local:
        return "internal"
    return "unknown"


def _identify_application_protocol(
    transport: str,
    src_port: Optional[int],
    dst_port: Optional[int],
    has_dns_layer: bool,
) -> str:
    """Map transport layer and well-known ports to readable protocol labels."""
    ports = {p for p in (src_port, dst_port) if p is not None}

    if has_dns_layer or DNS_PORT in ports:
        return "DNS"
    if transport == "TCP":
        if ports & HTTPS_PORTS:
            return "HTTPS"
        if ports & HTTP_PORTS:
            return "HTTP"
        return "TCP"
    if transport == "UDP":
        return "UDP"
    if transport == "ICMP":
        return "ICMP"
    if transport == "ARP":
        return "ARP"
    return "Other"


def analyze_packet(packet: Any, packet_id: int, local_ips: Set[str]) -> Optional[Dict[str, Any]]:
    """
    Extract strictly header-level metadata from a single Scapy packet object.
    Raw packet payloads are intentionally ignored and never copied.
    """
    if packet is None or IP is None:
        return None

    now = datetime.now(timezone.utc)
    timestamp_iso = now.isoformat()
    time_display = now.astimezone().strftime("%H:%M:%S.") + f"{now.microsecond // 1000:03d}"

    try:
        packet_size = int(len(packet))
    except Exception:
        packet_size = 0

    src_ip = "—"
    dst_ip = "—"
    src_port: Optional[int] = None
    dst_port: Optional[int] = None
    transport = "Other"
    tcp_flags = ""
    has_dns_layer = False

    # Layer 2: ARP
    if ARP is not None and packet.haslayer(ARP):
        arp = packet[ARP]
        src_ip = str(getattr(arp, "psrc", "—") or "—")
        dst_ip = str(getattr(arp, "pdst", "—") or "—")
        transport = "ARP"
    # Layer 3: IPv4
    elif packet.haslayer(IP):
        ip_layer = packet[IP]
        src_ip = str(ip_layer.src)
        dst_ip = str(ip_layer.dst)
    # Layer 3: IPv6
    elif IPv6 is not None and packet.haslayer(IPv6):
        ipv6_layer = packet[IPv6]
        src_ip = str(ipv6_layer.src)
        dst_ip = str(ipv6_layer.dst)

    # Layer 4: TCP / UDP / ICMP
    if TCP is not None and packet.haslayer(TCP):
        tcp = packet[TCP]
        transport = "TCP"
        src_port = int(tcp.sport)
        dst_port = int(tcp.dport)
        try:
            tcp_flags = str(tcp.flags)
        except Exception:
            tcp_flags = ""
    elif UDP is not None and packet.haslayer(UDP):
        udp = packet[UDP]
        transport = "UDP"
        src_port = int(udp.sport)
        dst_port = int(udp.dport)
    elif ICMP is not None and packet.haslayer(ICMP):
        transport = "ICMP"

    # DNS header detection (does NOT inspect query answers or payloads)
    if DNS is not None and packet.haslayer(DNS):
        has_dns_layer = True

    protocol = _identify_application_protocol(transport, src_port, dst_port, has_dns_layer)
    direction = _classify_direction(src_ip, dst_ip, local_ips)

    return {
        "id": packet_id,
        "timestamp": timestamp_iso,
        "time": time_display,
        "source_ip": src_ip,
        "destination_ip": dst_ip,
        "protocol": protocol,
        "transport": transport,
        "source_port": src_port,
        "destination_port": dst_port,
        "size": packet_size,
        "direction": direction,
        "flags": tcp_flags or None,
    }

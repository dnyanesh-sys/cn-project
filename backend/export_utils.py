"""
export_utils.py
---------------
CSV report generation for packet metadata, protocol statistics,
IP address analysis, and overall traffic summaries.
"""

from __future__ import annotations

import csv
import io
import os
from datetime import datetime
from typing import Any, Dict, List, Tuple


EXPORT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "exports"))


def _save_copy(filename: str, content: str) -> str:
    os.makedirs(EXPORT_DIR, exist_ok=True)
    path = os.path.join(EXPORT_DIR, filename)
    with open(path, "w", newline="", encoding="utf-8") as handle:
        handle.write(content)
    return path


def _to_csv_string(headers: List[str], rows: List[List[Any]]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    writer.writerows(rows)
    return buffer.getvalue()


def export_csv(report_type: str, packets: List[Dict[str, Any]], stats: Dict[str, Any]) -> Tuple[str, str]:
    """
    Build a CSV string for the requested report type and save a timestamped
    copy under ../exports/. Returns (filename, csv_text).
    """
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    kind = report_type.strip().lower()

    if kind == "packets":
        headers = [
            "Packet ID",
            "Timestamp",
            "Time",
            "Source IP",
            "Destination IP",
            "Protocol",
            "Transport",
            "Source Port",
            "Destination Port",
            "Packet Size (Bytes)",
            "Direction",
        ]
        rows = [
            [
                p.get("id", ""),
                p.get("timestamp", ""),
                p.get("time", ""),
                p.get("source_ip", ""),
                p.get("destination_ip", ""),
                p.get("protocol", ""),
                p.get("transport", ""),
                p.get("source_port") if p.get("source_port") is not None else "",
                p.get("destination_port") if p.get("destination_port") is not None else "",
                p.get("size", 0),
                p.get("direction", ""),
            ]
            for p in packets
        ]
        filename = f"packet_details_{stamp}.csv"

    elif kind == "protocols":
        headers = ["Protocol", "Packet Count", "Percentage (%)"]
        rows = [
            [item["name"], item["count"], item["percentage"]]
            for item in stats.get("protocol_distribution", [])
        ]
        filename = f"protocol_statistics_{stamp}.csv"

    elif kind == "ips":
        headers = ["Role", "IP Address", "Packet Count", "Total Bytes", "Share (%)"]
        rows = []
        for item in stats.get("top_source_ips", []):
            rows.append(["Source", item["ip"], item["packets"], item["bytes"], item["percentage"]])
        for item in stats.get("top_destination_ips", []):
            rows.append(["Destination", item["ip"], item["packets"], item["bytes"], item["percentage"]])
        filename = f"ip_address_statistics_{stamp}.csv"

    elif kind == "summary":
        headers = ["Metric", "Value", "Notes"]
        rows = [
            ["Total Packets Captured", stats.get("total_packets", 0), "Observed header metadata count"],
            ["TCP Packets", stats.get("tcp_packets", 0), "Transport protocol TCP"],
            ["UDP Packets", stats.get("udp_packets", 0), "Transport protocol UDP"],
            ["ICMP Packets", stats.get("icmp_packets", 0), "Control/diagnostic protocol ICMP"],
            ["Other Packets", stats.get("other_packets", 0), "ARP and other protocols"],
            ["Total Data Transferred (Bytes)", stats.get("total_bytes", 0), "Observed packet volume (not ISP speed)"],
            ["Average Packet Size (Bytes)", stats.get("average_packet_size", 0), "Mean captured packet length"],
            ["Incoming Packets", stats.get("incoming_packets", 0), "Destination matches monitored host"],
            ["Outgoing Packets", stats.get("outgoing_packets", 0), "Source matches monitored host"],
            ["Internal Packets", stats.get("internal_packets", 0), "Both source and destination match host"],
            ["Internal Bytes", stats.get("internal_bytes", 0), "Observed internal packet bytes"],
            ["Unique Source IPs", stats.get("unique_source_ips", 0), "Distinct observed source addresses"],
            ["Unique Destination IPs", stats.get("unique_destination_ips", 0), "Distinct observed destination addresses"],
        ]
        filename = f"traffic_summary_{stamp}.csv"
    else:
        raise ValueError(f"Unsupported report type: {report_type}")

    csv_text = _to_csv_string(headers, rows)
    _save_copy(filename, csv_text)
    return filename, csv_text

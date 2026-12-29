"""
packet_capture.py
-----------------
Thread-safe live packet capture controller built on Scapy.

Safety features:
- Background daemon thread keeps Flask responsive.
- Single-instance capture guard prevents duplicate threads.
- Bounded ring buffer (deque with maxlen) limits memory growth.
- store=False in Scapy prevents retaining raw packet objects or payloads.
- Explicit error reporting for Npcap, Administrator permissions, and missing interfaces.
"""

from __future__ import annotations

import threading
from collections import deque
from datetime import datetime, timezone
from typing import Any, Callable, Deque, Dict, List, Optional, Set

from network_utils import (
    SCAPY_AVAILABLE,
    get_environment_diagnostics,
    get_local_ip_addresses,
    list_network_interfaces,
)
from packet_analyzer import analyze_packet
from statistics import TrafficStatistics

try:
    from scapy.all import sniff  # type: ignore
    from scapy.error import Scapy_Exception  # type: ignore
except Exception:  # pragma: no cover
    sniff = None  # type: ignore
    Scapy_Exception = Exception  # type: ignore


PacketCallback = Callable[[Dict[str, Any]], None]
ErrorCallback = Callable[[str], None]
StatusCallback = Callable[[Dict[str, Any]], None]


class PacketCaptureEngine:
    """Manages authorized Scapy capture sessions with thread-safe storage."""

    def __init__(
        self,
        max_packets: int = 5000,
        on_packet: Optional[PacketCallback] = None,
        on_error: Optional[ErrorCallback] = None,
        on_status: Optional[StatusCallback] = None,
    ) -> None:
        self._lock = threading.Lock()
        self._packets: Deque[Dict[str, Any]] = deque(maxlen=max_packets)
        self._max_packets = max_packets
        self._packet_counter = 0

        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._is_capturing = False
        self._active_interface: Optional[str] = None
        self._started_at: Optional[str] = None
        self._last_error: Optional[str] = None
        self._local_ips: Set[str] = set()

        self.stats = TrafficStatistics(timeline_window=60)
        self._on_packet = on_packet
        self._on_error = on_error
        self._on_status = on_status

    def get_status(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "is_capturing": self._is_capturing,
                "interface": self._active_interface,
                "started_at": self._started_at,
                "last_error": self._last_error,
                "stored_packets": len(self._packets),
                "max_packets": self._max_packets,
                "mode": "live",
                "diagnostics": get_environment_diagnostics(),
            }

    def set_max_packets(self, max_packets: int) -> None:
        clamped = max(100, min(50000, int(max_packets)))
        with self._lock:
            if clamped == self._max_packets:
                return
            existing = list(self._packets)[-clamped:]
            self._packets = deque(existing, maxlen=clamped)
            self._max_packets = clamped

    def get_packets(
        self,
        search_ip: str = "",
        protocol: str = "ALL",
        sort_by: str = "id",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> Dict[str, Any]:
        with self._lock:
            items = list(self._packets)

        query = search_ip.strip().lower()
        proto_filter = protocol.strip().upper()

        if query:
            items = [
                p for p in items
                if query in str(p.get("source_ip", "")).lower()
                or query in str(p.get("destination_ip", "")).lower()
            ]
        if proto_filter and proto_filter != "ALL":
            items = [
                p for p in items
                if str(p.get("protocol", "")).upper() == proto_filter
                or str(p.get("transport", "")).upper() == proto_filter
            ]

        reverse = sort_dir.lower() != "asc"
        if sort_by == "size":
            items.sort(key=lambda p: int(p.get("size", 0)), reverse=reverse)
        elif sort_by == "timestamp":
            items.sort(key=lambda p: str(p.get("timestamp", "")), reverse=reverse)
        else:
            items.sort(key=lambda p: int(p.get("id", 0)), reverse=reverse)

        total = len(items)
        safe_page_size = max(10, min(200, int(page_size)))
        total_pages = max(1, (total + safe_page_size - 1) // safe_page_size)
        safe_page = max(1, min(total_pages, int(page)))
        start = (safe_page - 1) * safe_page_size
        end = start + safe_page_size

        return {
            "packets": items[start:end],
            "total": total,
            "page": safe_page,
            "page_size": safe_page_size,
            "total_pages": total_pages,
        }

    def get_all_packets(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self._packets)

    def clear(self) -> None:
        with self._lock:
            self._packets.clear()
            self._packet_counter = 0
        self.stats.reset()
        self._emit_status()

    def start(self, interface: Optional[str] = None) -> Dict[str, Any]:
        """Start packet capture in a single guarded background thread."""
        with self._lock:
            if self._is_capturing or (self._thread and self._thread.is_alive()):
                return {"ok": False, "error": "Capture is already running on an active thread."}

        if not SCAPY_AVAILABLE or sniff is None:
            msg = (
                "Scapy is not available in this Python environment. "
                "Install dependencies with: pip install -r backend/requirements.txt"
            )
            self._record_error(msg)
            return {"ok": False, "error": msg}

        diagnostics = get_environment_diagnostics()
        if diagnostics["os"].lower().startswith("windows") and not diagnostics["npcap_installed"]:
            msg = (
                "Npcap is required on Windows 10 to capture live packets. "
                "Install Npcap from https://npcap.com/ with WinPcap API-compatible mode enabled."
            )
            self._record_error(msg)
            return {"ok": False, "error": msg}

        available = list_network_interfaces()
        if not available:
            msg = "No authorized network interfaces were detected on this machine."
            self._record_error(msg)
            return {"ok": False, "error": msg}

        target_iface = interface
        if not target_iface:
            target_iface = available[0]["id"]
        else:
            valid_ids = {item["id"] for item in available} | {item["name"] for item in available}
            if target_iface not in valid_ids:
                msg = f"Selected network interface '{target_iface}' was not found."
                self._record_error(msg)
                return {"ok": False, "error": msg}

        local_ips = get_local_ip_addresses(target_iface)

        with self._lock:
            self._stop_event.clear()
            self._active_interface = target_iface
            self._local_ips = local_ips
            self._started_at = datetime.now(timezone.utc).isoformat()
            self._last_error = None
            self._is_capturing = True
            self._thread = threading.Thread(
                target=self._capture_loop,
                args=(target_iface,),
                name="ScapyPacketCaptureThread",
                daemon=True,
            )
            self._thread.start()

        self._emit_status()
        return {"ok": True, "status": self.get_status()}

    def stop(self) -> Dict[str, Any]:
        """Safely signal the capture thread to stop and wait for clean exit."""
        self._stop_event.set()
        thread: Optional[threading.Thread]
        with self._lock:
            thread = self._thread

        if thread and thread.is_alive() and thread is not threading.current_thread():
            thread.join(timeout=2.5)

        with self._lock:
            self._is_capturing = False
            self._thread = None

        self._emit_status()
        return {"ok": True, "status": self.get_status()}

    def _capture_loop(self, interface: str) -> None:
        try:
            # Using a short timeout loop guarantees Stop Capture exits within ~0.5s
            # on Windows 10 Npcap even when zero packets are arriving on the adapter.
            while not self._stop_event.is_set():
                sniff(
                    iface=interface,
                    prn=self._handle_packet,
                    store=False,  # CRITICAL: never retain raw packet payloads in RAM
                    timeout=0.5,
                )
        except PermissionError:
            self._record_error(
                "Permission denied while opening raw socket. On Windows 10, run VS Code/Terminal "
                "as Administrator. On Linux/macOS, grant CAP_NET_RAW or run with sudo."
            )
        except Scapy_Exception as exc:
            self._record_error(f"Scapy capture error on '{interface}': {exc}")
        except OSError as exc:
            self._record_error(f"Network interface error on '{interface}': {exc}")
        except Exception as exc:
            self._record_error(f"Unexpected capture failure: {exc}")
        finally:
            with self._lock:
                self._is_capturing = False
                self._thread = None
            self._emit_status()

    def _handle_packet(self, raw_packet: Any) -> None:
        if self._stop_event.is_set():
            return

        with self._lock:
            next_id = self._packet_counter + 1
            local_ips = set(self._local_ips)

        parsed = analyze_packet(raw_packet, next_id, local_ips)
        if parsed is None:
            return

        with self._lock:
            self._packet_counter = next_id
            self._packets.append(parsed)

        self.stats.record(parsed)

        if self._on_packet:
            self._on_packet(parsed)

    def _record_error(self, message: str) -> None:
        with self._lock:
            self._last_error = message
            self._is_capturing = False
        if self._on_error:
            self._on_error(message)
        self._emit_status()

    def _emit_status(self) -> None:
        if self._on_status:
            self._on_status(self.get_status())

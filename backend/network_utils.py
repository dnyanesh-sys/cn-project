"""
network_utils.py
----------------
Network interface discovery, local IP resolution, and capture environment
diagnostics for Windows 10 (Npcap), Linux, and macOS.

This module inspects ONLY local interface metadata required to bind an
authorized capture session. It does not perform scanning or probing.
"""

from __future__ import annotations

import ctypes
import os
import platform
import socket
import sys
from typing import Any, Dict, List, Set

try:
    import psutil  # type: ignore
except ImportError:
    psutil = None

try:
    from scapy.all import get_if_addr, get_if_list, conf  # type: ignore
    SCAPY_AVAILABLE = True
    SCAPY_IMPORT_ERROR = None
except Exception as exc:  # pragma: no cover - environment dependent
    SCAPY_AVAILABLE = False
    SCAPY_IMPORT_ERROR = str(exc)
    get_if_addr = None  # type: ignore
    get_if_list = None  # type: ignore
    conf = None  # type: ignore


def is_admin() -> bool:
    """Return True if the current process has elevated packet-capture privileges."""
    system = platform.system().lower()
    if system == "windows":
        try:
            return bool(ctypes.windll.shell32.IsUserAnAdmin())
        except Exception:
            return False
    # POSIX (Linux / macOS)
    try:
        return os.geteuid() == 0
    except AttributeError:
        return False


def is_npcap_installed() -> bool:
    """Best-effort check for Npcap installation on Windows 10/11."""
    if platform.system().lower() != "windows":
        return True  # Not required on Linux/macOS (libpcap/AF_PACKET used instead)

    system_root = os.environ.get("SystemRoot", r"C:\Windows")
    candidates = [
        os.path.join(system_root, "System32", "Npcap", "wpcap.dll"),
        os.path.join(system_root, "SysWOW64", "Npcap", "wpcap.dll"),
        os.path.join(system_root, "System32", "wpcap.dll"),
    ]
    return any(os.path.isfile(path) for path in candidates)


def get_environment_diagnostics() -> Dict[str, Any]:
    """Return structured diagnostics explaining whether live capture can start."""
    system = platform.system()
    admin = is_admin()
    npcap = is_npcap_installed()
    reasons: List[str] = []

    if not SCAPY_AVAILABLE:
        reasons.append(
            f"Scapy is not installed or failed to import ({SCAPY_IMPORT_ERROR}). "
            "Run: pip install -r backend/requirements.txt"
        )
    if system.lower() == "windows" and not npcap:
        reasons.append(
            "Npcap driver was not detected. Install Npcap from https://npcap.com/ "
            "with 'Install Npcap in WinPcap API-compatible Mode' enabled."
        )
    if not admin:
        if system.lower() == "windows":
            reasons.append(
                "Administrator privileges are recommended for reliable capture on Windows 10. "
                "Restart VS Code or Command Prompt as Administrator."
            )
        else:
            reasons.append(
                "Elevated privileges (root or CAP_NET_RAW) are required to open raw sockets on Linux/macOS."
            )

    can_capture = SCAPY_AVAILABLE and (system.lower() != "windows" or npcap) and (admin or system.lower() == "windows")

    return {
        "runtime": "python-flask-scapy",
        "os": f"{system} {platform.release()}",
        "python_version": sys.version.split()[0],
        "scapy_available": SCAPY_AVAILABLE,
        "npcap_installed": npcap,
        "is_admin": admin,
        "can_capture_live": can_capture,
        "issues": reasons,
    }


def _get_psutil_interfaces() -> Dict[str, Dict[str, Any]]:
    """Collect IPv4/IPv6/MAC/up metadata via psutil if available."""
    results: Dict[str, Dict[str, Any]] = {}
    if psutil is None:
        return results

    addrs = psutil.net_if_addrs()
    stats = psutil.net_if_stats()

    for name, addr_list in addrs.items():
        ipv4 = ""
        ipv6 = ""
        mac = ""
        for addr in addr_list:
            family_name = getattr(addr.family, "name", str(addr.family))
            if addr.family == socket.AF_INET:
                ipv4 = addr.address
            elif addr.family == socket.AF_INET6 and not ipv6:
                ipv6 = addr.address.split("%")[0]
            elif "LINK" in family_name or "PACKET" in family_name:
                mac = addr.address

        stat = stats.get(name)
        is_up = bool(stat.isup) if stat else True
        is_loopback = name.lower().startswith("lo") or ipv4.startswith("127.")

        results[name] = {
            "id": name,
            "name": name,
            "description": name,
            "ip": ipv4 or "—",
            "ipv6": ipv6 or "",
            "mac": mac or "—",
            "is_up": is_up,
            "is_loopback": is_loopback,
        }
    return results


def list_network_interfaces() -> List[Dict[str, Any]]:
    """
    Detect available authorized network interfaces using Scapy and psutil.
    Returns Windows-friendly names/descriptions when running on Windows 10.
    """
    interfaces: List[Dict[str, Any]] = []
    seen: Set[str] = set()
    psutil_map = _get_psutil_interfaces()

    psutil_by_ip = {
        info["ip"]: info for info in psutil_map.values() if info.get("ip") and info["ip"] != "—"
    }

    if SCAPY_AVAILABLE and conf is not None:
        # Scapy's conf.ifaces provides friendly descriptions on Windows (Npcap)
        try:
            for _, iface in conf.ifaces.items():
                iface_name = str(getattr(iface, "name", "") or "")
                network_name = str(getattr(iface, "network_name", "") or iface_name)
                description = str(getattr(iface, "description", "") or iface_name)
                ip_addr = str(getattr(iface, "ip", "") or "")
                mac_addr = str(getattr(iface, "mac", "") or "")

                key = network_name or iface_name
                if not key or key in seen:
                    continue
                seen.add(key)

                ps_info = (
                    psutil_map.get(iface_name)
                    or psutil_map.get(description)
                    or psutil_by_ip.get(ip_addr)
                    or {}
                )
                resolved_ip = ip_addr if ip_addr and ip_addr != "0.0.0.0" else ps_info.get("ip", "—")
                resolved_mac = mac_addr or ps_info.get("mac", "—")
                if resolved_mac == "00:00:00:00:00:00":
                    resolved_mac = "—"
                is_loopback = (
                    "loopback" in description.lower()
                    or iface_name.lower() in {"lo", "lo0"}
                    or resolved_ip.startswith("127.")
                )

                interfaces.append({
                    "id": network_name,
                    "name": iface_name or description,
                    "description": description or iface_name,
                    "ip": resolved_ip or "—",
                    "ipv6": ps_info.get("ipv6", ""),
                    "mac": resolved_mac,
                    "is_up": ps_info.get("is_up", True),
                    "is_loopback": is_loopback,
                })
        except Exception:
            pass

        # Fallback to plain get_if_list() if conf.ifaces was empty
        if not interfaces and get_if_list is not None:
            try:
                for iface_name in get_if_list():
                    if iface_name in seen:
                        continue
                    seen.add(iface_name)
                    ip_addr = "—"
                    if get_if_addr is not None:
                        try:
                            candidate = get_if_addr(iface_name)
                            if candidate and candidate != "0.0.0.0":
                                ip_addr = candidate
                        except Exception:
                            pass
                    ps_info = psutil_map.get(iface_name, {})
                    interfaces.append({
                        "id": iface_name,
                        "name": iface_name,
                        "description": ps_info.get("description", iface_name),
                        "ip": ip_addr if ip_addr != "—" else ps_info.get("ip", "—"),
                        "ipv6": ps_info.get("ipv6", ""),
                        "mac": ps_info.get("mac", "—"),
                        "is_up": ps_info.get("is_up", True),
                        "is_loopback": iface_name.lower().startswith("lo") or ip_addr.startswith("127."),
                    })
            except Exception:
                pass

    # Merge any interfaces visible only to psutil
    for name, info in psutil_map.items():
        if name not in seen:
            interfaces.append(info)
            seen.add(name)

    # Sort: active non-loopback interfaces with an IPv4 address first
    interfaces.sort(
        key=lambda item: (
            item["is_loopback"],
            not item["is_up"],
            item["ip"] in {"", "—"},
            item["name"].lower(),
        )
    )
    return interfaces


def get_local_ip_addresses(selected_interface: str | None = None) -> Set[str]:
    """
    Collect local IPv4/IPv6 addresses used to classify packets as
    incoming, outgoing, or internal host traffic.
    """
    local_ips: Set[str] = {"127.0.0.1", "::1"}

    for iface in list_network_interfaces():
        if selected_interface and iface["id"] != selected_interface and iface["name"] != selected_interface:
            continue
        if iface["ip"] and iface["ip"] not in {"—", "0.0.0.0"}:
            local_ips.add(iface["ip"])
        if iface.get("ipv6"):
            local_ips.add(iface["ipv6"])

    # Also resolve primary outbound host IP without sending packets
    try:
        hostname_ips = socket.gethostbyname_ex(socket.gethostname())[2]
        local_ips.update(hostname_ips)
    except Exception:
        pass

    return local_ips

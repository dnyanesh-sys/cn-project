# ACADEMIC PROJECT REPORT: NETWORK TRAFFIC ANALYZER USING PYTHON

**Subject:** Computer Networks (3rd-Year Engineering — Individual Academic Project)
**Title:** Network Traffic Analyzer — Real-Time Network Monitoring and Packet Analysis
**Technology Stack:** Python, Flask, Flask-SocketIO, Scapy, Npcap, React, TypeScript, Recharts, CSV

---

## 1. Project Abstract

Modern computer networks carry diverse protocol traffic including TCP, UDP, ICMP, DNS, ARP, HTTP, and HTTPS across shared local and wide-area links. Understanding how packets move across these layers is essential for computer networks education, troubleshooting, and defensive visibility. This project presents the **Network Traffic Analyzer**, a web-based monitoring application that captures packets from an authorized network interface using Python Scapy, extracts **strictly header-level metadata** (timestamps, IP addresses, protocol classification, ports, packet sizes, and traffic direction), computes thread-safe statistics using Python collections, and streams real-time updates to an interactive cybersecurity dashboard. Sensitive application payloads, passwords, and authentication tokens are intentionally ignored (`store=False`). Users can search and filter packets, visualize protocol distributions and traffic over time, rank frequently observed IP addresses, and export CSV reports for offline analysis.

---

## 2. Introduction

Every network interaction—loading a web page, resolving a domain name, or checking connectivity with `ping`—is carried out by encapsulating data into packets governed by OSI and TCP/IP layered protocols. Students often learn these protocols purely from textbook diagrams without seeing live packet headers in motion. Professional packet analyzers like Wireshark are powerful but can feel overwhelming to beginners. This project bridges that gap by building a focused, modular, web-based Network Traffic Analyzer using Python on the backend and a clean, interactive dashboard on the frontend.

---

## 3. Problem Statement

Engineering students and novice administrators lack a lightweight, beginner-friendly, browser-based tool that simultaneously:
1. Captures real packet metadata safely from an authorized local network interface without exposing raw payloads or credentials.
2. Classifies common network and transport protocols (`TCP`, `UDP`, `ICMP`, `DNS`, `ARP`, `HTTP`, `HTTPS`, `Other`) automatically.
3. Visualizes live protocol distributions, packet-size histograms, traffic trends, and IP frequencies without complex manual display filters.
4. Exports structured CSV reports suitable for academic lab documentation.

---

## 4. Project Objectives

- Detect authorized local network interfaces and validate capture prerequisites (Scapy, Npcap on Windows 10, privileges).
- Capture live packet headers safely in a background thread without blocking the Flask web server or duplicating threads.
- Extract metadata only: Packet ID, timestamp, source IP, destination IP, protocol, source port, destination port, packet size (bytes), and traffic direction.
- Maintain bounded, thread-safe in-memory storage and real-time aggregated statistics using Python `collections.deque` and `collections.Counter`.
- Deliver real-time updates to a responsive web dashboard featuring Overview cards, Live Packet Monitoring table, Protocol Analysis charts, IP Address Analysis, Network Statistics, CSV Export Reports, and Settings.
- Provide clear separation between genuine Live Mode and Demo Simulation Mode.
- Produce complete Windows 10 installation guides and academic documentation.

---

## 5. Existing System

Existing solutions include:
- **CLI Tools (`tcpdump`, `netstat`)**: Lightweight and accurate, but output raw scrolling text with no built-in graphical summaries or CSV report generator.
- **Full Protocol Analyzers (Wireshark)**: Industry-standard deep inspection, yet steep learning curve and displays full packet payloads by default unless carefully restricted.
- **Static Educational Diagrams**: Illustrate concepts clearly, but do not respond to live authorized traffic or support real filtering and export.

**Drawbacks:** High cognitive load for beginners, lack of simple web-based visualization, and risk of accidentally exposing private payloads when teaching header concepts.

---

## 6. Proposed System

The proposed **Network Traffic Analyzer** combines a clean Python backend architecture with a modern web dashboard:
- **Privacy-First Header Inspection**: Uses Scapy with `store=False` so packet payloads are never kept in RAM or transmitted to the frontend.
- **Modular Python Backend**: Separates interface discovery (`network_utils.py`), packet parsing (`packet_analyzer.py`), statistics (`statistics.py`), capture threading (`packet_capture.py`), CSV exports (`export_utils.py`), and HTTP/WebSocket serving (`app.py`).
- **Interactive Cybersecurity Dashboard**: Displays live KPI cards, searchable/filterable/sortable/paginated packet tables, interactive Recharts visualizations, and one-click CSV downloads.
- **Honest Diagnostics**: Detects missing Npcap, Scapy, or Administrator privileges and clearly distinguishes observed packet volume from ISP internet speed.

---

## 7. System Requirements

### Hardware Requirements
- Processor: Dual-core Intel/AMD x64 CPU or better (2.0 GHz+)
- RAM: 4 GB minimum (8 GB recommended)
- Storage: 500 MB free space (for Python virtual environment, packages, and CSV exports)
- Network: Active Ethernet or Wi-Fi adapter authorized for monitoring

### Software Requirements
- Operating System: Windows 10 (64-bit) — also compatible with Linux/macOS
- Python: Version 3.10 or 3.11+
- Packet Driver (Windows): **Npcap** installed with *WinPcap API-compatible Mode* enabled
- Python Libraries: `Flask`, `Flask-Cors`, `Flask-SocketIO`, `scapy`, `psutil`
- Frontend: Modern web browser (Chrome, Edge, Firefox) + Node.js 18+ (only if running the React dev server locally)
- IDE: Visual Studio Code (launched as Administrator on Windows for live capture)

---

## 8. System Architecture

```text
+-------------------------------------------------------------------+
|                     Authorized Host Interface                     |
|                  (Wi-Fi / Ethernet via Npcap)                     |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                  backend/packet_capture.py                        |
|   Scapy sniff(iface=..., store=False, stop_filter=stop_event)     |
|   Single daemon thread  ·  Bounded deque(maxlen=5000)             |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                  backend/packet_analyzer.py                       |
|   Header-only metadata extraction (NO payloads / NO passwords)    |
|   Identifies: TCP, UDP, ICMP, DNS, ARP, HTTP, HTTPS, Other        |
+---------------------------------+---------------------------------+
                                  |
                  +---------------+---------------+
                  |                               |
                  v                               v
+---------------------------------+  +------------------------------+
|     backend/statistics.py       |  |   backend/export_utils.py    |
|  Thread-safe Counter & timeline |  |   Generates CSV reports in   |
|  Unique/Top IPs & size buckets  |  |   exports/ & HTTP downloads  |
+-----------------+---------------+  +--------------+---------------+
                  |                                 |
                  +---------------+-----------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                        backend/app.py                             |
|        Flask REST API (/api/*) + Flask-SocketIO Events            |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                  Interactive Web Dashboard (React)                |
|  Overview · Live Table · Protocols · IPs · Stats · Exports · Docs |
+-------------------------------------------------------------------+
```

---

## 9. Data Flow Diagram (DFD)

### Level 0 (Context Diagram)
```text
[User] --(Select Interface, Start/Stop, Filters, Export)--> [Network Traffic Analyzer]
[Authorized NIC] --(Raw Frame Headers)--> [Network Traffic Analyzer]
[Network Traffic Analyzer] --(Live Metadata, Charts, CSV Reports)--> [User]
```

### Level 1 (Process Flow)
```text
(1.0 Interface Discovery) --> Interface List --> [User]
[Authorized NIC] --> (2.0 Packet Capture) --> Packet Object
Packet Object --> (3.0 Header Analysis) --> Metadata Record
Metadata Record --> [D1: Bounded Packet Buffer]
Metadata Record --> (4.0 Statistics Aggregation) --> [D2: Stats Counters & Timeline]
[D1] --> (5.0 Search/Filter/Sort/Paginate) --> Live Packet Table
[D2] --> (6.0 Visualization Engine) --> Charts & KPI Cards
[D1, D2] --> (7.0 CSV Export Module) --> CSV Files in exports/
```

---

## 10. Module Description

1. **`backend/network_utils.py`**: Discovers local network interfaces using Scapy (`conf.ifaces` / `get_if_list()`) and `psutil`, resolves local IPv4/IPv6 addresses for direction classification, and checks Npcap installation and Administrator privileges.
2. **`backend/packet_analyzer.py`**: Parses only L2/L3/L4 packet headers (`ARP`, `IP`, `IPv6`, `TCP`, `UDP`, `ICMP`, `DNS`) to extract packet metadata and map well-known ports (`53 -> DNS`, `80/8080 -> HTTP`, `443/8443 -> HTTPS`).
3. **`backend/statistics.py`**: Thread-safe accumulator using `threading.Lock`, `collections.Counter`, and `collections.deque(maxlen=60)`. Computes protocol percentages, transport counts, incoming/outgoing totals, average packet size, packet size histogram buckets, unique/top IPs, and per-second time series.
4. **`backend/packet_capture.py`**: Manages a single guarded background daemon thread running `scapy.all.sniff(..., store=False)`. Enforces bounded memory (`deque(maxlen=N)`), clean `threading.Event` stopping, and clear error handling for permission/Npcap/interface failures.
5. **`backend/export_utils.py`**: Generates RFC-4180 CSV reports for packet details, protocol stats, IP stats, and traffic summaries, writing timestamped backups to `exports/`.
6. **`backend/app.py`**: Flask and Flask-SocketIO server exposing REST endpoints and pushing live `packet_captured`, `stats_update`, `capture_status`, and `capture_error` events.
7. **Frontend Dashboard (`src/`)**: Modular React + TypeScript + Recharts UI featuring all 7 sections (`Overview`, `Live Packet Monitoring`, `Protocol Analysis`, `IP Address Analysis`, `Network Statistics`, `Export Reports`, `Settings`).

---

## 11. Algorithms

### Algorithm 1: Header-Only Packet Classification
```text
Input:  Scapy packet P, sequence packet_id, set local_ips
Output: Metadata dictionary M (or None)

1. size <- len(P); timestamp <- current UTC ISO time
2. Initialize src_ip="—", dst_ip="—", transport="Other", ports=None
3. If P has ARP layer:
       src_ip <- P[ARP].psrc; dst_ip <- P[ARP].pdst; transport <- "ARP"
   Else if P has IP layer:
       src_ip <- P[IP].src; dst_ip <- P[IP].dst
   Else if P has IPv6 layer:
       src_ip <- P[IPv6].src; dst_ip <- P[IPv6].dst
4. If P has TCP layer:
       transport <- "TCP"; src_port <- P[TCP].sport; dst_port <- P[TCP].dport
   Else if P has UDP layer:
       transport <- "UDP"; src_port <- P[UDP].sport; dst_port <- P[UDP].dport
   Else if P has ICMP layer:
       transport <- "ICMP"
5. If P has DNS layer OR port 53 in {src_port, dst_port}: protocol <- "DNS"
   Else if transport == "TCP" and {443, 8443} intersects ports: protocol <- "HTTPS"
   Else if transport == "TCP" and {80, 8080, 8000, 8888} intersects ports: protocol <- "HTTP"
   Else: protocol <- transport
6. If src_ip in local_ips and dst_ip not in local_ips: direction <- "outgoing"
   Else if dst_ip in local_ips and src_ip not in local_ips: direction <- "incoming"
   Else if both in local_ips: direction <- "internal"
   Else: direction <- "unknown"
7. Return M (strictly omitting raw payload bytes)
```

### Algorithm 2: Thread-Safe Capture Lifecycle
```text
Start(interface):
  1. Acquire lock; if is_capturing or thread.is_alive(): return error (prevent duplicate thread)
  2. Verify Scapy is imported, Npcap exists (on Windows), and interface is in list_network_interfaces()
  3. Clear stop_event; set is_capturing <- True; spawn daemon thread running sniff(..., store=False)
  4. Emit capture_status event

Stop():
  1. Set stop_event (triggers stop_filter in Scapy sniff)
  2. Join capture thread with timeout 2.5s
  3. Acquire lock; set is_capturing <- False; thread <- None
  4. Emit capture_status and final stats_update
```

---

## 12. Implementation Highlights

- **Memory Bounding**: Using `collections.deque(maxlen=max_packets)` prevents RAM exhaustion during long capture sessions.
- **No Raw Payloads**: Setting `store=False` in Scapy and discarding payload layers protects user privacy by construction.
- **Concurrency Safety**: All reads and writes to the packet buffer and counters are guarded by `threading.Lock`, allowing Flask request threads and the Socket.IO broadcaster thread to read safely while the capture thread appends.
- **Clear Mode Separation**: Live Mode never mixes simulated data; Demo Mode is explicitly labeled and isolated for UI inspection in environments without raw-socket access.

---

## 13. Testing Matrix

| # | Test Case | Expected Result | Status on Local Windows 10 Host |
| - | --------- | --------------- | ------------------------------- |
| 1 | Start Flask server | Listens on `http://127.0.0.1:5000`; `/api/health` returns `ok: true` | Verify after local setup |
| 2 | Frontend connects to backend | Interface list loads and connection state reads Ready | Verify after local setup |
| 3 | Interface detection | Lists Ethernet / Wi-Fi / Loopback with IP addresses | Verified on Linux preview; verify on Windows 10 |
| 4 | Start capture | Single thread starts; button switches to Stop Capture | Verify with Admin + Npcap |
| 5 | Stop capture | Capture stops cleanly and emits final stats | Verify with Admin + Npcap |
| 6 | TCP / HTTPS identification | Browsing HTTPS site records TCP/HTTPS on port 443 | Verify with Admin + Npcap |
| 7 | UDP / DNS identification | Running `nslookup` records UDP/DNS on port 53 | Verify with Admin + Npcap |
| 8 | ICMP identification | Running `ping 1.1.1.1` records ICMP packets | Verify with Admin + Npcap |
| 9 | Source/Destination IP accuracy | Matches host LAN IP and remote server IP | Verify with Admin + Npcap |
| 10 | Packet size display | Displays accurate integer byte length | Verify with Admin + Npcap |
| 11 | Dashboard statistics update | KPI cards increment in real time | Verify in Demo & Live Mode |
| 12 | Charts update automatically | Pie, line, bar, and histogram charts redraw smoothly | Verify in Demo & Live Mode |
| 13 | Search, filter, sort, pagination | Filters by IP and protocol; sorts by size/time/ID | Verify in Demo & Live Mode |
| 14 | CSV export | Valid CSV downloads for packets, protocols, IPs, summary | Verify in Demo & Live Mode |

*Note: Per engineering integrity rules, live packet capture is verified only once executed on an authorized physical interface with Npcap and elevated privileges.*

---

## 14. Results

*Record your actual screenshots and measured observations after running on your Windows 10 machine:*
- Total packets captured during test session: `__________`
- Capture duration & selected interface: `__________`
- Breakdown observed: TCP `____` | UDP `____` | ICMP `____` | DNS `____` | HTTPS `____` | ARP `____`
- Average packet size: `______ B`
- Sample exported CSV saved at: `exports/packet_details_YYYYMMDD_HHMMSS.csv`

---

## 15. Advantages

1. Beginner-friendly, clean web interface instead of overwhelming raw CLI logs.
2. Strictly privacy-preserving (header metadata only, no credentials or payloads).
3. Modular architecture easy to read, test, and explain during engineering viva.
4. Built-in error diagnostics for Windows 10 Npcap and privilege issues.
5. One-click CSV report exports for lab notebooks and spreadsheet analysis.
6. Thread-safe, bounded-memory design keeps the UI responsive.

---

## 16. Limitations

1. Live capture requires elevated privileges (Administrator on Windows 10 / root or `CAP_NET_RAW` on Linux).
2. Cannot capture encrypted TLS payload contents (and intentionally avoids payload inspection).
3. Traffic statistics reflect only packets visible on the selected local interface, not full ISP bandwidth or other VLAN segments.
4. Very high packet rates (gigabit links) may require C-level capture filters (BPF) or dedicated ring buffers beyond pure Python callbacks.
5. Hosted web previews without raw sockets cannot sniff user LAN traffic directly; the Python backend must run locally.

---

## 17. Future Enhancements

- Optional BPF (Berkeley Packet Filter) input field (e.g., `tcp port 443`) to filter at kernel level.
- Configurable alert thresholds for sudden packet spikes or unusual ICMP bursts.
- PCAP metadata import for offline academic lab exercises.
- Session comparison view comparing two exported CSV capture runs.
- IPv6-specific subnet summary charts and TCP flag state breakdown (`SYN`, `ACK`, `FIN`, `RST`).

---

## 18. Conclusion

The **Network Traffic Analyzer** successfully demonstrates core Computer Networks concepts—layered encapsulation, protocol identification, addressing, packet sizing, traffic direction, and real-time telemetry—through a practical, ethically designed Python and web application. By combining Scapy header-only capture, thread-safe statistics using Python collections, Flask-SocketIO real-time streaming, and an interactive dashboard with CSV export, it serves both as an effective learning tool and a complete individual engineering project.

---

## 19. References

1. Kurose, J. F., & Ross, K. W. *Computer Networking: A Top-Down Approach* (8th ed.). Pearson.
2. Tanenbaum, A. S., Feamster, N., & Wetherall, D. *Computer Networks* (6th ed.). Pearson.
3. Scapy Official Documentation — [https://scapy.readthedocs.io/](https://scapy.readthedocs.io/)
4. Npcap Packet Capture Driver for Windows — [https://npcap.com/](https://npcap.com/)
5. Flask Documentation — [https://flask.palletsprojects.com/](https://flask.palletsprojects.com/)
6. Flask-SocketIO Documentation — [https://flask-socketio.readthedocs.io/](https://flask-socketio.readthedocs.io/)
7. IANA Service Name and Transport Protocol Port Number Registry — [https://www.iana.org/assignments/service-names-port-numbers/](https://www.iana.org/assignments/service-names-port-numbers/)
8. RFC 791 (IPv4), RFC 792 (ICMP), RFC 793 (TCP), RFC 768 (UDP), RFC 826 (ARP), RFC 1035 (DNS).

---

## 20. 30 Computer Networks Viva Questions & Answers

**Q1. What is a packet in computer networks?**
A packet is a formatted unit of data transmitted over a packet-switched network. It consists of header metadata (addresses, protocol, ports, control flags) and a payload.

**Q2. What is the difference between a frame, packet, and segment?**
A *segment* (TCP) or *datagram* (UDP) belongs to the Transport layer, a *packet* belongs to the Network layer (IP), and a *frame* belongs to the Data Link layer (Ethernet).

**Q3. Why did you choose Scapy for packet capturing?**
Scapy is a mature Python library that accesses network interfaces through Npcap/libpcap and provides clean object-oriented layer checks (`haslayer(TCP)`, `haslayer(IP)`, `haslayer(DNS)`).

**Q4. Why is Npcap required on Windows 10?**
Windows does not include a built-in user-space packet capture library like Linux's libpcap/AF_PACKET. Npcap installs a kernel driver and WinPcap-compatible API so Scapy can read raw frames from authorized interfaces.

**Q5. Why must "WinPcap API-compatible Mode" be enabled when installing Npcap?**
Many Python/Scapy versions look for the legacy `wpcap.dll` interface provided by WinPcap compatibility mode.

**Q6. Why are Administrator privileges required for packet capture?**
Opening raw network sockets lets a process observe traffic beyond its own application socket. Operating systems restrict this to privileged users for security.

**Q7. Why does your analyzer set `store=False` in Scapy's `sniff()`?**
To avoid storing raw packet objects (and payloads) in memory. It prevents RAM exhaustion during long captures and enforces our header-only privacy guarantee.

**Q8. What is the difference between TCP and UDP?**
TCP is connection-oriented and reliable (uses 3-way handshake, sequence numbers, ACKs, retransmissions). UDP is connectionless, low-overhead, and unreliable (used for DNS, streaming, VoIP).

**Q9. Explain the TCP 3-way handshake.**
1) Client sends `SYN`. 2) Server replies `SYN-ACK`. 3) Client replies `ACK`. After this, bidirectional data transfer begins.

**Q10. What is ICMP used for?**
Internet Control Message Protocol carries diagnostic and error messages such as Echo Request/Reply (`ping`), Destination Unreachable, and Time Exceeded (`traceroute`).

**Q11. What is ARP and which layer does it operate at?**
Address Resolution Protocol maps a known IPv4 address to a physical MAC address on the local LAN segment. It operates between Layer 2 (Data Link) and Layer 3 (Network).

**Q12. How does your application identify HTTP, HTTPS, and DNS packets?**
By inspecting header layers and well-known ports: DNS uses the DNS layer or port `53`; HTTP uses TCP ports `80/8080/8000/8888`; HTTPS uses TCP ports `443/8443`.

**Q13. What is the difference between an IP address and a port number?**
An IP address identifies a host/interface on the network (Layer 3), while a port number (0–65535) identifies a specific process or service on that host (Layer 4).

**Q14. What are ephemeral ports?**
Temporary client-side ports (typically 49152–65535) assigned automatically by the OS when initiating outbound TCP/UDP connections.

**Q15. How do you distinguish incoming traffic from outgoing traffic?**
By comparing each packet's source and destination IPs against the monitored host's local IP addresses. If source is local and destination is remote, it is outgoing; the reverse is incoming.

**Q16. Why is packet capturing run in a background thread?**
Scapy's `sniff()` is blocking. Running it in a separate daemon thread keeps Flask responsive to HTTP requests, Stop commands, filters, and CSV downloads.

**Q17. How do you prevent duplicate capture threads?**
Using a `threading.Lock` guard checking both `self._is_capturing` and `self._thread.is_alive()` before spawning a new thread.

**Q18. How do you stop packet capturing safely?**
A `threading.Event` (`_stop_event`) is set by `/api/capture/stop`. Scapy checks it via `stop_filter=lambda _: self._stop_event.is_set()`, exits cleanly, and the controller joins the thread.

**Q19. Why use `collections.deque(maxlen=5000)` instead of a plain Python list?**
A bounded `deque` automatically discards the oldest metadata entry in O(1) time once capacity is reached, keeping memory usage predictable.

**Q20. How does `collections.Counter` help in statistics?**
`Counter` efficiently tallies protocol occurrences and IP frequencies and provides `.most_common(N)` for ranking top talkers cleanly.

**Q21. Why is `threading.Lock` needed when updating statistics?**
Multiple threads (capture thread, REST request thread, Socket.IO broadcaster thread) access shared counters concurrently. A lock prevents race conditions and inconsistent snapshots.

**Q22. What is the difference between REST API and WebSockets / Socket.IO?**
REST is request-response (client asks, server replies). WebSockets/Socket.IO keep a persistent bidirectional channel so the backend can push newly captured packets instantly.

**Q23. Why is observed packet bytes/second NOT equal to ISP internet speed?**
It only measures the traffic generated or received by the host during capture—not the maximum capacity of the broadband link or traffic from other devices on a switched network.

**Q24. What is the typical maximum Ethernet payload size (MTU)?**
1500 bytes (excluding the 14-byte Ethernet header and 4-byte FCS trailer). Larger frames are typically jumbo frames or offloaded virtual segments.

**Q25. Why can't this tool read HTTPS request bodies or passwords?**
HTTPS encrypts application data using TLS between client and server. Moreover, this tool explicitly ignores packet payloads for ethical and academic compliance.

**Q26. What is a loopback interface (`127.0.0.1` / `lo`)?**
A virtual network interface used for internal communication between processes on the same machine; traffic never leaves the host hardware.

**Q27. What is promiscuous mode?**
A network adapter setting that passes all observed frames on the LAN segment to the CPU, not just frames addressed to its own MAC. On modern switched LANs, unicast traffic for other hosts is normally isolated by the switch.

**Q28. What is the difference between IPv4 and IPv6 header handling?**
IPv4 uses 32-bit addresses (`IP` layer in Scapy), while IPv6 uses 128-bit addresses (`IPv6` layer in Scapy). Our analyzer checks both layers.

**Q29. What is a Berkeley Packet Filter (BPF)?**
A kernel-level filter syntax (e.g., `tcp port 443` or `icmp`) evaluated before copying packets to user space, dramatically lowering CPU overhead on busy links.

**Q30. What ethical rules govern network traffic monitoring?**
Only monitor networks and devices you own or have explicit written authorization to inspect. Collect the minimum metadata required, never capture credentials or private payloads, and never run unauthorized scans or attacks.

# NETWORK TRAFFIC ANALYZER

**Real-Time Network Monitoring and Packet Analysis (Computer Networks Academic Project)**

A modular, header-metadata-only network traffic analyzer featuring a **Python Flask + Flask-SocketIO + Scapy** backend for real packet capture on authorized Windows 10/Linux/macOS interfaces, paired with a responsive **React + TypeScript + Recharts** dashboard.

> **Important Educational & Security Notice**
> Capture traffic **only** on devices and networks you own or have explicit permission to monitor.
> This project inspects **header metadata only** (`timestamp`, `source_ip`, `destination_ip`, `protocol`, `source_port`, `destination_port`, `packet_size`, `direction`). It **never** extracts, stores, or displays packet payloads, passwords, cookies, or authentication tokens.

---

## 1. Project Folder Structure

```text
network-traffic-analyzer/
├── backend/
│   ├── app.py                # Flask + Flask-SocketIO + SSE (/api/stream) server
│   ├── packet_capture.py     # Thread-safe Scapy background capture engine (0.5s clean stop)
│   ├── packet_analyzer.py    # Header-only packet parser (TCP/UDP/ICMP/DNS/ARP/HTTP/HTTPS)
│   ├── network_utils.py      # Interface detection, local IP lookup, Npcap & Admin checks
│   ├── statistics.py         # Thread-safe counters, internal/in/out bytes, histogram, timeline
│   ├── export_utils.py       # CSV report exporter (saves timestamped copies in exports/)
│   └── requirements.txt      # Pinned Python dependencies
├── src/                      # React + TypeScript + Recharts dashboard frontend
│   ├── components/           # Overview, Live Monitoring, Protocols, IPs, Stats, Exports, Settings
│   ├── hooks/                # SSE real-time stream + REST API hook (supports local Flask URL)
│   ├── types/                # Shared TypeScript interfaces
│   └── utils/                # Formatting, protocol colors, API URL builder
├── exports/                  # Generated CSV reports
├── server.ts                 # Built-in Node/Express preview server (honest Live/Demo split)
├── README.md                 # Exact Windows 10 + VS Code guide (this file)
└── ACADEMIC_REPORT.md        # Full 20-section report & 30 Computer Networks viva Q&As
```

---

## 2. Live Mode vs. Demo Simulation Mode

- **Live Mode (Scapy)**: Uses real packets captured by `backend/packet_capture.py` from your authorized network interface. Never mixes mock data. On the Python Flask backend (`http://127.0.0.1:5000`), **only** Live (Scapy) capture is allowed.
- **Demo Simulation Mode**: Available strictly inside the built-in web preview (`server.ts`) when raw sockets / Scapy / Npcap are unavailable, so you can preview charts, sorting, filters, IP rankings, and CSV exports.

---

## 3. Exact Windows 10 Setup & Execution Guide (VS Code)

### Step 1: Install Required Software
1. **Python 3.10 or 3.11 (64-bit)**
   - Download from [https://www.python.org/downloads/windows/](https://www.python.org/downloads/windows/).
   - **Check "Add Python to PATH"** before clicking Install Now.
2. **Npcap Packet Capture Driver** *(mandatory for Scapy on Windows 10)*
   - Download from [https://npcap.com/](https://npcap.com/).
   - Right-click the installer → **Run as administrator**.
   - **Check: `Install Npcap in WinPcap API-compatible Mode`**.
   - Finish installation and restart Windows 10 if prompted.
3. **Visual Studio Code**
   - Download from [https://code.visualstudio.com/](https://code.visualstudio.com/).
   - Install the official **Python** extension inside VS Code.
4. *(Optional — only if running the React frontend locally instead of connecting the hosted dashboard)* **Node.js 20 or 22 LTS**
   - Download from [https://nodejs.org/](https://nodejs.org/).

Verify installs in Command Prompt (`cmd`):
```bat
python --version
pip --version
where wpcap.dll
```
*(If `Npcap` is installed properly, `C:\Windows\System32\Npcap\wpcap.dll` will exist.)*

---

### Step 2: Open Project in VS Code **as Administrator**
1. Extract the downloaded ZIP (from **Export Reports → Python Backend Bundle**) or clone your project folder to e.g.:
   ```text
   C:\Projects\network-traffic-analyzer
   ```
2. Right-click **Visual Studio Code** in the Start Menu → **More** → **Run as administrator**.
3. Open **File → Open Folder…** and select `C:\Projects\network-traffic-analyzer`.
4. Open the integrated terminal inside VS Code (`Ctrl + ~`).

---

### Step 3: Create & Activate Python Virtual Environment

**Option A — PowerShell (VS Code default on Windows 10):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```
If PowerShell shows a script execution policy error:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
.\venv\Scripts\Activate.ps1
```

**Option B — Command Prompt (`cmd`):**
```bat
python -m venv venv
venv\Scripts\activate.bat
```

Confirm `(venv)` appears at the start of the terminal prompt.

---

### Step 4: Install Python Dependencies
```powershell
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

Installed packages:
- `Flask==3.0.3`
- `Flask-Cors==5.0.0`
- `Flask-SocketIO==5.3.6`
- `python-socketio==5.11.4`
- `python-engineio==4.9.1`
- `scapy==2.5.0`
- `simple-websocket==1.0.0`
- `psutil==6.0.0`

Quick Scapy + Npcap sanity check:
```powershell
python -c "from scapy.all import get_if_list; print(get_if_list())"
```
You should see a list of `\Device\NPF_{...}` interface IDs without a `No libpcap provider available` warning.

---

### Step 5: Run the Python Flask + Scapy Backend
From the project root folder (with `(venv)` active in the **Administrator** terminal):
```powershell
python backend\app.py
```

Expected output:
```text
================================================================
NETWORK TRAFFIC ANALYZER — Python Flask + Scapy Backend
Listening on http://127.0.0.1:5000
Reminder: Monitor only networks you are authorized to inspect.
================================================================
```

*(If port `5000` is already occupied on your machine, override it before running:)*
```powershell
# PowerShell
$env:PORT = "5050"; python backend\app.py
```
```bat
:: Command Prompt
set PORT=5050 && python backend\app.py
```

Keep this terminal window running while using the dashboard.

---

### Step 6: Connect the Dashboard to Your Local Python Backend

**Option 1 — Using the Hosted Web Dashboard:**
1. Open the dashboard in your browser.
2. Go to **Settings → Configuration & Diagnostics**.
3. Enter `http://127.0.0.1:5000` (or `http://127.0.0.1:5050` if you changed `PORT`) into **Backend API Base URL**.
4. Click **Test Connection** — verify it reports `Connected to network-traffic-analyzer-python`.
5. Click **Save Settings**.
6. Go to **Live Packet Monitoring**, select your active Wi-Fi or Ethernet interface (not Loopback unless testing localhost), and click **Start Capture**.

**Option 2 — Running Both Frontend & Backend Locally in VS Code:**
Open a **second** terminal in VS Code (standard user is fine for Node.js):
```powershell
npm install
npm run dev
```
Open `http://localhost:3000`, then enter `http://127.0.0.1:5000` under **Settings → Backend API Base URL**, click **Test Connection**, and click **Save Settings**.

---

### Step 7: Verify Live Packet Capture (Authorized Traffic Only)
With **Start Capture** active on your Wi-Fi or Ethernet adapter, run these harmless commands in a separate terminal to verify every protocol category:

```powershell
# Verify ICMP packets
ping -n 4 1.1.1.1

# Verify DNS (UDP port 53) packets
nslookup example.com

# Verify HTTPS (TCP port 443) packets
curl https://example.com > $null
```

Check that:
- Overview cards (`Total Packets`, `TCP`, `UDP`, `ICMP`, `Other`, `Total Data Transferred`, `Incoming`, `Outgoing`) increment live.
- **Live Packet Monitoring** table shows real source IP, destination IP, protocol, ports, and byte sizes.
- Clicking **Stop Capture** stops the thread within ~0.5 seconds even when traffic is idle.
- IP search, clear-search button, protocol filters, sort arrows (`Packet Number`, `Time`, `Packet Size`), pagination, and **Clear History** all work.
- All 4 CSV downloads under **Export Reports** succeed and save timestamped copies in `exports\`.

---

## 4. Backend API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check (`{"ok": true, "service": "..."}`) |
| `GET` | `/api/status` | Active capture state, buffer size, and diagnostics |
| `GET` | `/api/diagnostics` | OS, Python version, Scapy, Npcap, and Admin checks |
| `GET` | `/api/interfaces` | List authorized host network interfaces |
| `GET` | `/api/stream` | Real-time Server-Sent Events stream (`packet_captured`, `stats_update`, `capture_status`, `capture_error`) |
| `POST` | `/api/capture/start` | Start capture (`{"interface": "...", "mode": "live"}`) |
| `POST` | `/api/capture/stop` | Safely stop active capture thread |
| `GET` | `/api/packets` | Paginated packet query (`search`, `protocol`, `sortBy`, `sortDir`, `page`, `pageSize`) |
| `POST` | `/api/packets/clear` | Clear buffered packet history and reset statistics |
| `GET` | `/api/statistics` | Aggregated counts, byte totals, IP rankings, size histogram, timeline |
| `POST` | `/api/settings` | Update max in-memory packet buffer (`{"maxPackets": 5000}`) |
| `GET` | `/api/export/<type>` | Export CSV for `packets`, `protocols`, `ips`, or `summary` |

*(Socket.IO events `packet_captured`, `stats_update`, `capture_status`, and `capture_error` are also emitted by `backend/app.py` for Socket.IO clients.)*

---

## 5. Windows 10 Troubleshooting

| Symptom / Error | Cause | Fix |
| --- | --- | --- |
| `No libpcap provider available !` | Npcap missing or installed without WinPcap compatibility | Reinstall Npcap with **WinPcap API-compatible Mode** checked and reboot. |
| `PermissionError` on capture start | VS Code / terminal not elevated | Close VS Code, right-click → **Run as administrator**, re-activate `venv`. |
| Only `127.0.0.1` traffic appears | Loopback interface selected | Stop capture, choose your active Wi-Fi or Ethernet interface with your LAN IP (`192.168.x.x`), and start again. |
| `ModuleNotFoundError: No module named 'scapy'` | Wrong Python interpreter or inactive `venv` | Run `.\venv\Scripts\Activate.ps1` and `pip install -r backend\requirements.txt`. |
| `Connection refused` or **Test Connection** fails | `backend\app.py` not running or port mismatch | Confirm `python backend\app.py` is running and matches the URL in **Settings**. |
| Port 5000 already in use | Another Windows service/app uses 5000 | Run `$env:PORT = "5050"; python backend\app.py` and update Settings URL to `http://127.0.0.1:5050`. |
| CSV downloads show 0 rows | Buffer is empty or cleared | Capture packets first, then download CSV from **Export Reports**. |

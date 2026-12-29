"""
app.py
------
Flask + Flask-SocketIO entry point for the Network Traffic Analyzer backend.

Provides both:
- Flask-SocketIO real-time events (packet_captured, stats_update, capture_status, capture_error)
- Server-Sent Events stream at GET /api/stream so browser dashboards get instant push updates

Run on Windows 10 (from an elevated Administrator terminal with venv active):
    python backend/app.py

Default address: http://127.0.0.1:5000
Override host/port via HOST and PORT environment variables if needed.
"""

from __future__ import annotations

import atexit
import json
import os
import queue
import threading
import time
from typing import Any, Dict, Generator, List

from flask import Flask, Response, jsonify, request, stream_with_context
from flask_cors import CORS
from flask_socketio import SocketIO

from export_utils import export_csv
from network_utils import get_environment_diagnostics, list_network_interfaces
from packet_capture import PacketCaptureEngine


app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("FLASK_SECRET_KEY") or os.urandom(24).hex()
CORS(
    app,
    resources={r"/api/*": {"origins": "*"}},
    expose_headers=["Content-Disposition"],
)

socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

_sse_lock = threading.Lock()
_sse_subscribers: List["queue.Queue[str]"] = []


def _format_sse(event: str, payload: Any) -> str:
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


def _broadcast_sse(event: str, payload: Any) -> None:
    message = _format_sse(event, payload)
    with _sse_lock:
        alive: List["queue.Queue[str]"] = []
        for sub in _sse_subscribers:
            try:
                sub.put_nowait(message)
                alive.append(sub)
            except queue.Full:
                # Slow consumer dropped oldest backlog safely
                alive.append(sub)
        _sse_subscribers[:] = alive


def _on_packet(packet: Dict[str, Any]) -> None:
    socketio.emit("packet_captured", packet)
    _broadcast_sse("packet_captured", packet)


def _on_error(message: str) -> None:
    payload = {"message": message}
    socketio.emit("capture_error", payload)
    _broadcast_sse("capture_error", payload)


def _on_status(status: Dict[str, Any]) -> None:
    socketio.emit("capture_status", status)
    _broadcast_sse("capture_status", status)


engine = PacketCaptureEngine(
    max_packets=5000,
    on_packet=_on_packet,
    on_error=_on_error,
    on_status=_on_status,
)


def _stats_broadcaster() -> None:
    """Push aggregated statistics to connected dashboard clients once per second."""
    while True:
        time.sleep(1.0)
        if engine.get_status()["is_capturing"]:
            snapshot = engine.stats.snapshot()
            socketio.emit("stats_update", snapshot)
            _broadcast_sse("stats_update", snapshot)


_broadcast_thread = threading.Thread(target=_stats_broadcaster, daemon=True)
_broadcast_thread.start()


@atexit.register
def _cleanup() -> None:
    engine.stop()


def _parse_int_arg(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = request.args.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return max(minimum, min(maximum, value))


@app.route("/api/health", methods=["GET"])
def api_health() -> Response:
    return jsonify({"ok": True, "service": "network-traffic-analyzer-python"})


@app.route("/api/status", methods=["GET"])
def api_status() -> Response:
    return jsonify(engine.get_status())


@app.route("/api/diagnostics", methods=["GET"])
def api_diagnostics() -> Response:
    return jsonify(get_environment_diagnostics())


@app.route("/api/interfaces", methods=["GET"])
def api_interfaces() -> Response:
    interfaces = list_network_interfaces()
    return jsonify({"interfaces": interfaces, "diagnostics": get_environment_diagnostics()})


@app.route("/api/stream", methods=["GET"])
def api_stream() -> Response:
    """Server-Sent Events stream providing live push updates to the web dashboard."""
    sub_queue: "queue.Queue[str]" = queue.Queue(maxsize=250)
    with _sse_lock:
        _sse_subscribers.append(sub_queue)

    def event_generator() -> Generator[str, None, None]:
        try:
            yield _format_sse("capture_status", engine.get_status())
            yield _format_sse("stats_update", engine.stats.snapshot())
            while True:
                try:
                    msg = sub_queue.get(timeout=15.0)
                    yield msg
                except queue.Empty:
                    yield ": keepalive\n\n"
        finally:
            with _sse_lock:
                if sub_queue in _sse_subscribers:
                    _sse_subscribers.remove(sub_queue)

    return Response(
        stream_with_context(event_generator()),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.route("/api/capture/start", methods=["POST"])
def api_capture_start() -> tuple[Response, int]:
    payload = request.get_json(silent=True) or {}
    requested_mode = str(payload.get("mode", "live")).strip().lower()
    if requested_mode != "live":
        return (
            jsonify(
                {
                    "ok": False,
                    "error": (
                        "The Python Flask backend runs authorized Live (Scapy) capture only. "
                        "Select 'Live (Scapy)' mode to capture real packets from your network interface."
                    ),
                }
            ),
            400,
        )

    interface = payload.get("interface")
    if interface is not None and not isinstance(interface, str):
        return jsonify({"ok": False, "error": "Invalid interface identifier."}), 400

    result = engine.start(interface=interface)
    if not result.get("ok"):
        return jsonify(result), 400
    return jsonify(result), 200


@app.route("/api/capture/stop", methods=["POST"])
def api_capture_stop() -> Response:
    result = engine.stop()
    snapshot = engine.stats.snapshot()
    socketio.emit("stats_update", snapshot)
    _broadcast_sse("stats_update", snapshot)
    return jsonify(result)


@app.route("/api/packets", methods=["GET"])
def api_packets() -> Response:
    search_ip = request.args.get("search", "")
    protocol = request.args.get("protocol", "ALL")
    sort_by = request.args.get("sortBy", "id")
    if sort_by not in {"id", "timestamp", "size"}:
        sort_by = "id"
    sort_dir = request.args.get("sortDir", "desc")
    if sort_dir not in {"asc", "desc"}:
        sort_dir = "desc"
    page = _parse_int_arg("page", 1, 1, 1_000_000)
    page_size = _parse_int_arg("pageSize", 25, 10, 200)
    return jsonify(
        engine.get_packets(
            search_ip=search_ip,
            protocol=protocol,
            sort_by=sort_by,
            sort_dir=sort_dir,
            page=page,
            page_size=page_size,
        )
    )


@app.route("/api/packets/clear", methods=["POST"])
def api_packets_clear() -> Response:
    engine.clear()
    snapshot = engine.stats.snapshot()
    socketio.emit("stats_update", snapshot)
    _broadcast_sse("stats_update", snapshot)
    return jsonify({"ok": True})


@app.route("/api/statistics", methods=["GET"])
def api_statistics() -> Response:
    return jsonify(engine.stats.snapshot())


@app.route("/api/settings", methods=["POST"])
def api_settings() -> tuple[Response, int]:
    payload = request.get_json(silent=True) or {}
    if "maxPackets" in payload:
        try:
            max_packets = int(payload["maxPackets"])
        except (TypeError, ValueError):
            return jsonify({"ok": False, "error": "maxPackets must be an integer."}), 400
        engine.set_max_packets(max_packets)
        _on_status(engine.get_status())
    return jsonify({"ok": True, "status": engine.get_status()}), 200


@app.route("/api/export/<report_type>", methods=["GET"])
def api_export(report_type: str) -> Response | tuple[Response, int]:
    try:
        filename, csv_text = export_csv(
            report_type=report_type,
            packets=engine.get_all_packets(),
            stats=engine.stats.snapshot(top_n=100),
        )
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400

    return Response(
        csv_text,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@socketio.on("connect")
def _handle_connect() -> None:
    socketio.emit("capture_status", engine.get_status())
    socketio.emit("stats_update", engine.stats.snapshot())


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    print("=" * 64)
    print("NETWORK TRAFFIC ANALYZER — Python Flask + Scapy Backend")
    print(f"Listening on http://{host}:{port}")
    print("Reminder: Monitor only networks you are authorized to inspect.")
    print("=" * 64)
    socketio.run(app, host=host, port=port, debug=False, allow_unsafe_werkzeug=True)

"""
Mock backend for rmf2-ui frontend.

Covers all 4 services the dashboard talks to:
  - Launcher       :8083  — sim / device / service / task lifecycle
  - Broker Status  :8000  — /status for service health
  - NGSI-LD Broker :9999  — /ngsi-ld/v1/entities for robot state
  - RTS            :8089  — /status + schedule CRUD
  - API            :8008  — /api/robots for 3-D map config

Run each service in a separate terminal (or use the helper at the bottom):

    uvicorn main:launcher_app --port 8083 --reload
    uvicorn main:broker_status_app --port 8000 --reload
    uvicorn main:ngsi_app --port 9999 --reload
    uvicorn main:rts_app --port 8089 --reload
    uvicorn main:api_app --port 8008 --reload
"""

import json
import math
import os
import threading
import time
import uuid
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

CORS_KWARGS = dict(
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# In-memory state (shared across request handlers in the same process only;
# fine for local dev / mocking)
# ---------------------------------------------------------------------------

_sim_started = False
_device_onboarded = False
_service_onboarded = False
_system_initialized = False

_START_TIME = time.time()   # module-load timestamp; per-robot _t0 overrides this

_tasks: dict[str, dict] = {}
_processes: dict[str, dict] = {}

# Waypoints in navigation coordinates.
# coordinateSystem "navigation": nav(x,y,z) → world(x, -z, y)
#
# The factory GLB (after Three.js rotation.x = π/2) places its navigable floor at:
#   world X ≈ -17 to +9,  world Y ≈ 15 to 49,  world Z ≈ 0 (floor)
#
# Mapping: nav.x = world.x  |  nav.y = world.z (floor height ≈ 0)
#          nav.z = −world.y  →  use negative values (−15 to −49) to reach the floor.
#
# MIR-001 traces a rectangle around the main floor area (loop).
_NAV_PATH = [
    {"id": 0, "label": "Start", "x": -8.0, "y": 0.0, "z": -18.0},
    {"id": 1, "label": "WP 1",  "x":  5.0, "y": 0.0, "z": -18.0},
    {"id": 2, "label": "WP 2",  "x":  5.0, "y": 0.0, "z": -32.0},
    {"id": 3, "label": "WP 3",  "x":  5.0, "y": 0.0, "z": -45.0},
    {"id": 4, "label": "WP 4",  "x": -8.0, "y": 0.0, "z": -45.0},
    {"id": 5, "label": "WP 5",  "x": -8.0, "y": 0.0, "z": -32.0},
]

# AMR-001 runs a shorter cross-path inside the rectangle (loop).
_AMR_PATH = [
    {"id": 0, "label": "Start", "x": -3.0, "y": 0.0, "z": -22.0},
    {"id": 1, "label": "WP 1",  "x":  2.0, "y": 0.0, "z": -22.0},
    {"id": 2, "label": "WP 2",  "x":  2.0, "y": 0.0, "z": -40.0},
    {"id": 3, "label": "Goal",  "x": -3.0, "y": 0.0, "z": -40.0},
]

_robots: list[dict] = [
    {
        "id": "mir-001",
        "name": "MIR 001",
        "color": "#00A3FF",
        "enabled": True,
        "loop": True,
        "speed": 2.0,
        "coordinateSystem": "navigation",
        "startWaypointIndex": 0,
        "path": _NAV_PATH,
        "_t0": _START_TIME,
    },
    {
        "id": "amr-001",
        "name": "AMR 001",
        "color": "#FF6B00",
        "enabled": True,
        "loop": True,
        "speed": 1.5,
        "coordinateSystem": "navigation",
        "startWaypointIndex": 0,
        "path": _AMR_PATH,
        "_t0": _START_TIME,
    },
]


# ---------------------------------------------------------------------------
# Position simulation helpers
# ---------------------------------------------------------------------------

def _nav_to_world_xy(wp: dict) -> tuple[float, float]:
    """nav(x, y, z) → world (x, -z).  Matches the Three.js +90° X rotation."""
    return float(wp.get("x", 0)), -float(wp.get("z", 0))


def _compute_position(robot: dict) -> tuple[float, float, float]:
    """Return (world_x, world_y, heading_rad) for a robot at the current moment."""
    path = robot.get("path") or []
    speed = max(float(robot.get("speed", 1.0)), 0.01)
    loop = bool(robot.get("loop", True))
    t0 = float(robot.get("_t0", _START_TIME))

    if not path:
        return 0.0, 0.0, 0.0

    pts = [_nav_to_world_xy(wp) for wp in path]
    n = len(pts)
    if n == 1:
        return pts[0][0], pts[0][1], 0.0

    # Build segments.  Loop robots include the wrap-around segment.
    seg_count = n if loop else n - 1
    segments: list[tuple[float, float, float, float, float, float]] = []
    for i in range(seg_count):
        ax, ay = pts[i]
        bx, by = pts[(i + 1) % n]
        dist = math.hypot(bx - ax, by - ay)
        heading = math.atan2(by - ay, bx - ax)
        segments.append((ax, ay, bx, by, dist, heading))

    total = sum(s[4] for s in segments)
    if total == 0.0:
        return pts[0][0], pts[0][1], 0.0

    elapsed = time.time() - t0
    d = (elapsed * speed) % total if loop else min(elapsed * speed, total)

    for ax, ay, bx, by, seg_dist, heading in segments:
        if d <= seg_dist or seg_dist == 0.0:
            t = (d / seg_dist) if seg_dist > 0.0 else 0.0
            return ax + t * (bx - ax), ay + t * (by - ay), heading
        d -= seg_dist

    last = segments[-1]
    return last[2], last[3], last[5]


# ---------------------------------------------------------------------------
# MQTT publisher  (VDA5050 AgvState → uagv/v2/{manufacturer}/{serial}/state)
# ---------------------------------------------------------------------------

def _mqtt_publisher_thread() -> None:
    """
    Publish a VDA5050-compliant AgvState JSON for every robot every 100 ms.

    Topic pattern (VDA5050 §6.3):
        uagv/v2/{manufacturer}/{serialNumber}/state

    Runs as a daemon thread inside the api container only (MQTT_HOST env var
    is set to 'mosquitto' in docker-compose.yml).
    """
    import paho.mqtt.client as mqtt

    host = os.environ.get("MQTT_HOST", "localhost")
    client = mqtt.Client()

    # Retry until mosquitto is ready (depends_on only waits for container start).
    for attempt in range(20):
        try:
            client.connect(host, 1883, keepalive=60)
            break
        except Exception as exc:
            if attempt == 19:
                print(f"[MQTT] giving up after 20 attempts: {exc}")
                return
            print(f"[MQTT] attempt {attempt + 1}/20 – {exc}; retrying in 1 s")
            time.sleep(1)

    client.loop_start()
    header_id = 0

    while True:
        time.sleep(0.1)
        for robot in _robots:
            x, y, heading = _compute_position(robot)
            manufacturer    = robot.get("name", robot["id"])
            serial          = robot["id"]
            enabled         = robot.get("enabled", True)

            # Sanitise manufacturer for MQTT topic (spaces are not allowed).
            topic_manufacturer = manufacturer.replace(" ", "_")

            payload: dict = {
                "headerId": header_id,
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
                "version": "2.0.0",
                "manufacturer": manufacturer,
                "serialNumber": serial,
                "orderId": "",
                "orderUpdateId": 0,
                "lastNodeId": "",
                "lastNodeSequenceId": 0,
                "nodeStates": [],
                "edgeStates": [],
                "agvPosition": {
                    "x": x,
                    "y": y,
                    "theta": heading,
                    "mapId": "floor1",
                    "positionInitialized": True,
                },
                "batteryState": {"batteryCharge": 100, "charging": False},
                "operatingMode": "AUTOMATIC" if enabled else "MANUAL",
                "driving": enabled,
                "errors": [],
                "safetyState": {"eStop": "NONE", "fieldViolation": False},
            }

            topic = f"uagv/v2/{topic_manufacturer}/{serial}/state"
            client.publish(topic, json.dumps(payload), qos=0, retain=False)
            header_id += 1


@asynccontextmanager
async def _api_lifespan(_app: FastAPI):
    t = threading.Thread(target=_mqtt_publisher_thread, daemon=True, name="mqtt-pub")
    t.start()
    yield
    # daemon thread auto-terminates with the process


# NGSI-LD style robot states — type StateMessage = MIR, StateMessage2 = AMR
_ngsi_entities: list[dict] = [
    {
        "id": "urn:ngsi-ld:StateMessage:mir-001",
        "type": "StateMessage",
        "status": {"type": "Property", "value": "Ready"},
        "pose": {
            "type": "Property",
            "value": {"point2D": {"x": 0.0, "y": 0.0}},
        },
    },
    {
        "id": "urn:ngsi-ld:StateMessage:mir-002",
        "type": "StateMessage",
        "status": {"type": "Property", "value": "Executing"},
        "pose": {
            "type": "Property",
            "value": {"point2D": {"x": 3.5, "y": 1.2}},
        },
    },
    {
        "id": "urn:ngsi-ld:StateMessage2:amr-001",
        "type": "StateMessage2",
        "status": {"type": "Property", "value": "Idle"},
        "pose": {
            "type": "Property",
            "value": {"point2D": {"x": 2.0, "y": 2.0}},
        },
    },
]


def _make_task(task_type: str = "transport", description: str = "") -> dict:
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    task_id = str(uuid.uuid4())
    return {
        "id": task_id,
        "type": task_type,
        "description": description,
        "status": "pending",
        "start_time": now,
        "end_time": None,
        "series_id": None,
        "process_id": None,
        "resource_id": "amr-001",
        "planned_start_time": now,
        "planned_end_time": None,
        "actual_start_time": None,
        "actual_end_time": None,
        "deadline": None,
        "task_details": {},
    }


# ===========================================================================
# 1. Launcher  —  :8083
# ===========================================================================

launcher_app = FastAPI(title="Launcher", version="0.1.0")
launcher_app.add_middleware(CORSMiddleware, **CORS_KWARGS)


@launcher_app.post("/start_sim")
def start_sim():
    global _sim_started
    _sim_started = True
    return {"message": "Simulation started"}


@launcher_app.post("/stop_sim")
def stop_sim():
    global _sim_started
    _sim_started = False
    return {"message": "Simulation stopped"}


@launcher_app.post("/start_iocs")
def start_iocs():
    return {"message": "IOCS started"}


@launcher_app.post("/stop_iocs")
def stop_iocs():
    return {"message": "IOCS stopped"}


@launcher_app.post("/device_onboard")
def device_onboard():
    global _device_onboarded
    _device_onboarded = True
    return {"message": "Device onboarded"}


@launcher_app.post("/device_offboard")
def device_offboard():
    global _device_onboarded
    _device_onboarded = False
    return {"message": "Device offboarded"}


@launcher_app.post("/service_onboard")
def service_onboard():
    global _service_onboarded
    _service_onboarded = True
    return {"message": "Service onboarded"}


@launcher_app.post("/service_offboard")
def service_offboard():
    global _service_onboarded
    _service_onboarded = False
    return {"message": "Service offboarded"}


@launcher_app.post("/init_system")
def init_system():
    global _system_initialized
    _system_initialized = True
    return {"message": "System initialized"}


@launcher_app.post("/send_task")
def launcher_send_task():
    task = _make_task()
    _tasks[task["id"]] = task
    return {"message": "Task sent", "task_id": task["id"]}


# ===========================================================================
# 2. Broker Status  —  :8000
# ===========================================================================

broker_status_app = FastAPI(title="Broker Status", version="0.1.0")
broker_status_app.add_middleware(CORSMiddleware, **CORS_KWARGS)


@broker_status_app.get("/status")
def broker_status():
    return {
        "proxy":                   {"status": True},
        "mongodb":                 {"status": True},
        "redis":                   {"status": True},
        "rabbitmq":                {"status": True},
        "postgres":                {"status": True},
        "it_connector":            {"status": True},
        "swagger":                 {"status": True},
        "event_mgr":               {"status": True},
        "rmf_proxy":               {"status": True},
        "rmf_logger":              {"status": True},
        "test-logger-database":    {"status": True},
    }


# ===========================================================================
# 3. NGSI-LD Broker  —  :9999   (mounted at /ngsi-ld)
# ===========================================================================

ngsi_app = FastAPI(title="NGSI-LD Broker", version="0.1.0")
ngsi_app.add_middleware(CORSMiddleware, **CORS_KWARGS)


@ngsi_app.get("/ngsi-ld/v1/entities")
def get_entities(type: str | None = None) -> list[dict]:
    if type is None:
        return _ngsi_entities
    return [e for e in _ngsi_entities if e.get("type") == type]


@ngsi_app.patch("/ngsi-ld/v1/entities/{entity_id}/attrs")
def patch_entity_attrs(entity_id: str, body: dict[str, Any]):
    """Update robot pose / status during testing."""
    for entity in _ngsi_entities:
        if entity["id"] == entity_id:
            entity.update(body)
            return {"message": "Updated"}
    raise HTTPException(status_code=404, detail="Entity not found")


# ===========================================================================
# 4. RTS  —  :8089
# ===========================================================================

rts_app = FastAPI(title="RTS", version="0.1.0")
rts_app.add_middleware(CORSMiddleware, **CORS_KWARGS)


@rts_app.get("/status")
def rts_status():
    return {
        "status": "ok",
        "time_ns": time.time_ns(),
    }


@rts_app.get("/schedule")
def read_schedule(
    start_time: str | None = None,
    end_time: str | None = None,
    offset: int = 0,
    limit: int = 100,
):
    tasks = list(_tasks.values())[offset : offset + limit]
    return {"tasks": tasks, "processes": list(_processes.values())}


@rts_app.post("/tasks")
def create_task(body: dict[str, Any]):
    task = _make_task(
        task_type=body.get("type", "transport"),
        description=body.get("description", ""),
    )
    task.update({k: v for k, v in body.items() if k != "id"})
    _tasks[task["id"]] = task
    return task


@rts_app.get("/tasks/{uuid}")
def get_task(uuid: str):
    task = _tasks.get(uuid)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@rts_app.put("/tasks/{uuid}")
def update_task(uuid: str, body: dict[str, Any]):
    if uuid not in _tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    _tasks[uuid].update(body)
    return _tasks[uuid]


@rts_app.delete("/tasks/{uuid}")
def delete_task(uuid: str):
    if uuid not in _tasks:
        raise HTTPException(status_code=404, detail="Task not found")
    del _tasks[uuid]
    return {"message": f"Task {uuid} deleted"}


@rts_app.post("/schedule/optimize")
def optimize_schedule(optimization_duration: int = 86400):
    return {"message": f"Optimization scheduled for {optimization_duration}s window"}


@rts_app.post("/schedule/edit")
def edit_schedule(body: dict[str, Any]):
    return {"message": "Schedule edited", "payload": body}


@rts_app.post("/schedule/edit/batch")
def batch_edit_schedule(body: dict[str, Any]):
    return {"message": "Batch schedule edit applied", "payload": body}


@rts_app.post("/send_task")
def rts_send_task():
    task = _make_task()
    _tasks[task["id"]] = task
    return {"message": "Task dispatched via RTS", "task_id": task["id"]}


@rts_app.get("/processes")
def list_processes():
    return list(_processes.values())


@rts_app.post("/processes")
def create_process(body: dict[str, Any]):
    proc_id = str(uuid.uuid4())
    proc = {"id": proc_id, **body}
    _processes[proc_id] = proc
    return proc


@rts_app.get("/processes/{uuid}")
def get_process(uuid: str):
    proc = _processes.get(uuid)
    if not proc:
        raise HTTPException(status_code=404, detail="Process not found")
    return proc


@rts_app.put("/processes/{uuid}")
def update_process(uuid: str, body: dict[str, Any]):
    if uuid not in _processes:
        raise HTTPException(status_code=404, detail="Process not found")
    _processes[uuid].update(body)
    return _processes[uuid]


@rts_app.delete("/processes/{uuid}")
def delete_process(uuid: str):
    if uuid not in _processes:
        raise HTTPException(status_code=404, detail="Process not found")
    del _processes[uuid]
    return {"message": f"Process {uuid} deleted"}


@rts_app.post("/processes/{uuid}/attach-node")
def attach_node(uuid: str, body: dict[str, Any]):
    return {"message": f"Node attached to process {uuid}", "payload": body}


@rts_app.post("/processes/{uuid}/detach-node")
def detach_node(uuid: str, body: dict[str, Any]):
    return {"message": f"Node detached from process {uuid}", "payload": body}


@rts_app.post("/processes/add-dependency")
def add_dependency(body: dict[str, Any]):
    return {"message": "Dependency added", "payload": body}


@rts_app.post("/processes/delete-dependency")
def delete_dependency(body: dict[str, Any]):
    return {"message": "Dependency removed", "payload": body}


@rts_app.get("/events")
def list_events():
    return []


@rts_app.post("/events")
def create_event(body: dict[str, Any]):
    event_id = str(uuid.uuid4())
    return {"id": event_id, **body}


@rts_app.get("/events/{uuid}")
def get_event(uuid: str):
    raise HTTPException(status_code=404, detail="Event not found")


@rts_app.put("/events/{uuid}")
def update_event(uuid: str, body: dict[str, Any]):
    return {"id": uuid, **body}


@rts_app.delete("/events/{uuid}")
def delete_event(uuid: str):
    return {"message": f"Event {uuid} deleted"}


# ===========================================================================
# 5. API  —  :8008
# ===========================================================================

api_app = FastAPI(title="API", version="0.1.0", lifespan=_api_lifespan)
api_app.add_middleware(CORSMiddleware, **CORS_KWARGS)


@api_app.get("/api/robots")
def get_robots():
    return {"robots": _robots}


@api_app.get("/api/robots/states")
def get_robot_states() -> list[dict]:
    """
    Current robot positions as MobileRobot-shaped objects, polled by the
    frontend map viewer every 100 ms.  Position is calculated from path + time.
    """
    states = []
    for robot in _robots:
        enabled = robot.get("enabled", True)
        x, y, heading = _compute_position(robot)
        states.append({
            "id": robot["id"],
            "type": "AGV",
            "manufacturer": robot.get("name", robot["id"]),
            "pose": {"x": x, "y": y, "heading": heading},
            "batteryLevel": 100,
            "connectionState": "ONLINE",
            "operatingState": "AUTOMATIC" if enabled else "MANUAL",
            "errors": [],
        })
    return states


@api_app.put("/api/robots/{robot_id}")
def update_robot(robot_id: str, body: dict[str, Any]):
    for robot in _robots:
        if robot["id"] == robot_id:
            robot.update(body)
            robot["_t0"] = time.time()   # restart path timer on config change
            return robot
    raise HTTPException(status_code=404, detail="Robot not found")

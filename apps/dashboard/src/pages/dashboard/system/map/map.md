# Map page — developer overview

Live 3D factory floor map. Shows the facility model, navigation lanes, and moving robots in real time over MQTT.

---

## Folder layout

```
map/
├── map.tsx                 # Route entry — lazy-loads SceneViewer
│
├── ui/                     # React components + camera/scene helpers
│   ├── scene-viewer.tsx    # Top-level component: wires all hooks together
│   ├── scene-control-panel.tsx
│   ├── robot-status-panel.tsx
│   ├── drop-point-panel.tsx
│   ├── floor-reference-card.tsx
│   ├── constants.ts        # URLs (GLB, MQTT, API), camera params
│   ├── camera.ts           # Intro animation + framing helpers
│   ├── grid-axes.ts        # Debug grid/axes overlay
│   ├── drop-point.ts       # Clickable floor marker
│   └── types.ts            # LoadState, ViewerControls, SceneDebugInfo
│
├── hooks/                  # All stateful logic; scene-viewer.tsx is just glue
│   ├── use-scene-setup.ts      # One-time Three.js bootstrap (renderer, camera, lights, RAF loop)
│   ├── use-facility-loader.ts  # Loads the factory GLB + manages layout group
│   ├── use-layout-loader.ts    # Fetches + parses LIF JSON → Layout
│   ├── use-live-robots.ts      # Loads robot GLB template; syncs MQTT state → meshes
│   ├── use-mqtt-robots.ts      # Subscribes to VDA5050 over WebSocket MQTT
│   ├── use-mock-robots.ts      # REST fallback (polls /api/robots/states every 100 ms)
│   ├── use-device-state.ts     # Doors/lifts overlay
│   └── use-asset-loader.ts     # Racks/carts overlay
│
├── three/                  # Pure Three.js helpers (no React)
│   ├── facility.ts         # GLB load, bounds, material fixups
│   ├── layout.ts           # LIF → Three.js lane lines + node cylinders
│   ├── robot.ts            # Clone template, apply VDA5050 pose
│   ├── device.ts           # Device mesh helpers
│   ├── asset.ts            # Asset mesh helpers
│   ├── constants.ts        # ROBOT_MODEL_HEADING_OFFSET
│   └── types.ts            # SceneBounds, RobotRuntime, RobotStatus
│
├── site/                   # Domain model types (no Three.js, no React)
│   ├── Layout.ts           # LayoutNode, LayoutEdge, Station, LayoutDevice, LayoutAsset
│   ├── MobileRobot.ts      # Robot pose + operating state
│   ├── Device.ts
│   ├── Asset.ts
│   └── Site.ts
│
├── lif/                    # LIF (Layout Interchange Format) parser
│   ├── parser.ts           # parseLifLayout(LifFile) → Layout
│   └── types.ts            # Raw LIF JSON types
│
└── mqtt/                   # MQTT message types + parsers
    ├── vda5050-state.ts    # Raw VDA5050 AgvState type
    ├── vda5050-parser.ts   # AgvState → MobileRobot
    └── device-state.ts     # Device state from MQTT
```

---

## Coordinate system

The scene is **Z-up** (robotics convention). Factory GLBs are authored Y-up, so the loader applies `gltf.scene.rotation.x = Math.PI / 2` on load. After that rotation:

| Axis | Meaning                   |
| ---- | ------------------------- |
| +X   | East (unchanged from GLB) |
| +Y   | North (was GLB -Z)        |
| +Z   | Up (was GLB +Y)           |

Navigation coordinates (nav) come from VDA5050 / the mock backend:

```
world.x = nav.x
world.y = -nav.z
```

The factory floor surface is at **world Z = 0** (GLB floor was at Y = 0; sub-floor foundations can push `bounds.min.z` negative — ignore that for overlay placement).

---

## Data flow

```
MQTT broker (ws://localhost:9001)
  └─ useMqttRobots          →  Map<id, MobileRobot>  ─┐
                                                        ├─ mobileRobots (MQTT wins if any)
REST /api/robots/states                                 │
  └─ useMockRobots          →  Map<id, MobileRobot>  ─┘
                                      │
                               useLiveRobots
                                      │
                         loads robot.glb template once
                         clones + positions a mesh per robot
                                      │
                              Three.js scene  ←── useFacilityLoader (factory GLB)
                                                ←── useLayoutLoader  (LIF lanes)
```

Robot MQTT topic: `uagv/v2/{manufacturer}/{serialNumber}/state` (VDA5050 §6.3).

---

## Key public assets (`apps/dashboard/public/`)

| File                        | Purpose                                                        |
| --------------------------- | -------------------------------------------------------------- |
| `RMF2_SIM/Test_3.draco.glb` | Factory 3D model (Draco-compressed)                            |
| `robot.glb`                 | KIVA-style AGV model (cloned per robot)                        |
| `layout.json`               | LIF navigation lanes (world coords)                            |
| `draco/gltf/`               | Local Draco decoder — **must be served locally**, not from CDN |

---

## Adding a new robot type

1. Drop a new GLB into `public/`.
2. Add a `ROBOT_MODEL_URL_*` constant in `ui/constants.ts`.
3. Pass the URL to `useLiveRobots` (or create a second hook instance).
4. The heading offset lives in `three/constants.ts` — adjust if the model's nose faces a different axis.

## Adding navigation lanes

Edit `public/layout.json`. Node positions are world-space `(x, y)`. The lane renderer (`three/layout.ts`) draws blue `THREE.Line` edges and cylinder node markers at `floorZ + 0.02`.

---

## Guiding principle

```
LIF      = Facility layout (static structure from file)
site/    = Current facility state (domain model, no rendering)
three/   = Visual representation of the site (Three.js, no React)
ui/      = What the user sees and controls (React + camera helpers)
```

The `site/` types are the source of truth. `three/` reads them and produces meshes. `ui/` orchestrates both via hooks.

---

## Folder terminology

### `site/` — Domain model layer

Pure TypeScript types describing the business domain — what a robot, lane, device, or asset _is_. No Three.js, no React. If you need to reason about a robot's pose or a floor plan node, you use these types.

```
Site
├── Layout          (static physical structure — from LIF)
│   ├── Nodes
│   ├── Edges
│   ├── Stations
│   ├── Devices     (fixed positions: Door, Lift, Charger, Conveyor, RobotArm)
│   └── Assets      (Rack, Cart, Box, Pallet)
├── MobileRobots    (live AGV / AMR / Humanoid state — from VDA5050)
├── Devices         (live device state — from Device Controllers)
└── Assets
```

**Device placement vs device state:** `LayoutDevice` is a physical location (`x`, `y`). `Device` is the current operational state (`OPEN`, `ONLINE`, `ERROR`). They are separate concerns.

### `three/` — Three.js rendering layer

Pure Three.js helpers — no React, no hooks. Stateless utilities that take `site/` types and return Three.js scene objects.

### `ui/` — React layer

React components and camera helpers. `scene-viewer.tsx` is the top-level component; it calls all the hooks and owns the `<canvas>`. Subcomponents are HUD overlays on top of the 3D canvas.

---

## Terminology mapping

| LIF term          | `site/` type   | Three.js object |
| ----------------- | -------------- | --------------- |
| Layout            | `Layout`       | `layoutGroup`   |
| Node              | `LayoutNode`   | `nodeMesh`      |
| Edge              | `LayoutEdge`   | `edgeLine`      |
| Action            | `LayoutAction` | `actionMarker`  |
| Station           | `Station`      | `stationMesh`   |
| AGV State         | `MobileRobot`  | `robotGroup`    |
| Device State      | `Device`       | `deviceGroup`   |
| Rack / Cart / Box | `Asset`        | `assetGroup`    |

---

## Rendering mapping

```
LayoutNode    →  Mesh   (cylinder marker)
LayoutEdge    →  Line   (blue lane line)
LayoutAction  →  Mesh   (action marker)

MobileRobot   →  Group  (cloned robot.glb)
Device        →  Group
Asset         →  Group
```

---

## Bounded contexts

Three concerns share this module with distinct vocabularies that should not bleed into each other:

**Fleet context** — "what are the robots doing right now?"
`MobileRobot · RobotRuntime · RobotStatus · Waypoint · Route · Trail · Fleet`

**Scene context** — "what does the physical space look like?"
`FacilityModel · FloorZ · SceneBounds · Layout · LayoutNode · LayoutEdge`

**Viewer context** — "how does the user control what they see?"
`Camera · OrbitControls · ViewportGizmo · DropPoint · ViewerControls`

---

## Three.js layer rules

**Pure infrastructure — no domain name needed:**
`THREE.Scene`, `THREE.WebGLRenderer`, `THREE.PerspectiveCamera`, `OrbitControls`, `THREE.AmbientLight`, `THREE.DirectionalLight`, `THREE.Clock`, `requestAnimationFrame`, `ResizeObserver`, `geometry.dispose()`

**Domain-carrying — use the domain name, not the Three.js type:**

| Three.js object                | Domain name       |
| ------------------------------ | ----------------- |
| `THREE.Group` (gltf.scene)     | `FacilityModel`   |
| `THREE.Group` (robot)          | `RobotVisual`     |
| `THREE.Group` (trail)          | `Trail`           |
| `THREE.Vector3` (any position) | `WorldPosition`   |
| `THREE.Box3` (collision)       | `Obstacle.bounds` |
| `THREE.Plane` (roof cut)       | `RoofSlice.plane` |
| `THREE.Line` (planned path)    | `PlannedRoute`    |
| `THREE.Line` (visited path)    | `TravelHistory`   |

---

## Live vs simulation mode

Only the input source changes — `site/` and `three/` are identical in both modes.

```
Live mode:        VDA5050 MQTT + Device MQTT  →  Site  →  Scene
Simulation mode:  Mock robot/device states    →  Site  →  Scene
```

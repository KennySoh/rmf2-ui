# DDD — Ubiquitous Language & Terminology Map

The domain here is **robot fleet navigation visualisation** — tracking and
simulating autonomous mobile robots (AMRs) moving through a physical facility.

---

## Bounded Contexts

Three concerns share this module. They are not formally separated yet, but
they have distinct vocabularies that should not bleed into each other.

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Fleet Context                                                          │
│  "what are the robots doing right now?"                                 │
│                                                                         │
│  RobotConfig · RobotRuntime · RobotStatus · RobotMotionStatus           │
│  Waypoint · Route · PathIndex · Trail · Fleet                           │
└─────────────────────────────────────────────────────────────────────────┘
                           ↕ reconciled by syncRobotsFromConfig

┌─────────────────────────────────────────────────────────────────────────┐
│  Scene Context                                                          │
│  "what does the physical space look like?"                              │
│                                                                         │
│  FacilityModel · FloorZ · Obstacle · SceneBounds                       │
│  CoordinateSystem · WorldPosition                                       │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│  Viewer Context                                                         │
│  "how does the user control what they see?"                             │
│                                                                         │
│  Camera · OrbitControls · ViewportGizmo · DropPoint · RoofSlice        │
│  GridAxes · ViewerControls (the React↔Three.js bridge)                 │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Three.js Terminology vs Business Logic

Three.js is the rendering engine. It has its own vocabulary — scene graph,
meshes, materials, geometries, raycasters — that has nothing to do with robots
or warehouses. The problem in this codebase is that Three.js terms have leaked
into the business layer, making it hard to tell which layer you are reading.

The table below maps every Three.js primitive used in this module to its
business meaning (or lack of one).

### The Three.js primitives and what they mean here

| Three.js term                               | What Three.js means                        | Business meaning in this module                                                                                                 |
| ------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `THREE.Scene`                               | Container for all renderable objects       | **Viewport** — the rendering world; no domain concept maps to it                                                                |
| `THREE.Group`                               | An empty node that parents other objects   | Used to represent: `FacilityModel`, `RobotVisual`, `Trail`, `GridAxes` — the same type carries four different business concepts |
| `THREE.Mesh`                                | A piece of geometry + material             | Building wall / floor slab / robot body part / waypoint marker — depends entirely on context                                    |
| `THREE.Object3D`                            | Base class for anything in the scene       | Generic 3D object — used only in utility traversal functions                                                                    |
| `THREE.PerspectiveCamera`                   | A viewpoint with a field of view           | **Operator's viewpoint** — how the user looks at the facility                                                                   |
| `THREE.WebGLRenderer`                       | Converts scene + camera to pixels          | **Rendering engine** — no business meaning                                                                                      |
| `OrbitControls`                             | Mouse-driven camera orbit / pan / zoom     | **Camera navigation** — a viewer concern                                                                                        |
| `ViewportGizmo`                             | Orientation cube widget                    | **Orientation indicator** — shows which way is up/north                                                                         |
| `THREE.Box3`                                | Axis-aligned bounding box                  | Used as: `Obstacle.bounds` (walls blocking robots), `RobotRuntime` collision volume                                             |
| `THREE.Vector3`                             | A 3D point or direction                    | **WorldPosition** — every robot position, waypoint, and target in the domain                                                    |
| `THREE.Plane`                               | An infinite mathematical plane             | Used as: `RoofClipPlane` (the horizontal cut), `DropPoint` picking plane                                                        |
| `THREE.Raycaster`                           | Ray from camera through a screen pixel     | **Mouse-to-world hit test** — used for drop point placement and waypoint clicking                                               |
| `THREE.Clock`                               | Frame delta time tracker                   | **Frame timer** — tells motion logic how much time has passed since last frame                                                  |
| `THREE.AmbientLight`                        | Fills shadows with diffuse light           | **Fill lighting** — no business meaning                                                                                         |
| `THREE.DirectionalLight`                    | Parallel sun-like light                    | **Sun light** — no business meaning                                                                                             |
| `THREE.GridHelper`                          | Flat grid of lines on a plane              | **Floor grid** — developer debug overlay                                                                                        |
| `THREE.AxesHelper`                          | RGB X/Y/Z arrows                           | **Coordinate axes** — developer debug overlay (red=X, green=Y, blue=Z up)                                                       |
| `THREE.BufferGeometry`                      | Raw vertex data on the GPU                 | **Trail path data** — the line geometry for a robot's traveled history or planned route                                         |
| `THREE.Line`                                | A polyline connecting vertices             | **Trail line** — either `plannedRoute` (faded) or `travelHistory` (solid)                                                       |
| `THREE.LineBasicMaterial`                   | Non-lit line colour                        | **Trail colour** — dim for planned route, full opacity for active trail                                                         |
| `THREE.MeshStandardMaterial`                | PBR physically-based material              | **Robot / drop-point surface** — the visible colour and finish                                                                  |
| `GLTFLoader`                                | Loads .glb / .gltf 3D files                | **Model loader** — loads the facility and robot GLTF files                                                                      |
| `DRACOLoader`                               | Decompresses DRACO-encoded geometry        | **Compression decoder** — the facility model is Draco-compressed                                                                |
| `SkeletonUtils.clone`                       | Deep-clones a rigged mesh                  | **Robot instance factory** — creates one independent visual copy per robot                                                      |
| `THREE.SphereGeometry`                      | Sphere mesh                                | **Drop point shape** — the yellow debug sphere                                                                                  |
| `THREE.Color`                               | RGB colour value                           | **Robot / trail colour** — configured per robot in the API response                                                             |
| `clippingPlanes` on renderer                | Discards fragments outside a plane         | **Roof slice** — cuts the building horizontally so you can see inside                                                           |
| `polygonOffset` on material                 | Shifts depth values to prevent z-fighting  | **Coplanar surface fix** — walls in architectural exports overlap at edges                                                      |
| `depthWrite: false`                         | Don't write to depth buffer                | **Transparent overlay fix** — prevents transparent glass/trails from hiding things behind them                                  |
| `renderOrder`                               | Controls draw order independently of depth | **Overlay draw order** — ensures trail lines and drop point sphere draw on top                                                  |
| `root.traverse()`                           | Walk every node in a subtree               | **Scene graph walker** — used for material patching and disposal                                                                |
| `requestAnimationFrame`                     | Browser animation frame callback           | **Render loop** — runs every frame: move robots, render, draw gizmo                                                             |
| `ResizeObserver`                            | DOM element resize callback                | **Viewport resize handler** — keeps camera aspect ratio correct                                                                 |
| `geometry.dispose()` / `material.dispose()` | Free GPU memory                            | **GPU cleanup** — must run on unmount or geometry leaks VRAM                                                                    |
| `DEFAULT_UP`                                | Global up vector for all objects           | **World up axis** — overridden to `(0,0,1)` for robotics Z-up convention                                                        |
| `logarithmicDepthBuffer`                    | Non-linear depth buffer                    | **Large-scene depth fix** — prevents z-fighting across the scale range of a building                                            |

---

## The Scene Graph — Three.js Structure vs Business Meaning

The scene graph is how Three.js organises all objects. Reading it without
business labels is meaningless. Here it is with both layers visible:

```
THREE.Scene  (the viewport — no domain concept)
│
├── THREE.AmbientLight          → fill lighting (no domain meaning)
├── THREE.DirectionalLight      → sun light (no domain meaning)
│
├── THREE.Group                 → FacilityModel
│   │   (gltf.scene, rotated +90° around X to convert Y-up → Z-up)
│   ├── THREE.Mesh              → wall
│   ├── THREE.Mesh              → floor slab
│   ├── THREE.Mesh              → ceiling
│   └── ...                     → all other building geometry
│
├── THREE.Group                 → GridAxes (developer debug overlay)
│   ├── THREE.GridHelper        → floor grid (XY plane, Z-up)
│   └── THREE.AxesHelper        → XYZ direction arrows
│
├── THREE.Mesh                  → DropPointMarker (yellow debug sphere)
│
│   ── per robot (one set per RobotRuntime) ──
│
├── THREE.Group                 → RobotVisual  (currently named "root")
│   │   root.name = "robot:{id}"
│   └── THREE.Group             → cloned robot mesh (from robot.glb)
│       ├── THREE.Mesh          → robot body part
│       └── ...
│
└── THREE.Group                 → Trail  (currently named "trail.group")
    │   group.name = "trail:{id}"
    ├── THREE.Line              → plannedRoute  (faded, full path waypoints)
    └── THREE.Line              → travelHistory (solid, visited positions)
```

**The key observation:** `THREE.Group` does all the heavy lifting for domain
concepts — facility, robot visual, trail — but carries no label. Every domain
concept is anonymous inside the Three.js layer. That is where the naming
confusion comes from.

---

## Where Three.js Terms Have Leaked Into the Business Layer

These are the exact spots where a developer reading business logic hits a
Three.js wall:

### 1. `RobotRuntime.root` — engine term inside the domain aggregate

```ts
// robot-types.tsx
export type RobotRuntime = {
  root: THREE.Group;   // ← "root" is scene-graph language
  ...
};

// new-scene-viewer.tsx — business logic
robot.root.position.set(position.x, position.y, position.z);
robot.root.rotation.z = movementHeadingToModelHeading(stepResult.heading);
```

A business developer reading `robot.root.position` has to know that "root"
means "the Three.js Group node at the top of this robot's scene subtree".
The business concept is: **move the robot to this position, face this heading**.

**Should be:** `robot.visual.position` / `robot.visual.rotation.z`

---

### 2. `StaticCollisionBox` / `Box3` — physics-engine terms for "obstacle"

```ts
// robot-types.tsx
export type StaticCollisionBox = {
  box: THREE.Box3; // ← Three.js bounding box
  name: string;
};

// scene-collision.ts
collectStaticCollisionBoxes(root, floorZ);
findRobotCollision({ robot, robots, staticCollisionBoxes });
```

The business rule is: **a robot cannot enter space occupied by a wall or
another robot**. `StaticCollisionBox` and `Box3` are how Three.js represents
that test internally, but they surface into the domain vocabulary.

**Should be:**

```ts
export type Obstacle = {
  bounds: THREE.Box3; // Three.js stays but is named for its purpose
  name: string;
};

extractObstaclesFromBuilding(facilityModel, floorZ);
findBlockingObstacle({ robot, fleet, obstacles });
```

---

### 3. `DropPointCoords` — debug-UI type used as the universal position

```ts
// robot-types.tsx
export type DropPointCoords = { x: number; y: number; z: number };

// Used for business positions:
position?: Partial<DropPointCoords>;   // where the robot starts
target?: Partial<DropPointCoords>;     // where it's going
```

`THREE.Vector3` is Three.js's position type. `DropPointCoords` is the plain
`{x,y,z}` equivalent used across the business layer. But its name comes from
the Viewer context (the debug drop-point sphere), not from the domain.

**The confusion:** when you read `robot.config.position: Partial<DropPointCoords>`
it sounds like a robot has a "drop point" as its position — wrong. The robot
has a **world position**.

**Should be:** `WorldPosition` — named after what it represents in space, not
after the debug widget that happens to display it.

---

### 4. `tuneMaterials(root: THREE.Object3D)` — engine fix exposed as business utility

```ts
// robot-runtime-utils.ts
export function tuneMaterials(root: THREE.Object3D) { ... }

// Called in business flow:
tuneMaterials(gltf.scene);      // on facility load
tuneMaterials(robotTemplate);   // on robot template load
tuneMaterials(visual);          // on each robot clone
```

`THREE.Object3D` and "tune materials" are pure rendering concerns — they fix
coplanar z-fighting and transparent surface ordering, artifacts that only exist
because GLTF exporters from architectural tools produce imperfect output.
This function should live in the Scene/rendering layer and never appear in
fleet code.

**Should be:** `fixGltfRenderingArtifacts(model: THREE.Object3D)` — and only
called at load time in scene setup, not scattered through robot creation.

---

### 5. `loadedScene: THREE.Group | null` — the facility has no name

```ts
// new-scene-viewer.tsx
let loadedScene: THREE.Group | null = null;

// Then:
if (loadedScene) {
  disposeObject3D(loadedScene);
  scene.remove(loadedScene);
}
```

The facility model — the building robots navigate inside — is a `THREE.Group`
with no business name. Every interaction with it reads as Three.js plumbing.

**Should be:** `let facilityModel: THREE.Group | null = null`

---

## Pure Three.js (no domain meaning) vs Domain-Carrying Three.js

Some Three.js objects are purely infrastructure — you never reason about them
in domain terms. Others carry domain meaning and deserve domain names.

```
PURE INFRASTRUCTURE — keep as Three.js, no domain name needed
─────────────────────────────────────────────────────────────
THREE.Scene             — the viewport container
THREE.WebGLRenderer     — the rendering engine
THREE.PerspectiveCamera — the camera (Viewer concern, not Fleet)
OrbitControls           — camera navigation
THREE.AmbientLight      — fill light
THREE.DirectionalLight  — sun light
THREE.Clock             — frame delta timer
THREE.BufferGeometry    — raw GPU vertex buffer (internal to trail)
requestAnimationFrame   — the render loop tick
ResizeObserver          — viewport resize handler
geometry.dispose()      — GPU cleanup


DOMAIN-CARRYING — these need domain names
──────────────────────────────────────────
THREE.Group (gltf.scene)        → FacilityModel
THREE.Group (robot root)        → RobotVisual
THREE.Group (trail group)       → Trail
THREE.Box3 (collision box)      → Obstacle.bounds
THREE.Vector3 (any position)    → WorldPosition
THREE.Plane (roof clip)         → RoofSlice.plane
THREE.Line (planned path)       → PlannedRoute
THREE.Line (active trail)       → TravelHistory
THREE.Plane (drop point plane)  → DropPoint.pickingPlane
```

---

## Proposed Ubiquitous Language (shared glossary)

### Business terms — these should appear in all code, comments, and PR descriptions

| Concept                                         | Current code name     | Proposed name               | Layer         |
| ----------------------------------------------- | --------------------- | --------------------------- | ------------- |
| The physical building                           | `loadedScene`         | `FacilityModel`             | Scene         |
| The collection of live robots                   | `robots: Map<...>`    | `Fleet`                     | Fleet         |
| A robot's position/target/waypoint coord        | `DropPointCoords`     | `WorldPosition`             | Fleet + Scene |
| A robot's 3D presence in the scene              | `RobotRuntime.root`   | `RobotVisual`               | Fleet         |
| Something a robot cannot pass through           | `StaticCollisionBox`  | `Obstacle`                  | Scene         |
| The visual history of robot movement            | `activeLine`          | `TravelHistory`             | Fleet         |
| The pre-drawn planned route                     | `plannedLine`         | `PlannedRoute`              | Fleet         |
| The imperative React↔Three.js bridge           | `SceneViewerApi`      | `ViewerControls`            | Viewer        |
| A change-detection fingerprint for position     | `coordKey`            | `positionSignature`         | Fleet         |
| A change-detection fingerprint for route        | `pathKey`             | `routeSignature`            | Fleet         |
| A change-detection fingerprint for trail config | `robotTrailKey`       | `trailSignature`            | Fleet         |
| The coordinate frame from the API/JSON          | `configCoordsToWorld` | `navigationCoordsToWorld`   | Scene         |
| Fixing GLTF import rendering bugs               | `tuneMaterials`       | `fixGltfRenderingArtifacts` | Scene         |
| An active Manhattan routing plan (dead code)    | `DriveState`          | `MotionPlan`                | Fleet         |

### Three.js terms that are fine to keep — they live in the right layer

| Three.js term                        | Where it belongs                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| `THREE.Scene`, `THREE.WebGLRenderer` | Scene setup only — never in fleet code                                       |
| `THREE.Vector3`                      | Internal to Three.js helpers — convert to `WorldPosition` at domain boundary |
| `THREE.Box3`                         | Inside `Obstacle.bounds` — named field, Three.js implementation detail       |
| `THREE.Group`, `THREE.Mesh`          | Scene layer only — not in `robot-types.tsx`                                  |
| `OrbitControls`, `ViewportGizmo`     | Viewer layer only                                                            |
| `GLTFLoader`, `DRACOLoader`          | Scene setup only                                                             |

---

## What to Rename First (highest payoff, lowest blast radius)

| #   | Rename                                            | Files touched         | Impact                                             |
| --- | ------------------------------------------------- | --------------------- | -------------------------------------------------- |
| 1   | `DropPointCoords` → `WorldPosition`               | ~12 files, ~30 usages | Removes the biggest naming collision in the domain |
| 2   | `StaticCollisionBox` → `Obstacle`                 | 4 files               | Makes collision logic read as domain logic         |
| 3   | `loadedScene` → `facilityModel` (local var)       | 1 file                | Names the core domain entity                       |
| 4   | `SceneViewerApi` → `ViewerControls`               | 2 files               | Removes the false "API" connotation                |
| 5   | `RobotRuntime.root` → `RobotRuntime.visual`       | ~8 files              | Removes Three.js jargon from the aggregate         |
| 6   | `configCoordsToWorld` → `navigationCoordsToWorld` | 3 files               | Names the source coordinate frame                  |
| 7   | `tuneMaterials` → `fixGltfRenderingArtifacts`     | 4 files               | Names the problem, not the mechanism               |
| 8   | `robots` Map → `fleet`                            | 1 file                | Names the aggregate collection                     |

Do 1 and 2 first. They affect the most code and will make every other file
read correctly without touching any logic.

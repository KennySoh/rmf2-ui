Site Viewer Design
Overview

The Site Viewer is a Three.js based Digital Twin Viewer.

The viewer visualizes:

Layout (from LIF)
Mobile Robots (from VDA5050)
Devices (from Device Controllers)

The Site is the source of truth.

Three.js is responsible for rendering the Site.

Terminology Mapping
LIF Site Three.js
Layout Layout layoutGroup
Node LayoutNode nodeMesh
Edge LayoutEdge edgeLine
Action LayoutAction actionMarker
Station Station stationMesh
AGV State MobileRobot robotGroup
Device State Device deviceGroup
Rack / Cart / Box Asset assetGroup
Site Model
Site
├── Layout
├── MobileRobots
├── Devices
└── Assets
Layout

Represents the static physical structure of the facility.

Layout
├── Nodes
├── Edges
├── Stations
├── Devices
└── Assets
Nodes
type LayoutNode = {
id: string
x: number
y: number
actions: LayoutAction[]
}
Edges
type LayoutEdge = {
id: string
startNodeId: string
endNodeId: string
actions: LayoutAction[]
}
Actions
type LayoutAction = {
id: string
type: string
}

Examples:

OPEN_DOOR
REQUEST_LIFT
PICKUP
DROPOFF
DOCK
UNDOCK

Interpretation:

# Node Action

Do something at a location

# Edge Action

Do something while travelling
Mobile Robots

Live robot state.

MobileRobots
├── AGV
├── AMR
└── Humanoid

Robot state includes:

Pose
Battery
Connection
State
Devices

Live device state.

Devices
├── Door
├── Lift
├── Charger
├── Conveyor
└── RobotArm

Device state includes:

Connection
State

Examples:

ONLINE
OFFLINE

OPEN
CLOSED

RUNNING
IDLE

ERROR
Assets

Static physical assets.

Assets
├── Rack
├── Cart
├── Box
└── Pallet
Device Placement

Devices belong to the Layout because they physically exist at fixed positions.

Layout
├── Nodes
├── Edges
├── Stations
├── Devices
└── Assets

Examples:

Door01
Lift01
Conveyor01
RobotArm01
Charger01

Example model:

type LayoutDevice = {
id: string
type: string
x: number
y: number
}

Important distinction:

# Layout Device

Physical Location

# Device State

Current Operational State

Example:

Door01
x=10
y=5

Runtime state:

OPEN
ONLINE
Three.js Scene Structure
Scene
├── layoutGroup
├── mobileRobotsGroup
├── devicesGroup
└── assetsGroup

Expanded:

Scene
├── layoutGroup
│ ├── nodeMeshes
│ ├── edgeLines
│ ├── stationMeshes
│ ├── deviceMeshes
│ └── assetMeshes
│
├── mobileRobotsGroup
│ ├── agv_01_group
│ ├── agv_02_group
│ └── humanoid_01_group
│
├── devicesGroup
│
└── assetsGroup
Rendering Mapping
LayoutNode -> Mesh
LayoutEdge -> Line
LayoutAction -> Marker Mesh

MobileRobot -> Group
Device -> Group
Asset -> Group

Examples:

LayoutNode
↓
nodeMesh

LayoutEdge
↓
edgeLine

MobileRobot
↓
robotGroup

Door
↓
doorGroup
Repository Structure
src/
├── site/
│ ├── Site.ts
│ ├── Layout.ts
│ ├── MobileRobot.ts
│ ├── Device.ts
│ └── Asset.ts
│
├── three/
│ ├── ThreeApp.ts
│ ├── layoutGroup.ts
│ ├── mobileRobotsGroup.ts
│ ├── devicesGroup.ts
│ └── assetsGroup.ts
│
├── lif/
│ └── loadLifLayout.ts
│
├── mqtt/
│ ├── vda5050State.ts
│ └── deviceState.ts
│
└── main.ts
Data Sources
Layout

Source:

LIF

Flow:

LIF
↓
Site.Layout
↓
layoutGroup
Mobile Robots

Source:

VDA5050

Flow:

VDA5050
↓
Site.MobileRobots
↓
mobileRobotsGroup
Devices

Source:

Device Controllers

Flow:

Device Controller
↓
Site.Devices
↓
devicesGroup
Runtime Flow
Startup
Load LIF
↓
Build Site.Layout
↓
Build layoutGroup
↓
Render Scene
Robot Updates
VDA5050
↓
Update Site.MobileRobots
↓
Update mobileRobotsGroup
↓
Render Scene
Device Updates
Device Controller
↓
Update Site.Devices
↓
Update devicesGroup
↓
Render Scene
Simulation Mode
Live Mode
VDA5050 MQTT
Device MQTT
↓
Site
↓
Scene
Simulation Mode
Mock Robot States
Mock Device States
↓
Site
↓
Scene

Only the input source changes.

The Site and Scene remain identical.

Guiding Principle
LIF
=
Facility Layout

# Site

Current Facility State

# Three.js

Visual Representation of the Site

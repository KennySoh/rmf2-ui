export type LayoutAction = {
  id: string;
  /** OPEN_DOOR | REQUEST_LIFT | PICKUP | DROPOFF | DOCK | UNDOCK */
  type: string;
};

export type LayoutNode = {
  id: string;
  x: number;
  y: number;
  /** Actions executed at this node (do something at a location). */
  actions: LayoutAction[];
};

export type LayoutEdge = {
  id: string;
  startNodeId: string;
  endNodeId: string;
  /** Actions executed while traversing this edge (do something while travelling). */
  actions: LayoutAction[];
};

export type Station = {
  id: string;
  name: string;
  /** Node where robots interact with this station. */
  nodeId: string;
  /** charger | dock | handoff | lift-entry */
  type: string;
};

/**
 * A device fixed at a known location in the layout.
 * Distinct from Device (live operational state) — this is purely physical placement.
 */
export type LayoutDevice = {
  id: string;
  /** Door | Lift | Charger | Conveyor | RobotArm */
  type: string;
  x: number;
  y: number;
};

export type LayoutAsset = {
  id: string;
  /** Rack | Cart | Box | Pallet */
  type: string;
  x: number;
  y: number;
  height?: number;
};

/** The static physical structure of the facility, parsed from LIF. */
export type Layout = {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  stations: Station[];
  /** Physical locations of devices (Door, Lift, etc.) — not their live state. */
  devices: LayoutDevice[];
  assets: LayoutAsset[];
};

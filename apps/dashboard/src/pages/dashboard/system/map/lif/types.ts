/** Raw LIF JSON — Layout Interchange Format (VDA5050 standard). */

export type LifActionParameter = {
  key: string;
  value: string;
};

export type LifAction = {
  actionId: string;
  actionType: string;
  actionDescription?: string;
  blockingType?: 'NONE' | 'SOFT' | 'HARD';
  actionParameters?: LifActionParameter[];
};

export type LifNodePosition = {
  x: number;
  y: number;
  mapId?: string;
  mapDescription?: string;
};

export type LifNode = {
  nodeId: string;
  nodeDescription?: string;
  nodePosition: LifNodePosition;
  actions?: LifAction[];
};

export type LifEdge = {
  edgeId: string;
  edgeDescription?: string;
  startNodeId: string;
  endNodeId: string;
  maxSpeed?: number;
  maxRotationSpeed?: number;
  length?: number;
  orientation?: number;
  orientationType?: 'GLOBAL' | 'TANGENTIAL';
  direction?: 'LEFT' | 'RIGHT' | 'OMNI';
  rotationAllowed?: boolean;
  actions?: LifAction[];
};

export type LifStationPosition = {
  x: number;
  y: number;
  mapId?: string;
};

export type LifStation = {
  stationId: string;
  interactionNodeIds: string[];
  stationDescription?: string;
  stationName?: string;
  stationHeight?: number;
  stationType?: string;
  stationPosition?: LifStationPosition;
};

export type LifMetaInformation = {
  projectIdentification?: string;
  creator?: string;
  exportTimestamp?: string;
  layoutVersion?: string;
  layoutLevelId?: string;
  layoutName?: string;
  layoutDescription?: string;
};

/** Top-level LIF file structure. */
export type LifFile = {
  metaInformation?: LifMetaInformation;
  nodes: LifNode[];
  edges: LifEdge[];
  stations?: LifStation[];
};

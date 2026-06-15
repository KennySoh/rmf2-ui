/**
 * VDA5050 AgvState message — received on topic:
 *   uagv/v2/{manufacturer}/{serialNumber}/state
 *
 * Subset of the full VDA5050 2.0 spec covering the fields needed for visualization.
 */

export type Vda5050OperatingMode =
  | 'AUTOMATIC'
  | 'SEMIAUTOMATIC'
  | 'MANUAL'
  | 'SERVICE'
  | 'TEACHING_PENDANT';

export type Vda5050AgvPosition = {
  x: number;
  y: number;
  theta: number;
  mapId: string;
  positionInitialized: boolean;
  deviationRange?: number;
};

export type Vda5050Velocity = {
  vx?: number;
  vy?: number;
  omega?: number;
};

export type Vda5050BatteryState = {
  batteryCharge: number; // 0–100 %
  batteryVoltage?: number;
  batteryHealth?: number;
  charging: boolean;
  reach?: number;
};

export type Vda5050NodeState = {
  nodeId: string;
  sequenceId: number;
  nodeDescription?: string;
  released: boolean;
};

export type Vda5050EdgeState = {
  edgeId: string;
  sequenceId: number;
  edgeDescription?: string;
  released: boolean;
};

export type Vda5050ErrorLevel = 'WARNING' | 'FATAL';

export type Vda5050Error = {
  errorType: string;
  errorLevel: Vda5050ErrorLevel;
  errorDescription?: string;
  errorReferences?: { referenceKey: string; referenceValue: string }[];
};

/** Full VDA5050 AgvState message. */
export type Vda5050AgvState = {
  headerId: number;
  timestamp: string;
  version: string;
  manufacturer: string;
  serialNumber: string;
  orderId: string;
  orderUpdateId: number;
  lastNodeId: string;
  lastNodeSequenceId: number;
  nodeStates: Vda5050NodeState[];
  edgeStates: Vda5050EdgeState[];
  agvPosition?: Vda5050AgvPosition;
  velocity?: Vda5050Velocity;
  batteryState: Vda5050BatteryState;
  operatingMode: Vda5050OperatingMode;
  loads?: unknown[];
  driving: boolean;
  paused?: boolean;
  newBaseRequest?: boolean;
  distanceSinceLastNode?: number;
  informations?: unknown[];
  errors: Vda5050Error[];
  safetyState: {
    eStop: 'AUTOACK' | 'MANUAL' | 'REMOTE' | 'NONE';
    fieldViolation: boolean;
  };
};

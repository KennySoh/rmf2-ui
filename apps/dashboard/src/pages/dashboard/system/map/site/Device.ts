export type DeviceType = 'Door' | 'Lift' | 'Charger' | 'Conveyor' | 'RobotArm';

export type DeviceConnectionState = 'ONLINE' | 'OFFLINE';

export type DeviceOperationalState =
  | 'OPEN'
  | 'CLOSED'
  | 'RUNNING'
  | 'IDLE'
  | 'ERROR'
  | 'UNKNOWN';

/**
 * Live operational state of one device, updated from Device Controller messages.
 * The physical location of the device lives in Layout.devices (LayoutDevice), not here.
 */
export type Device = {
  id: string;
  type: DeviceType;
  connectionState: DeviceConnectionState;
  operationalState: DeviceOperationalState;
  /** Optional: current floor for Lift devices. */
  currentFloor?: number;
  /** Optional: target floor for Lift devices in motion. */
  targetFloor?: number;
};

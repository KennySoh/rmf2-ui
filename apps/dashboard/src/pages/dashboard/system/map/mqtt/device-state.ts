/**
 * Device Controller state message — format is project-specific (not a VDA5050 standard).
 * Received on topic: devices/{deviceId}/state
 *
 * This type defines the expected message shape. Adjust to match your Device Controller API.
 */

export type DeviceStateMessage = {
  /** Device id matching LayoutDevice.id from the LIF. */
  deviceId: string;
  /** Door | Lift | Charger | Conveyor | RobotArm */
  deviceType: string;
  connectionState: 'ONLINE' | 'OFFLINE';
  operationalState:
    | 'OPEN'
    | 'CLOSED'
    | 'RUNNING'
    | 'IDLE'
    | 'ERROR'
    | 'UNKNOWN';
  /** For Lift: current floor number. */
  currentFloor?: number;
  /** For Lift in motion: target floor. */
  targetFloor?: number;
  timestamp: string;
};

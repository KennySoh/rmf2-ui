import type { Vda5050AgvState, Vda5050OperatingMode } from './vda5050-state';
import type {
  MobileRobot,
  MobileRobotOperatingState,
  MobileRobotType,
} from '../site/MobileRobot';

function mapOperatingMode(
  mode: Vda5050OperatingMode,
  hasEStop: boolean,
  hasFatalError: boolean,
): MobileRobotOperatingState {
  if (hasEStop) return 'EMERGENCY_STOP';
  if (hasFatalError) return 'ERROR';
  switch (mode) {
    case 'AUTOMATIC':
      return 'AUTOMATIC';
    case 'SEMIAUTOMATIC':
      return 'SEMIAUTOMATIC';
    default:
      return 'MANUAL';
  }
}

/**
 * Parse a VDA5050 AgvState message into the MobileRobot domain model.
 * Pure function — no side effects.
 *
 * @param state   Raw AgvState from the MQTT broker.
 * @param robotId Stable application-level id for this robot (e.g. "agv-01").
 *                Defaults to "{manufacturer}/{serialNumber}" if omitted.
 * @param type    Robot type classification. Defaults to 'AGV'.
 */
export function parseVda5050State(
  state: Vda5050AgvState,
  robotId?: string,
  type: MobileRobotType = 'AGV',
): MobileRobot {
  const hasEStop = state.safetyState.eStop !== 'NONE';
  const hasFatalError = state.errors.some((e) => e.errorLevel === 'FATAL');

  return {
    id: robotId ?? `${state.manufacturer}/${state.serialNumber}`,
    type,
    manufacturer: state.manufacturer,
    serialNumber: state.serialNumber,
    pose: {
      x: state.agvPosition?.x ?? 0,
      y: state.agvPosition?.y ?? 0,
      heading: state.agvPosition?.theta ?? 0,
    },
    batteryLevel: state.batteryState.batteryCharge,
    connectionState: 'ONLINE',
    operatingState: mapOperatingMode(
      state.operatingMode,
      hasEStop,
      hasFatalError,
    ),
    orderId: state.orderId || undefined,
    errors: state.errors.map(
      (e) => e.errorDescription ?? e.errorType ?? 'unknown error',
    ),
  };
}

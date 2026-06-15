export type MobileRobotType = 'AGV' | 'AMR' | 'Humanoid';

export type MobileRobotPose = {
  x: number;
  y: number;
  /** Heading in radians, 0 = +X direction. */
  heading: number;
};

export type MobileRobotConnectionState = 'ONLINE' | 'OFFLINE';

export type MobileRobotOperatingState =
  | 'AUTOMATIC'
  | 'SEMIAUTOMATIC'
  | 'MANUAL'
  | 'ERROR'
  | 'EMERGENCY_STOP';

/** Live state of one robot, updated from VDA5050 AgvState messages. */
export type MobileRobot = {
  id: string;
  type: MobileRobotType;
  manufacturer?: string;
  serialNumber?: string;
  pose: MobileRobotPose;
  /** Battery state of charge, 0–100. */
  batteryLevel: number;
  connectionState: MobileRobotConnectionState;
  operatingState: MobileRobotOperatingState;
  /** VDA5050 order currently being executed, if any. */
  orderId?: string;
  /** Free-text description of current errors or warnings. */
  errors: string[];
};

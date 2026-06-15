import * as THREE from 'three';

export function readNumber(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export type WorldPosition = { x: number; y: number; z: number };

export type SceneBounds = {
  min: THREE.Vector3;
  max: THREE.Vector3;
  maxDim: number;
  floorZ: number;
};

export type RobotMotionStatus = 'idle' | 'moving' | 'disabled';

export type RobotStatus = {
  id: string;
  name: string;
  status: RobotMotionStatus;
  position: WorldPosition;
};

export type RobotRuntime = {
  id: string;
  name: string;
  visual: THREE.Group;
  status: RobotMotionStatus;
};

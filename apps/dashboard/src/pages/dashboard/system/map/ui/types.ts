import * as THREE from 'three';
import type { WorldPosition } from '../three/types';

export type LoadState = 'loading' | 'ready' | 'error';

export type CameraFrame = {
  center: THREE.Vector3;
  maxDim: number;
  sphereRadius: number;
  startPosition: THREE.Vector3;
  endPosition: THREE.Vector3;
};

export type SceneDebugInfo = {
  floorZ: number;
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
};

export type ViewerControls = {
  setShowGridAxes: (show: boolean) => void;
  setDropPointEnabled: (enabled: boolean) => void;
  setDropPointPosition: (position: WorldPosition) => void;
  setRoofSliceEnabled: (enabled: boolean) => void;
  setRoofSliceHeight: (height: number) => void;
  setLayoutVisible: (visible: boolean) => void;
};

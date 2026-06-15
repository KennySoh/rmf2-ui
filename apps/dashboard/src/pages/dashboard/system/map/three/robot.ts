import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import type { RobotRuntime } from './types';
import type { MobileRobot } from '../site/MobileRobot';
import { fixGltfRenderingArtifacts, disposeObject3D } from './facility';
import { ROBOT_MODEL_HEADING_OFFSET } from './constants';

function cloneRobotTemplate(template: THREE.Group): THREE.Group {
  const cloned = cloneSkeleton(template) as THREE.Group;

  cloned.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry = child.geometry.clone();
    child.material = Array.isArray(child.material)
      ? child.material.map((m) => m.clone())
      : child.material.clone();
  });

  return cloned;
}

type CreateRobotArgs = {
  id: string;
  name?: string;
  template: THREE.Group;
  floorZ: number;
  scene: THREE.Scene;
};

export function createRobot({
  id,
  name,
  template,
  floorZ,
  scene,
}: CreateRobotArgs): RobotRuntime {
  const mesh = cloneRobotTemplate(template);
  // Match the facility rotation: GLB is Y-up, this viewer is Z-up.
  mesh.rotation.x = Math.PI / 2;
  fixGltfRenderingArtifacts(mesh);

  const visual = new THREE.Group();
  visual.name = `robot:${id}`;
  visual.add(mesh);
  visual.position.set(0, 0, floorZ);

  scene.add(visual);

  return { id, name: name ?? id, visual, status: 'idle' };
}

export function removeRobot({
  id,
  scene,
  robots,
}: {
  id: string;
  scene: THREE.Scene;
  robots: Map<string, RobotRuntime>;
}) {
  const robot = robots.get(id);
  if (!robot) return;

  scene.remove(robot.visual);
  disposeObject3D(robot.visual);
  robots.delete(id);
}

/**
 * Apply a live VDA5050 AgvState snapshot to the robot's Three.js mesh.
 * Pose x/y are in world/LIF space — no coordinate transform needed.
 */
export function applyMobileRobotState(
  robot: RobotRuntime,
  state: MobileRobot,
  floorZ: number,
): void {
  robot.visual.position.set(state.pose.x, state.pose.y, floorZ);
  robot.visual.rotation.z = state.pose.heading + ROBOT_MODEL_HEADING_OFFSET;

  switch (state.operatingState) {
    case 'ERROR':
    case 'EMERGENCY_STOP':
      robot.status = 'disabled';
      break;
    case 'AUTOMATIC':
    case 'SEMIAUTOMATIC':
      robot.status = 'moving';
      break;
    default:
      robot.status = 'idle';
  }
}

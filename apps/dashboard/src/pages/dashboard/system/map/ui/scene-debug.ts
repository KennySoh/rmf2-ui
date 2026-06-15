import type { SceneBounds } from '../three/types';
import type { SceneDebugInfo } from './types';

export function toSceneDebugInfo(bounds: SceneBounds): SceneDebugInfo {
  return {
    floorZ: bounds.floorZ,
    min: { x: bounds.min.x, y: bounds.min.y, z: bounds.min.z },
    max: { x: bounds.max.x, y: bounds.max.y, z: bounds.max.z },
  };
}

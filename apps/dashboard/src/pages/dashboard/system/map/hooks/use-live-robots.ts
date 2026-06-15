import { useEffect, useRef, useState } from 'react';
import type * as React from 'react';

import type { LoadState } from '../ui/types';
import type { SceneBounds, RobotRuntime, RobotStatus } from '../three/types';
import type { MobileRobot } from '../site/MobileRobot';
import { ROBOT_MODEL_URL } from '../ui/constants';
import {
  applyMobileRobotState,
  createRobot,
  removeRobot,
} from '../three/robot';
import {
  fixGltfRenderingArtifacts,
  loadGltfAsync,
  disposeObject3D,
} from '../three/facility';
import type { SceneSetup } from './use-scene-setup';

/**
 * Wires VDA5050 robot state (from an MQTT subscriber) into the Three.js scene.
 *
 * Pass a `mobileRobots` map updated by your MQTT handler. Each map update
 * triggers a sync: new robots are created, removed robots are disposed, and
 * every robot's position/heading/status is applied from the latest AgvState.
 */
export function useLiveRobots(
  setupRef: React.RefObject<SceneSetup | null>,
  boundsRef: React.RefObject<SceneBounds | null>,
  onTickRef: React.RefObject<(deltaSeconds: number) => void>,
  loadState: LoadState,
  mobileRobots: Map<string, MobileRobot>,
) {
  const [robotStatuses, setRobotStatuses] = useState<RobotStatus[]>([]);

  const robotsRef = useRef<Map<string, RobotRuntime>>(new Map());
  const templateRef = useRef<import('three').Group | null>(null);

  // Load the robot GLB template once when the scene is ready.
  useEffect(() => {
    if (loadState !== 'ready') return;

    const setup = setupRef.current;
    if (!setup) return;

    const { scene, loader } = setup;
    let disposed = false;

    // No physics tick needed in live mode — rendering happens in the RAF loop.
    onTickRef.current = () => {};

    const init = async () => {
      try {
        const template = await loadGltfAsync(loader, ROBOT_MODEL_URL);
        if (disposed) {
          disposeObject3D(template);
          return;
        }
        fixGltfRenderingArtifacts(template);
        templateRef.current = template;
      } catch (err) {
        console.error('[useLiveRobots] Failed to load robot model:', err);
      }
    };

    void init();

    return () => {
      disposed = true;
      onTickRef.current = () => {};

      for (const id of Array.from(robotsRef.current.keys())) {
        removeRobot({ id, scene, robots: robotsRef.current });
      }

      if (templateRef.current) {
        disposeObject3D(templateRef.current);
        templateRef.current = null;
      }

      setRobotStatuses([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState]);

  // Sync mobileRobots map → Three.js scene on every MQTT state update.
  useEffect(() => {
    const setup = setupRef.current;
    const template = templateRef.current;
    if (!setup || !template) return;

    const { scene } = setup;
    const floorZ = boundsRef.current?.floorZ ?? 0;
    const robots = robotsRef.current;

    for (const id of Array.from(robots.keys())) {
      if (!mobileRobots.has(id)) removeRobot({ id, scene, robots });
    }

    for (const [id, state] of mobileRobots) {
      let robot = robots.get(id);
      if (!robot) {
        robot = createRobot({
          id,
          name: state.manufacturer ?? id,
          template,
          floorZ,
          scene,
        });
        robots.set(id, robot);
      }
      applyMobileRobotState(robot, state, floorZ);
    }

    setRobotStatuses(
      Array.from(robots.values()).map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status,
        position: {
          x: r.visual.position.x,
          y: r.visual.position.y,
          z: r.visual.position.z,
        },
      })),
    );
  }, [mobileRobots, boundsRef, setupRef]);

  return { robotStatuses };
}

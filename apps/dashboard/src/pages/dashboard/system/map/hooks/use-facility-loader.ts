import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import * as THREE from 'three';

import { DropPointMarker } from '../ui/drop-point';
import type { LoadState, SceneDebugInfo, ViewerControls } from '../ui/types';
import type { WorldPosition, SceneBounds } from '../three/types';
import {
  SCENE_URL,
  INITIAL_SHOW_ROOF_SLICE,
  INITIAL_ROOF_SLICE_HEIGHT,
} from '../ui/constants';
import {
  fixGltfRenderingArtifacts,
  computeSceneBounds,
  disposeObject3D,
} from '../three/facility';
import { toSceneDebugInfo } from '../ui/scene-debug';
import {
  animateIntroCamera,
  computeCameraFrame,
  frameCamera,
} from '../ui/camera';
import { createGridAxesHelpers } from '../ui/grid-axes';
import { createLayoutGroup, disposeLayoutGroup } from '../three/layout';
import type { Layout } from '../site/Layout';
import type { SceneSetup } from './use-scene-setup';

export type FacilityState = {
  loadState: LoadState;
  errorMessage: string | null;
  sceneDebug: SceneDebugInfo | null;
  dropPoint: WorldPosition;
  setDropPoint: Dispatch<SetStateAction<WorldPosition>>;
  viewerControlsRef: React.RefObject<ViewerControls | null>;
  resetOrbitRef: React.RefObject<(() => void) | null>;
  boundsRef: React.RefObject<SceneBounds | null>;
};

export function useFacilityLoader(
  setupRef: React.RefObject<SceneSetup | null>,
  showDropPointRef: React.RefObject<boolean>,
  layout: Layout | null = null,
): FacilityState {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sceneDebug, setSceneDebug] = useState<SceneDebugInfo | null>(null);
  const [dropPoint, setDropPoint] = useState<WorldPosition>({
    x: 0,
    y: 0,
    z: 0,
  });

  const viewerControlsRef = useRef<ViewerControls | null>(null);
  const resetOrbitRef = useRef<(() => void) | null>(null);
  const boundsRef = useRef<SceneBounds | null>(null);
  const dropPointRef = useRef<WorldPosition>({ x: 0, y: 0, z: 0 });
  const layoutGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const setup = setupRef.current;
    if (!setup) return;

    const { scene, camera, renderer, controls, loader } = setup;

    let disposed = false;
    let loadedScene: THREE.Group | null = null;
    let gridAxesHelpers: THREE.Group | null = null;
    let dropPointMarker: DropPointMarker | null = null;
    let cancelIntroCamera: (() => void) | null = null;

    const roofClipPlane = new THREE.Plane(
      new THREE.Vector3(0, 0, -1),
      INITIAL_ROOF_SLICE_HEIGHT,
    );
    renderer.clippingPlanes = INITIAL_SHOW_ROOF_SLICE ? [roofClipPlane] : [];

    const pickRaycaster = new THREE.Raycaster();
    const pickPointer = new THREE.Vector2();

    const onDropPointPointerDown = (event: PointerEvent) => {
      if (!showDropPointRef.current || !event.altKey || !dropPointMarker)
        return;

      const rect = renderer.domElement.getBoundingClientRect();
      pickPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pickPointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      pickRaycaster.setFromCamera(pickPointer, camera);

      const picked = dropPointMarker.pickOnPlane(
        pickRaycaster,
        dropPointRef.current.z,
      );
      if (!picked) return;

      dropPointRef.current = picked;
      dropPointMarker.setPosition(picked);
      setDropPoint(picked);
    };

    renderer.domElement.addEventListener('pointerdown', onDropPointPointerDown);

    loader.load(
      SCENE_URL,
      (gltf) => {
        if (disposed) return;

        loadedScene = gltf.scene;

        gltf.scene.rotation.x = Math.PI / 2;
        fixGltfRenderingArtifacts(gltf.scene);
        scene.add(gltf.scene);

        const bounds = computeSceneBounds(gltf.scene);
        boundsRef.current = bounds;

        gridAxesHelpers = createGridAxesHelpers(bounds);
        scene.add(gridAxesHelpers);

        dropPointMarker = new DropPointMarker(bounds.maxDim * 0.012);
        scene.add(dropPointMarker.mesh);

        const initialDrop: WorldPosition = {
          x: (bounds.min.x + bounds.max.x) / 2,
          y: (bounds.min.y + bounds.max.y) / 2,
          z: bounds.floorZ,
        };

        dropPointRef.current = initialDrop;
        dropPointMarker.setPosition(initialDrop);
        setDropPoint(initialDrop);

        viewerControlsRef.current = {
          setShowGridAxes(show) {
            if (gridAxesHelpers) gridAxesHelpers.visible = show;
          },
          setDropPointEnabled(enabled) {
            dropPointMarker?.setVisible(enabled);
          },
          setDropPointPosition(position) {
            dropPointMarker?.setPosition(position);
          },
          setRoofSliceEnabled(enabled) {
            renderer.clippingPlanes = enabled ? [roofClipPlane] : [];
          },
          setRoofSliceHeight(height) {
            roofClipPlane.constant = height;
          },
          setLayoutVisible(visible) {
            if (layoutGroupRef.current)
              layoutGroupRef.current.visible = visible;
          },
        };

        setSceneDebug(toSceneDebugInfo(bounds));

        const frame = computeCameraFrame(gltf.scene);
        resetOrbitRef.current = () => frameCamera(camera, controls, gltf.scene);

        setLoadState('ready');
        cancelIntroCamera = animateIntroCamera(camera, controls, frame);
      },
      undefined,
      (error) => {
        if (disposed) return;

        const message =
          error instanceof Error ? error.message : 'Failed to load 3D scene';
        setErrorMessage(message);
        setLoadState('error');
      },
    );

    return () => {
      disposed = true;

      cancelIntroCamera?.();
      cancelIntroCamera = null;
      resetOrbitRef.current = null;
      viewerControlsRef.current = null;
      boundsRef.current = null;

      renderer.clippingPlanes = [];
      renderer.domElement.removeEventListener(
        'pointerdown',
        onDropPointPointerDown,
      );

      dropPointMarker?.dispose();
      dropPointMarker = null;

      if (gridAxesHelpers) {
        scene.remove(gridAxesHelpers);
        disposeObject3D(gridAxesHelpers);
        gridAxesHelpers = null;
      }

      if (loadedScene) {
        disposeObject3D(loadedScene);
        scene.remove(loadedScene);
        loadedScene = null;
      }

      setSceneDebug(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bridge: rebuild layoutGroup whenever layout changes (after scene is ready).
  useEffect(() => {
    const setup = setupRef.current;
    if (!setup) return;

    const { scene } = setup;
    const floorZ = boundsRef.current?.floorZ ?? 0;

    if (layoutGroupRef.current) {
      scene.remove(layoutGroupRef.current);
      disposeLayoutGroup(layoutGroupRef.current);
      layoutGroupRef.current = null;
    }

    if (layout) {
      const group = createLayoutGroup(layout, floorZ);
      scene.add(group);
      layoutGroupRef.current = group;
    }

    return () => {
      if (layoutGroupRef.current) {
        setup.scene.remove(layoutGroupRef.current);
        disposeLayoutGroup(layoutGroupRef.current);
        layoutGroupRef.current = null;
      }
    };
  }, [layout]);

  return {
    loadState,
    errorMessage,
    sceneDebug,
    dropPoint,
    setDropPoint,
    viewerControlsRef,
    resetOrbitRef,
    boundsRef,
  };
}

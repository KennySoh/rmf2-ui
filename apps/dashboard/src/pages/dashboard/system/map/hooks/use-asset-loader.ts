import { useCallback, useEffect, useRef } from 'react';
import type * as React from 'react';

import type { LoadState } from '../ui/types';
import type { SceneBounds } from '../three/types';
import type { Layout } from '../site/Layout';
import { createAssetGroup } from '../three/asset';
import { disposeGroup } from '../three/facility';
import type { SceneSetup } from './use-scene-setup';

/**
 * Renders static assets (racks, carts, boxes, pallets) from the Layout into
 * the Three.js scene. Assets are static — created once when the layout loads
 * and never updated at runtime.
 */
export function useAssetLoader(
  setupRef: React.RefObject<SceneSetup | null>,
  boundsRef: React.RefObject<SceneBounds | null>,
  layout: Layout | null,
  loadState: LoadState,
) {
  const assetsParentRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const setup = setupRef.current;
    if (!setup || loadState !== 'ready') return;

    const { scene } = setup;
    const floorZ = boundsRef.current?.floorZ ?? 0;

    if (assetsParentRef.current) {
      scene.remove(assetsParentRef.current);
      disposeGroup(assetsParentRef.current);
      assetsParentRef.current = null;
    }

    if (!layout?.assets.length) return;

    const parent = new THREE.Group();
    parent.name = 'assetsGroup';
    scene.add(parent);
    assetsParentRef.current = parent;

    for (const layoutAsset of layout.assets) {
      parent.add(createAssetGroup(layoutAsset, floorZ));
    }

    return () => {
      if (assetsParentRef.current) {
        scene.remove(assetsParentRef.current);
        assetsParentRef.current = null;
      }
    };
  }, [layout, loadState, boundsRef, setupRef]);

  const setAssetsVisible = useCallback((visible: boolean) => {
    if (assetsParentRef.current) assetsParentRef.current.visible = visible;
  }, []);

  return { setAssetsVisible };
}

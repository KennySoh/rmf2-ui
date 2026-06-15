import { useCallback, useEffect, useRef } from 'react';
import type * as React from 'react';
import * as THREE from 'three';

import type { LoadState } from '../ui/types';
import type { SceneBounds } from '../three/types';
import type { Layout, LayoutDevice } from '../site/Layout';
import type { Device } from '../site/Device';
import { createDeviceGroup, updateDeviceGroupState } from '../three/device';
import { disposeGroup } from '../three/facility';
import type { SceneSetup } from './use-scene-setup';

type DeviceGroupEntry = { group: THREE.Group; layoutDevice: LayoutDevice };

/**
 * Manages device meshes in the Three.js scene.
 *
 * - Creates one THREE.Group per LayoutDevice when the layout loads.
 * - Exposes `updateDevice(device)` so callers (MQTT handlers) can push
 *   live Device state updates that change mesh colour.
 * - Returns `setDevicesVisible` for the scene control panel toggle.
 */
export function useDeviceState(
  setupRef: React.RefObject<SceneSetup | null>,
  boundsRef: React.RefObject<SceneBounds | null>,
  layout: Layout | null,
  loadState: LoadState,
) {
  const groupsRef = useRef<Map<string, DeviceGroupEntry>>(new Map());
  const devicesParentRef = useRef<THREE.Group | null>(null);
  const stateRef = useRef<Map<string, Device>>(new Map());

  useEffect(() => {
    const setup = setupRef.current;
    if (!setup || loadState !== 'ready') return;

    const { scene } = setup;
    const floorZ = boundsRef.current?.floorZ ?? 0;

    if (devicesParentRef.current) {
      scene.remove(devicesParentRef.current);
      disposeGroup(devicesParentRef.current);
      devicesParentRef.current = null;
    }
    groupsRef.current.clear();

    if (!layout?.devices.length) return;

    const parent = new THREE.Group();
    parent.name = 'devicesGroup';
    scene.add(parent);
    devicesParentRef.current = parent;

    for (const layoutDevice of layout.devices) {
      const group = createDeviceGroup(layoutDevice, floorZ);
      parent.add(group);
      groupsRef.current.set(layoutDevice.id, { group, layoutDevice });

      // Apply any cached state that arrived before layout loaded.
      const cached = stateRef.current.get(layoutDevice.id);
      if (cached) updateDeviceGroupState(group, layoutDevice, cached);
    }

    return () => {
      if (devicesParentRef.current) {
        scene.remove(devicesParentRef.current);
        devicesParentRef.current = null;
      }
      groupsRef.current.clear();
    };
  }, [layout, loadState, boundsRef, setupRef]);

  const updateDevice = useCallback((device: Device) => {
    stateRef.current.set(device.id, device);

    const entry = groupsRef.current.get(device.id);
    if (!entry) return;

    updateDeviceGroupState(entry.group, entry.layoutDevice, device);
  }, []);

  const setDevicesVisible = useCallback((visible: boolean) => {
    if (devicesParentRef.current) devicesParentRef.current.visible = visible;
  }, []);

  return { updateDevice, setDevicesVisible };
}

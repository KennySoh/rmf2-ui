import * as THREE from 'three';
import type { LayoutDevice } from '../site/Layout';
import type { Device, DeviceOperationalState } from '../site/Device';

const TYPE_COLOR: Record<string, number> = {
  Door: 0xf97316,
  Lift: 0x8b5cf6,
  Charger: 0x22c55e,
  Conveyor: 0x94a3b8,
  RobotArm: 0x3b82f6,
};

const STATE_COLOR: Partial<Record<DeviceOperationalState, number>> = {
  OPEN: 0x86efac,
  RUNNING: 0x86efac,
  ERROR: 0xef4444,
  UNKNOWN: 0x6b7280,
};

const OFFLINE_COLOR = 0x374151;

function makeGeometry(type: string): THREE.BufferGeometry {
  switch (type) {
    case 'Door':
      return new THREE.BoxGeometry(1.2, 0.08, 2.2);
    case 'Lift':
      return new THREE.BoxGeometry(2.0, 2.0, 0.1);
    case 'Charger':
      return new THREE.BoxGeometry(0.4, 0.3, 1.0);
    case 'Conveyor':
      return new THREE.BoxGeometry(2.0, 0.5, 0.5);
    case 'RobotArm':
      return new THREE.CylinderGeometry(0.25, 0.3, 0.8, 12);
    default:
      return new THREE.BoxGeometry(0.5, 0.5, 0.5);
  }
}

function resolveColor(device: LayoutDevice, state: Device | undefined): number {
  if (!state || state.connectionState === 'OFFLINE') return OFFLINE_COLOR;
  return (
    STATE_COLOR[state.operationalState] ?? TYPE_COLOR[device.type] ?? 0xaaaaaa
  );
}

/**
 * Create a Three.js Group representing a single LayoutDevice.
 * The group is placed at the device's LIF position, raised off the floor so
 * its base sits at floorZ.
 *
 * Call updateDeviceGroupState() whenever the live Device state changes.
 */
export function createDeviceGroup(
  device: LayoutDevice,
  floorZ: number,
): THREE.Group {
  const geometry = makeGeometry(device.type);
  const material = new THREE.MeshStandardMaterial({
    color: TYPE_COLOR[device.type] ?? 0xaaaaaa,
    roughness: 0.6,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `device-mesh:${device.id}`;

  const bbox = new THREE.Box3().setFromObject(mesh);
  const halfHeight = (bbox.max.z - bbox.min.z) / 2;
  mesh.position.z = halfHeight;

  const group = new THREE.Group();
  group.name = `device:${device.id}`;
  group.position.set(device.x, device.y, floorZ);
  group.add(mesh);

  return group;
}

export function updateDeviceGroupState(
  group: THREE.Group,
  device: LayoutDevice,
  state: Device | undefined,
): void {
  const mesh = group.getObjectByName(`device-mesh:${device.id}`);
  if (!(mesh instanceof THREE.Mesh)) return;

  const material = mesh.material as THREE.MeshStandardMaterial;
  material.color.setHex(resolveColor(device, state));
  material.opacity = state?.connectionState === 'OFFLINE' ? 0.4 : 0.85;
}

import * as THREE from 'three';
import type { LayoutAsset } from '../site/Layout';

const ASSET_COLOR: Record<string, number> = {
  Rack: 0x92400e,
  Cart: 0x6b7280,
  Box: 0xd97706,
  Pallet: 0xa16207,
};

function makeGeometry(type: string, height?: number): THREE.BufferGeometry {
  switch (type) {
    case 'Rack':
      return new THREE.BoxGeometry(1.2, 0.5, height ?? 2.0);
    case 'Cart':
      return new THREE.BoxGeometry(0.8, 0.5, height ?? 0.5);
    case 'Box':
      return new THREE.BoxGeometry(0.4, 0.4, height ?? 0.4);
    case 'Pallet':
      return new THREE.BoxGeometry(1.2, 0.8, height ?? 0.15);
    default:
      return new THREE.BoxGeometry(0.5, 0.5, height ?? 0.5);
  }
}

/**
 * Create a Three.js Group representing one LayoutAsset.
 * Placed at the asset's LIF x/y position with its base on the floor (floorZ).
 */
export function createAssetGroup(
  asset: LayoutAsset,
  floorZ: number,
): THREE.Group {
  const geometry = makeGeometry(asset.type, asset.height);
  const material = new THREE.MeshStandardMaterial({
    color: ASSET_COLOR[asset.type] ?? 0x888888,
    roughness: 0.8,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `asset-mesh:${asset.id}`;

  const bbox = new THREE.Box3().setFromObject(mesh);
  mesh.position.z = -bbox.min.z;

  const group = new THREE.Group();
  group.name = `asset:${asset.id}`;
  group.position.set(asset.x, asset.y, floorZ);
  group.add(mesh);

  return group;
}

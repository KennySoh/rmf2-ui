import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { SceneBounds } from './types';

export function fixGltfRenderingArtifacts(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];

    for (const material of materials) {
      // Coplanar faces in architectural exports often z-fight at grazing angles.
      material.polygonOffset = true;
      material.polygonOffsetFactor = 1;
      material.polygonOffsetUnits = 1;

      if (material.transparent || material.opacity < 1) {
        material.depthWrite = false;
        material.side = THREE.FrontSide;
        child.renderOrder = 1;
      } else if (material.side === THREE.DoubleSide) {
        material.side = THREE.FrontSide;
      }
    }
  });
}

export function computeSceneBounds(root: THREE.Object3D): SceneBounds {
  const box = new THREE.Box3().setFromObject(root);
  const min = box.min.clone();
  const max = box.max.clone();
  const size = box.getSize(new THREE.Vector3());

  return {
    min,
    max,
    maxDim: Math.max(size.x, size.y, size.z),
    // The facility GLB is Y-up; after rotation.x = π/2 the floor (Y=0) maps to
    // world Z=0. min.z can be negative because sub-floor geometry (foundations,
    // machine bases) extends below the navigable floor surface.
    floorZ: 0,
  };
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments
    ) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      materials.forEach((material) => material.dispose());
    }
  });
}

/** Dispose all Mesh geometry and materials inside a Group, then clear it. */
export function disposeGroup(group: THREE.Group) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
}

export function loadGltfAsync(loader: GLTFLoader, url: string) {
  return new Promise<THREE.Group>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (error) => reject(error),
    );
  });
}

import * as THREE from 'three';
import type { Layout, LayoutNode, LayoutEdge } from '../site/Layout';

const NODE_RADIUS = 0.12;
const NODE_HEIGHT = 0.04;
const NODE_COLOR = 0x3b82f6;
const ACTION_NODE_COLOR = 0xf59e0b;

const nodeGeometry = new THREE.CylinderGeometry(
  NODE_RADIUS,
  NODE_RADIUS,
  NODE_HEIGHT,
  16,
);
// CylinderGeometry is Y-up; rotate to lie flat on the XY floor plane in Z-up scene.
nodeGeometry.rotateX(Math.PI / 2);

function createNodeMesh(node: LayoutNode, floorZ: number): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({
    color: node.actions.length > 0 ? ACTION_NODE_COLOR : NODE_COLOR,
    roughness: 0.6,
    metalness: 0.1,
  });

  const mesh = new THREE.Mesh(nodeGeometry, material);
  mesh.name = `node:${node.id}`;
  mesh.position.set(node.x, node.y, floorZ + NODE_HEIGHT / 2);
  mesh.renderOrder = 5;

  return mesh;
}

const EDGE_Z_OFFSET = 0.02;
const EDGE_COLOR = 0x93c5fd;
const ACTION_EDGE_COLOR = 0xfcd34d;

function createEdgeLine(
  edge: LayoutEdge,
  nodeMap: Map<string, LayoutNode>,
  floorZ: number,
): THREE.Line | null {
  const start = nodeMap.get(edge.startNodeId);
  const end = nodeMap.get(edge.endNodeId);
  if (!start || !end) return null;

  const z = floorZ + EDGE_Z_OFFSET;
  const points = [
    new THREE.Vector3(start.x, start.y, z),
    new THREE.Vector3(end.x, end.y, z),
  ];

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: edge.actions.length > 0 ? ACTION_EDGE_COLOR : EDGE_COLOR,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });

  const line = new THREE.Line(geometry, material);
  line.name = `edge:${edge.id}`;
  line.renderOrder = 4;

  return line;
}

/**
 * Build a Three.js Group representing the full Layout.
 * Pure function: Layout → THREE.Group. No side effects.
 *
 * Scene structure produced:
 *   layoutGroup
 *   ├── edgeLines    (rendered below nodes so nodes appear on top)
 *   └── nodeMeshes
 */
export function createLayoutGroup(layout: Layout, floorZ: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'layoutGroup';
  group.visible = true;

  const nodeMap = new Map<string, LayoutNode>(
    layout.nodes.map((n) => [n.id, n]),
  );

  for (const edge of layout.edges) {
    const line = createEdgeLine(edge, nodeMap, floorZ);
    if (line) group.add(line);
  }

  for (const node of layout.nodes) {
    group.add(createNodeMesh(node, floorZ));
  }

  return group;
}

export function disposeLayoutGroup(group: THREE.Group) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];
      materials.forEach((m) => m.dispose());
    }
  });
}

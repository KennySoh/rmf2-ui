import type { LifFile, LifAction } from './types';
import type {
  Layout,
  LayoutAction,
  LayoutNode,
  LayoutEdge,
  Station,
} from '../site/Layout';

function parseActions(raw: LifAction[] | undefined): LayoutAction[] {
  if (!raw?.length) return [];
  return raw.map((a) => ({ id: a.actionId, type: a.actionType }));
}

/**
 * Parse a LIF JSON file into the Layout domain model.
 * Pure function — no side effects, no network calls.
 *
 * LIF → Layout
 *  nodes    → LayoutNode[]
 *  edges    → LayoutEdge[]
 *  stations → Station[]
 */
export function parseLifLayout(lif: LifFile): Layout {
  const nodes: LayoutNode[] = lif.nodes.map((n) => ({
    id: n.nodeId,
    x: n.nodePosition.x,
    y: n.nodePosition.y,
    actions: parseActions(n.actions),
  }));

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const edges: LayoutEdge[] = lif.edges
    .filter((e) => nodeMap.has(e.startNodeId) && nodeMap.has(e.endNodeId))
    .map((e) => ({
      id: e.edgeId,
      startNodeId: e.startNodeId,
      endNodeId: e.endNodeId,
      actions: parseActions(e.actions),
    }));

  const stations: Station[] = (lif.stations ?? [])
    .filter((s) => s.interactionNodeIds.length > 0)
    .map((s) => ({
      id: s.stationId,
      name: s.stationName ?? s.stationId,
      nodeId: s.interactionNodeIds[0],
      type: s.stationType ?? 'unknown',
    }));

  return { nodes, edges, stations, devices: [], assets: [] };
}

/** Fetch a LIF file from a URL and parse it into a Layout. */
export async function loadLifLayout(url: string): Promise<Layout> {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Failed to load LIF from ${url}: ${response.statusText}`);
  const json: LifFile = (await response.json()) as LifFile;
  return parseLifLayout(json);
}

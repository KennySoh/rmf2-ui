import type { Layout } from './Layout';
import type { MobileRobot } from './MobileRobot';
import type { Device } from './Device';
import type { Asset } from './Asset';

/**
 * The source of truth for the entire facility.
 *
 * Three.js is a read-only projection of this model.
 * Nothing writes to Site from Three.js — data flows one way.
 *
 *   LIF            → site.layout        → layoutGroup
 *   VDA5050        → site.mobileRobots  → mobileRobotsGroup
 *   Device MQTT    → site.devices       → devicesGroup
 *   (static)       → site.assets        → assetsGroup
 */
export type Site = {
  /** Static physical structure — loaded once from LIF. */
  layout: Layout | null;
  /** Live robot states — keyed by robot id, updated from VDA5050. */
  mobileRobots: Map<string, MobileRobot>;
  /** Live device states — keyed by device id, updated from Device Controllers. */
  devices: Map<string, Device>;
  /** Static physical assets — keyed by asset id. */
  assets: Map<string, Asset>;
};

export function createEmptySite(): Site {
  return {
    layout: null,
    mobileRobots: new Map(),
    devices: new Map(),
    assets: new Map(),
  };
}

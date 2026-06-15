export type AssetType = 'Rack' | 'Cart' | 'Box' | 'Pallet';

/**
 * A static physical asset with a known position in the facility.
 * Assets do not have live operational state — only location.
 */
export type Asset = {
  id: string;
  type: AssetType;
  x: number;
  y: number;
  /** Optional: height above floor in metres. */
  height?: number;
};

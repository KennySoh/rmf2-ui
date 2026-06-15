// The robot .glb is authored facing +X. In this Z-up scene, movement heading 0
// means "travelling in the +X direction". After the +90° X rotation applied to
// the mesh in createRobot (Y-up → Z-up), a further -π/2 around Z aligns the
// model nose with the movement vector. Formula: rotation.z = heading + OFFSET.
export const ROBOT_MODEL_HEADING_OFFSET = -Math.PI / 2;
export const DEFAULT_ROBOT_COLOR = '#00A3FF';

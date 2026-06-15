export const SCENE_URL = '/RMF2_SIM/Test_3.draco.glb';
export const ROBOT_MODEL_URL = '/robot.glb';
export const DRACO_DECODER_PATH = '/draco/gltf/';

// Cap pixel ratio at 2 to avoid excessive VRAM usage on high-DPI displays.
export const MAX_DEVICE_PIXEL_RATIO = 2;

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8008';
// Polled by useMockRobots; replace with MQTT when connecting to a real broker.
export const ROBOT_STATES_URL = `${API_BASE_URL}/api/robots/states`;

// Mosquitto WebSocket endpoint (port 9001). Override with VITE_MQTT_BROKER_URL.
export const MQTT_BROKER_URL =
  import.meta.env.VITE_MQTT_BROKER_URL || 'ws://localhost:9001';

export const INTRO_DURATION_MS = 500;
export const INTRO_START_DISTANCE_FACTOR = 1.5;
export const END_DISTANCE_FACTOR = 0.75;

// Z-up (robotics convention): END_VIEW_ANGLE is measured from +Z toward -Y,
// so 45° gives an isometric-style angled look from above.
export const END_VIEW_ANGLE = Math.PI / 4;

export const INITIAL_SHOW_ROOF_SLICE = true;
export const INITIAL_ROOF_SLICE_HEIGHT = 3.4;

import { useEffect, useRef, useState } from 'react';
import mqtt from 'mqtt';
import { parseVda5050State } from '../mqtt/vda5050-parser';
import type { Vda5050AgvState } from '../mqtt/vda5050-state';
import type { MobileRobot } from '../site/MobileRobot';
import { MQTT_BROKER_URL } from '../ui/constants';

// VDA5050 §6.3 topic: uagv/v2/{manufacturer}/{serialNumber}/state
const VDA5050_TOPIC = 'uagv/v2/+/+/state';

/**
 * Subscribe to the Mosquitto broker over WebSocket and return a live
 * Map<robotId, MobileRobot> updated on every incoming AgvState message.
 *
 * The serialNumber field is used as the stable robot id so the map key
 * is consistent with the REST fallback in useMockRobots.
 */
export function useMqttRobots(): Map<string, MobileRobot> {
  const [robots, setRobots] = useState<Map<string, MobileRobot>>(new Map());
  const robotsRef = useRef<Map<string, MobileRobot>>(new Map());

  useEffect(() => {
    const client = mqtt.connect(MQTT_BROKER_URL, {
      keepalive: 30,
      reconnectPeriod: 2000,
      connectTimeout: 10_000,
    });

    client.on('connect', () => {
      console.log('[MQTT] connected to', MQTT_BROKER_URL);
      client.subscribe(VDA5050_TOPIC, { qos: 0 }, (err) => {
        if (err) console.error('[MQTT] subscribe error:', err);
        else console.log('[MQTT] subscribed to', VDA5050_TOPIC);
      });
    });

    client.on('error', (err) => {
      console.warn('[MQTT] connection error:', err.message);
    });

    client.on('message', (_topic: string, payload: Buffer) => {
      try {
        const raw = JSON.parse(payload.toString()) as Vda5050AgvState;
        const robot = parseVda5050State(raw, raw.serialNumber);
        const next = new Map(robotsRef.current);
        next.set(robot.id, robot);
        robotsRef.current = next;
        setRobots(next);
      } catch (err) {
        console.warn('[MQTT] failed to parse message:', err);
      }
    });

    return () => {
      client.end(true);
    };
  }, []);

  return robots;
}

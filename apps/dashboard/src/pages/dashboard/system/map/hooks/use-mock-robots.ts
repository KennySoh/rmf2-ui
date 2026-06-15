import { useEffect, useRef, useState } from 'react';
import type { MobileRobot } from '../site/MobileRobot';
import { ROBOT_STATES_URL } from '../ui/constants';

const POLL_INTERVAL_MS = 100;

/**
 * Dev-only: polls /api/robots/states and returns a live Map<id, MobileRobot>.
 * The mock backend calculates robot positions from path + elapsed time.
 *
 * Replace this with a real MQTT subscriber hook when connecting to a broker.
 */
export function useMockRobots(): Map<string, MobileRobot> {
  const [robots, setRobots] = useState<Map<string, MobileRobot>>(new Map());
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;

    const poll = async () => {
      try {
        const res = await fetch(ROBOT_STATES_URL);
        if (!res.ok || cancelledRef.current) return;
        const states = (await res.json()) as MobileRobot[];
        if (cancelledRef.current) return;
        setRobots(new Map(states.map((s) => [s.id, s])));
      } catch {
        // Backend offline — leave map unchanged.
      }
    };

    void poll();
    const timerId = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelledRef.current = true;
      window.clearInterval(timerId);
    };
  }, []);

  return robots;
}

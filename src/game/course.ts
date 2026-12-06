import * as THREE from "three";
import { getTerrain } from "./terrain";

export const GATE_RADIUS = 9;
export type Gate = { position: THREE.Vector3; normal: THREE.Vector3 };

/** Swept plane intersection catches fast flights without awarding near misses. */
export function crossesGate(from: THREE.Vector3, to: THREE.Vector3, gate: Gate): boolean {
  const ax = from.x - gate.position.x;
  const ay = from.y - gate.position.y;
  const az = from.z - gate.position.z;
  const bx = to.x - gate.position.x;
  const by = to.y - gate.position.y;
  const bz = to.z - gate.position.z;
  const a = ax * gate.normal.x + ay * gate.normal.y + az * gate.normal.z;
  const b = bx * gate.normal.x + by * gate.normal.y + bz * gate.normal.z;
  if (a * b > 0 || Math.abs(a - b) < 0.00001) return false;
  const t = a / (a - b);
  const x = ax + (bx - ax) * t;
  const y = ay + (by - ay) * t;
  const z = az + (bz - az) * t;
  return x * x + y * y + z * z < (GATE_RADIUS - 1) ** 2;
}

let cached: Gate[] | undefined;
export function getCourse(): Gate[] {
  if (cached) return cached;
  const terrain = getTerrain();
  const angle = Math.atan2(terrain.spawn.z, terrain.spawn.x);
  const points = Array.from({ length: 8 }, (_, i) => {
    const a = angle + (i * Math.PI) / 4;
    const radius = i === 0 ? Math.max(35, Math.hypot(terrain.spawn.x, terrain.spawn.z) - 48) : 100;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    // Sample the incoming corridor as well as the gate so the route clears ridges.
    return new THREE.Vector3(x, terrain.sampleHeight(x, z) + 22, z);
  });
  cached = points.map((position, i) => {
    const previous = i === 0 ? terrain.spawn : points[i - 1];
    for (let j = 1; j < 10; j++) {
      const t = j / 10;
      const h = terrain.sampleHeight(
        THREE.MathUtils.lerp(previous.x, position.x, t),
        THREE.MathUtils.lerp(previous.z, position.z, t),
      );
      position.y = Math.max(position.y, h + 13);
    }
    return { position, normal: new THREE.Vector3().subVectors(position, previous).normalize() };
  });
  return cached;
}

export const course = { gate: 0, lap: 1, flash: 0 };

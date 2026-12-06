import * as THREE from "three";
import { input } from "./input";
import { persistSettings, useHud } from "./store";
import { getTerrain, WATER_LEVEL, WORLD_SIZE } from "./terrain";

export type ControlsProbe = {
  getYaw: () => number;
  getSpeed: () => number;
  setSteer?: (v: number) => void;
  setKeys?: (codes: string[]) => void;
};

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
  }
}

const YAW_RATE = 1.95;
const PITCH_LIMIT = 1.12;
const THRUST = 44;
const BOOST = 1.7;
const DRAG = 1.12;
const CLIMB = 26;
const SINK = 3.2;
const LOOK_X = 0.00215;
const LOOK_Y = 0.00185;
const CLEARANCE = 2.2;
const LIMIT = WORLD_SIZE / 2 - 10;

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

export const sim = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  roll: 0,
  speed: 0,
  agl: 0,
  trauma: 0,
  playing: false,
  paused: false,
  night: false,
  wireframe: false,
  colliding: false,
  grounded: false,
  boosting: false,
  ready: false,
};

export function resetSim(): void {
  const terrain = getTerrain();
  const hud = useHud.getState();
  sim.pos.copy(terrain.spawn);
  sim.vel.set(0, 0, 0);
  sim.yaw = terrain.spawnYaw;
  sim.pitch = -0.08;
  sim.roll = 0;
  sim.speed = 0;
  sim.agl = 16;
  sim.trauma = 0;
  sim.playing = false;
  sim.paused = false;
  sim.night = hud.night;
  sim.wireframe = hud.wireframe;
  sim.colliding = false;
  sim.grounded = false;
  sim.boosting = false;
  sim.ready = true;
}

export function headingDeg(): number {
  let deg = THREE.MathUtils.radToDeg(-sim.yaw);
  deg = ((deg % 360) + 360) % 360;
  return deg;
}

export function forwardTo(out: THREE.Vector3): THREE.Vector3 {
  const cp = Math.cos(sim.pitch);
  out.set(-Math.sin(sim.yaw) * cp, Math.sin(sim.pitch), -Math.cos(sim.yaw) * cp);
  return out;
}

export function stepSim(dt: number): void {
  if (!sim.ready) resetSim();
  input.tickEdges();

  if (input.justPressed.has("KeyF")) {
    sim.wireframe = !sim.wireframe;
    useHud.getState().setHud({ wireframe: sim.wireframe });
    persistSettings(sim.night, sim.wireframe);
  }
  if (input.justPressed.has("KeyN") || input.justPressed.has("KeyL")) {
    sim.night = !sim.night;
    useHud.getState().setHud({ night: sim.night });
    persistSettings(sim.night, sim.wireframe);
  }
  if (sim.playing && input.justPressed.has("Escape")) {
    sim.paused = !sim.paused;
    useHud.getState().setHud({ paused: sim.paused });
  }

  if (!sim.playing || sim.paused) {
    sim.boosting = false;
    sim.speed = sim.vel.length();
    return;
  }

  const a = input.actions();
  sim.boosting = a.boost && a.throttle > 0.2;
  sim.yaw += a.steer * YAW_RATE * dt;
  sim.yaw -= a.lookX * LOOK_X;
  sim.pitch -= a.lookY * LOOK_Y;
  sim.pitch = THREE.MathUtils.clamp(sim.pitch, -PITCH_LIMIT, PITCH_LIMIT);
  sim.roll = THREE.MathUtils.damp(sim.roll, a.steer * 0.48, 8, dt);

  forwardTo(_fwd);
  _right.set(Math.cos(sim.yaw), 0, -Math.sin(sim.yaw));

  const thrust = THRUST * (a.boost ? BOOST : 1);
  sim.vel.addScaledVector(_fwd, a.throttle * thrust * dt);
  sim.vel.y += a.climb * CLIMB * dt;
  sim.vel.y -= SINK * dt;

  const damp = Math.exp(-DRAG * dt);
  sim.vel.multiplyScalar(damp);
  sim.pos.addScaledVector(sim.vel, dt);

  if (sim.pos.x > LIMIT) {
    sim.pos.x = LIMIT;
    sim.vel.x = Math.min(0, sim.vel.x);
  } else if (sim.pos.x < -LIMIT) {
    sim.pos.x = -LIMIT;
    sim.vel.x = Math.max(0, sim.vel.x);
  }
  if (sim.pos.z > LIMIT) {
    sim.pos.z = LIMIT;
    sim.vel.z = Math.min(0, sim.vel.z);
  } else if (sim.pos.z < -LIMIT) {
    sim.pos.z = -LIMIT;
    sim.vel.z = Math.max(0, sim.vel.z);
  }

  const ground = getTerrain().sampleHeight(sim.pos.x, sim.pos.z);
  const floor = Math.max(ground, WATER_LEVEL - 0.4) + CLEARANCE;
  sim.agl = sim.pos.y - ground;
  sim.grounded = sim.pos.y <= floor + 0.35;
  sim.colliding = false;

  if (sim.pos.y < floor) {
    const impact = Math.max(0, floor - sim.pos.y) + Math.max(0, -sim.vel.y);
    sim.pos.y = floor;
    if (sim.vel.y < 0) {
      sim.colliding = impact > 1.2;
      sim.trauma = Math.min(1, sim.trauma + Math.min(0.85, impact / 22));
      sim.vel.y = impact > 14 ? -sim.vel.y * 0.18 : 0;
      sim.vel.x *= 0.62;
      sim.vel.z *= 0.62;
    }
  }

  if (sim.pos.y > 92) {
    sim.pos.y = 92;
    sim.vel.y = Math.min(0, sim.vel.y);
  }

  sim.speed = sim.vel.length();
  sim.trauma = Math.max(0, sim.trauma - 1.7 * dt);
}

export function startFlight(): void {
  if (!sim.ready) resetSim();
  sim.playing = true;
  sim.paused = false;
  useHud.getState().setHud({ playing: true, paused: false });
}

export function resumeFlight(): void {
  sim.paused = false;
  useHud.getState().setHud({ paused: false });
}

export function pauseFlight(): void {
  sim.paused = true;
  useHud.getState().setHud({ paused: true });
}

export function toggleNight(value?: boolean): void {
  sim.night = value ?? !sim.night;
  useHud.getState().setHud({ night: sim.night });
  persistSettings(sim.night, sim.wireframe);
}

export function toggleWireframe(value?: boolean): void {
  sim.wireframe = value ?? !sim.wireframe;
  useHud.getState().setHud({ wireframe: sim.wireframe });
  persistSettings(sim.night, sim.wireframe);
}

export function wireControlsTest(): void {
  window.__controlsTest = {
    getYaw: () => sim.yaw,
    getSpeed: () => sim.speed,
    setSteer: (v) => input.setSteer(v),
    setKeys: (codes) => {
      input.setKeys(codes);
      if (codes.length) startFlight();
    },
  };
}

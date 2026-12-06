import * as THREE from "three";
import { forwardTo, sim } from "./sim";

export const FOLLOW_DIST = 13.5;
export const FOLLOW_HEIGHT = 3.5;

const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _craftLook = new THREE.Vector3();

/**
 * Chase rig. The only heading is forwardTo() (yaw 0, pitch 0 → (0, 0, -1)).
 * The camera sits on the opposite side of that vector and looks along it.
 * The glider mesh is built nose-toward local +Z, and lookAt points +Z at the target,
 * so the nose and the camera view land on the same vector.
 */
export function placeChaseCamera(
  camera: THREE.Camera,
  dt: number,
  opts: { shake: boolean; roll: boolean; time: number },
): void {
  forwardTo(_fwd);
  _desired.copy(sim.pos).addScaledVector(_fwd, -FOLLOW_DIST);
  _desired.y += FOLLOW_HEIGHT + Math.max(0, -sim.pitch) * 2;
  const k = 1 - Math.exp(-5.4 * dt);
  camera.position.lerp(_desired, k);

  if (opts.shake && sim.trauma > 0.01) {
    const shake = sim.trauma * sim.trauma;
    const t = opts.time * 19;
    camera.position.x += Math.sin(t * 1.7) * shake * 0.38;
    camera.position.y += Math.cos(t * 1.3) * shake * 0.26;
  }

  _look.copy(sim.pos).addScaledVector(_fwd, 9);
  _look.y += 1.1;
  camera.lookAt(_look);
  // Camera +X is opposite the nose's +X, because lookAt aims the camera's -Z
  // along the glider's +Z. Negating roll keeps that pair anti-parallel, so the
  // wings stay level in frame and the horizon banks with them.
  if (opts.roll) camera.rotateZ(-sim.roll * 0.55);
}

/** Point the glider's local +Z (nose, prop, cone) along forwardTo. */
export function orientCraft(group: THREE.Object3D): void {
  forwardTo(_fwd);
  group.position.copy(sim.pos);
  _craftLook.copy(sim.pos).add(_fwd);
  group.lookAt(_craftLook);
  group.rotateZ(sim.roll);
}

export function easeFov(camera: THREE.Camera, dt: number, motion: number): void {
  if (!(camera instanceof THREE.PerspectiveCamera)) return;
  const kick = motion > 0 && sim.playing && !sim.paused;
  const target = kick ? 62 + (sim.boosting ? 7 : 0) + Math.min(6, sim.speed * 0.09) : 62;
  if (Math.abs(camera.fov - target) < 0.04) return;
  camera.fov += (target - camera.fov) * (1 - Math.exp(-4.2 * dt));
  camera.updateProjectionMatrix();
}

import * as THREE from "three";
import { DAY, NIGHT, SKY } from "./palette";
import { sim } from "./sim";

/**
 * One set of uniform objects, shared by every custom material.
 * ShaderMaterial clones Color/Vector values, so materials must be rebound
 * onto these objects or a write here never reaches the GPU.
 */
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uMotion: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0.92, 0.36, 0.24).normalize() },
  uCamPos: { value: new THREE.Vector3() },
  uSunColor: { value: new THREE.Color(DAY.sun) },
  uHemiSky: { value: new THREE.Color(DAY.hemiSky) },
  uHemiGround: { value: new THREE.Color(DAY.hemiGround) },
  uHemiIntensity: { value: DAY.hemiIntensity },
  uSunIntensity: { value: DAY.sunIntensity },
  uFogColor: { value: new THREE.Color(SKY.dayHorizon) },
  uFogNear: { value: 80 },
  uFogFar: { value: 460 },
  uZenith: { value: new THREE.Color(SKY.dayZenith) },
  uHorizon: { value: new THREE.Color(SKY.dayHorizon) },
  uDeep: { value: new THREE.Color(SKY.dayDeep) },
  uShallow: { value: new THREE.Color(SKY.dayShallow) },
  uFoam: { value: new THREE.Color(SKY.dayFoam) },
};

const DAY_C = {
  zenith: new THREE.Color(SKY.dayZenith),
  horizon: new THREE.Color(SKY.dayHorizon),
  sun: new THREE.Color(DAY.sun),
  hemiSky: new THREE.Color(DAY.hemiSky),
  hemiGround: new THREE.Color(DAY.hemiGround),
  deep: new THREE.Color(SKY.dayDeep),
  shallow: new THREE.Color(SKY.dayShallow),
  foam: new THREE.Color(SKY.dayFoam),
  cloud: new THREE.Color(SKY.dayCloud),
  bird: new THREE.Color(SKY.dayBird),
};

const NIGHT_C = {
  zenith: new THREE.Color(SKY.nightZenith),
  horizon: new THREE.Color(SKY.nightHorizon),
  sun: new THREE.Color(NIGHT.sun),
  hemiSky: new THREE.Color(NIGHT.hemiSky),
  hemiGround: new THREE.Color(NIGHT.hemiGround),
  deep: new THREE.Color(SKY.nightDeep),
  shallow: new THREE.Color(SKY.nightShallow),
  foam: new THREE.Color(SKY.nightFoam),
  cloud: new THREE.Color(SKY.nightCloud),
  bird: new THREE.Color(SKY.nightBird),
};

type WireMat = THREE.Material & { wireframe: boolean };

export const bindings: {
  hemi: THREE.HemisphereLight | null;
  sun: THREE.DirectionalLight | null;
  sky: THREE.Object3D | null;
  cloudMat: THREE.MeshLambertMaterial | null;
  birdMat: THREE.MeshBasicMaterial | null;
  wire: WireMat[];
} = {
  hemi: null,
  sun: null,
  sky: null,
  cloudMat: null,
  birdMat: null,
  wire: [],
};

export function registerWire(mat: WireMat): void {
  if (!bindings.wire.includes(mat)) bindings.wire.push(mat);
}

export function bindShared(mat: THREE.ShaderMaterial): THREE.ShaderMaterial {
  for (const key of Object.keys(U) as Array<keyof typeof U>) {
    if (mat.uniforms[key]) mat.uniforms[key] = U[key];
  }
  return mat;
}

function mixColor(out: THREE.Color, a: THREE.Color, b: THREE.Color, k: number): void {
  out.copy(a).lerp(b, k);
}

let booted = false;

const dprBudget = { dpr: 1.15, ema: 16.7, applied: -1, elapsed: 0 };
const ridgeStats = { dpr: 1.15, ema: 16.7, calls: 0 };
let adaptGrace = 1.25;

export function tuneDpr(gl: THREE.WebGLRenderer, dt: number, reduced: boolean): void {
  // Ignore tab suspension, but retain sustained slow frames in the budget.
  if (dt <= 0 || dt > 0.25) return;
  const dtMs = Math.min(dt * 1000, 100);
  if (adaptGrace > 0) {
    adaptGrace -= dt;
    dprBudget.ema = 16;
    publishRidge(gl);
    return;
  }
  dprBudget.ema = dprBudget.ema * 0.9 + dtMs * 0.1;
  const device = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const max = reduced ? 1 : Math.min(1.5, device);
  dprBudget.elapsed += dt;
  // Hysteresis and a half-second interval avoid reallocating render targets every frame.
  if (dprBudget.elapsed < 0.5) {
    publishRidge(gl);
    return;
  }
  dprBudget.elapsed = 0;
  if (dprBudget.ema > 22) dprBudget.dpr -= 0.1;
  else if (dprBudget.ema < 16.9) dprBudget.dpr += 0.05;
  dprBudget.dpr = THREE.MathUtils.clamp(dprBudget.dpr, 0.65, max);
  const next = Math.round(dprBudget.dpr * 20) / 20;
  if (Math.abs(next - dprBudget.applied) >= 0.04) {
    dprBudget.applied = next;
    gl.setPixelRatio(next);
  }
  publishRidge(gl);
}

function publishRidge(gl: THREE.WebGLRenderer): void {
  if (typeof window === "undefined") return;
  ridgeStats.dpr = dprBudget.applied < 0 ? dprBudget.dpr : dprBudget.applied;
  ridgeStats.ema = dprBudget.ema;
  ridgeStats.calls = gl.info.render.calls;
  window.__ridge = ridgeStats;
}

/** Advance the shared lighting state once per frame. No allocations. */
export function tickWorld(
  dt: number,
  camera: THREE.Camera,
  scene: THREE.Scene,
  motion: number,
): void {
  if (!booted) {
    U.uNight.value = sim.night ? 1 : 0;
    booted = true;
  }
  const target = sim.night ? 1 : 0;
  U.uNight.value = THREE.MathUtils.damp(U.uNight.value, target, 2.4, dt);
  const k = U.uNight.value;
  U.uTime.value += dt;
  U.uMotion.value = motion;
  U.uCamPos.value.copy(camera.position);

  mixColor(U.uZenith.value, DAY_C.zenith, NIGHT_C.zenith, k);
  mixColor(U.uHorizon.value, DAY_C.horizon, NIGHT_C.horizon, k);
  mixColor(U.uSunColor.value, DAY_C.sun, NIGHT_C.sun, k);
  mixColor(U.uHemiSky.value, DAY_C.hemiSky, NIGHT_C.hemiSky, k);
  mixColor(U.uHemiGround.value, DAY_C.hemiGround, NIGHT_C.hemiGround, k);
  mixColor(U.uDeep.value, DAY_C.deep, NIGHT_C.deep, k);
  mixColor(U.uShallow.value, DAY_C.shallow, NIGHT_C.shallow, k);
  mixColor(U.uFoam.value, DAY_C.foam, NIGHT_C.foam, k);
  U.uFogColor.value.copy(U.uHorizon.value);
  U.uHemiIntensity.value = THREE.MathUtils.lerp(DAY.hemiIntensity, NIGHT.hemiIntensity, k);
  U.uSunIntensity.value = THREE.MathUtils.lerp(1.55, NIGHT.sunIntensity, k);

  const fog = scene.fog;
  if (fog instanceof THREE.Fog) {
    const near = THREE.MathUtils.lerp(80, NIGHT.fogNear, k);
    const far = THREE.MathUtils.lerp(460, NIGHT.fogFar, k);
    fog.near = THREE.MathUtils.damp(fog.near, near, 2.4, dt);
    fog.far = THREE.MathUtils.damp(fog.far, far, 2.4, dt);
    fog.color.copy(U.uHorizon.value);
    U.uFogNear.value = fog.near;
    U.uFogFar.value = fog.far;
  }
  if (scene.background instanceof THREE.Color) scene.background.copy(U.uHorizon.value);

  const { hemi, sun, sky, cloudMat, birdMat } = bindings;
  if (hemi) {
    hemi.color.copy(U.uHemiSky.value);
    hemi.groundColor.copy(U.uHemiGround.value);
    hemi.intensity = U.uHemiIntensity.value;
  }
  if (sun) {
    sun.color.copy(U.uSunColor.value);
    sun.intensity = U.uSunIntensity.value;
  }
  if (sky) {
    sky.position.copy(camera.position);
    sky.quaternion.identity();
  }
  if (cloudMat) {
    mixColor(cloudMat.color, DAY_C.cloud, NIGHT_C.cloud, k);
    mixColor(cloudMat.emissive, DAY_C.cloud, NIGHT_C.cloud, k);
  }
  if (birdMat) mixColor(birdMat.color, DAY_C.bird, NIGHT_C.bird, k);

  const wire = sim.wireframe;
  for (let i = 0; i < bindings.wire.length; i++) {
    const mat = bindings.wire[i];
    if (mat.wireframe !== wire) mat.wireframe = wire;
  }
}

declare global {
  interface Window {
    __ridge?: { dpr: number; ema: number; calls: number };
  }
}

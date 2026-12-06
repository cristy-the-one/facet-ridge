import * as THREE from "three";
import { createNoise2D } from "simplex-noise";
import { rngFromString } from "./rng";
import { DRY_GRASS, HEIGHT_STOPS, ROCK } from "./palette";

export const WORLD_SIZE = 520;
export const SEGMENTS = 120;
export const WATER_LEVEL = 2.35;
export const SEED = "facet-ridge-01";

export type TerrainData = {
  geometry: THREE.BufferGeometry;
  heights: Float32Array;
  spawn: THREE.Vector3;
  spawnYaw: number;
  sampleHeight: (x: number, z: number) => number;
  sampleSlope: (x: number, z: number) => number;
};

function fbm(
  noise: (x: number, y: number) => number,
  x: number,
  z: number,
  octaves: number,
  baseFreq: number,
): number {
  let v = 0;
  let amp = 1;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return v / norm;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function heightAt(
  x: number,
  z: number,
  elevN: (x: number, y: number) => number,
  warpN: (x: number, y: number) => number,
  moistN: (x: number, y: number) => number,
): { h: number; moisture: number } {
  const half = WORLD_SIZE / 2;
  const wx = x + warpN(x * 0.007, z * 0.007) * 34;
  const wz = z + warpN(x * 0.007 + 40, z * 0.007 + 11) * 34;

  const nx = wx / half;
  const nz = wz / half;
  const r = Math.hypot(nx, nz);
  const island = 1 - smoothstep(0.58, 1.05, r);

  let e = fbm(elevN, wx, wz, 5, 0.0036);
  e = e * 0.5 + 0.5;
  e = Math.pow(e, 1.28);

  const ridgeNoise = fbm(elevN, wx + 180, wz - 90, 3, 0.0048);
  const axis = wx * 0.38 + wz * 0.62;
  const ridge = Math.exp(-(axis * axis) / (2 * 78 * 78));
  const peak = Math.exp(-(r * r) / (2 * 0.22 * 0.22));
  e += ridge * (0.42 + ridgeNoise * 0.12) + peak * 0.28;

  const hills = fbm(elevN, wx - 70, wz + 40, 3, 0.01);
  e += hills * 0.08;

  const h = e * island * 56 - 1.8;
  const moisture = fbm(moistN, x, z, 4, 0.006) * 0.5 + 0.5;
  return { h, moisture };
}

const STOP_COLORS = HEIGHT_STOPS.map((stop) => new THREE.Color(stop.color));
const DRY_COLOR = new THREE.Color(DRY_GRASS);
const ROCK_COLOR = new THREE.Color(ROCK);

function colorFor(h: number, slope: number, moisture: number, out: THREE.Color): void {
  const stops = HEIGHT_STOPS;
  if (h <= stops[0].y) {
    out.copy(STOP_COLORS[0]);
    return;
  }
  let lo = 0;
  let hi = stops.length - 1;
  for (let i = 0; i < stops.length - 1; i++) {
    if (h >= stops[i].y && h <= stops[i + 1].y) {
      lo = i;
      hi = i + 1;
      break;
    }
    if (h > stops[i].y) {
      lo = i;
      hi = i + 1;
    }
  }
  const span = stops[hi].y - stops[lo].y;
  const t = span === 0 ? 0 : THREE.MathUtils.clamp((h - stops[lo].y) / span, 0, 1);
  out.copy(STOP_COLORS[lo]).lerp(STOP_COLORS[hi], t);

  if (h > WATER_LEVEL + 1.2 && h < 20 && moisture < 0.38) {
    out.lerp(DRY_COLOR, (0.38 - moisture) * 1.4);
  }
  if (slope > 0.42 && h > WATER_LEVEL + 0.8) {
    const k = THREE.MathUtils.clamp((slope - 0.42) / 0.7, 0, 0.85);
    out.lerp(ROCK_COLOR, k);
  }
  out.multiplyScalar(0.92 + moisture * 0.1);
}

let cached: TerrainData | null = null;

export function getTerrain(): TerrainData {
  if (cached) return cached;
  cached = buildTerrain();
  return cached;
}

function buildTerrain(): TerrainData {
  const elevN = createNoise2D(rngFromString(`${SEED}:elev`));
  const warpN = createNoise2D(rngFromString(`${SEED}:warp`));
  const moistN = createNoise2D(rngFromString(`${SEED}:moist`));

  const cols = SEGMENTS + 1;
  const heights = new Float32Array(cols * cols);
  const moist = new Float32Array(cols * cols);

  const plane = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEGMENTS, SEGMENTS);
  const pos = plane.attributes.position;

  for (let iy = 0; iy <= SEGMENTS; iy++) {
    for (let ix = 0; ix <= SEGMENTS; ix++) {
      const i = iy * cols + ix;
      const x = (ix / SEGMENTS - 0.5) * WORLD_SIZE;
      const z = (iy / SEGMENTS - 0.5) * WORLD_SIZE;
      const { h, moisture } = heightAt(x, z, elevN, warpN, moistN);
      heights[i] = h;
      moist[i] = moisture;
      pos.setXYZ(i, x, h, z);
    }
  }

  const sampleHeight = (x: number, z: number): number => {
    const u = (x / WORLD_SIZE + 0.5) * SEGMENTS;
    const v = (z / WORLD_SIZE + 0.5) * SEGMENTS;
    if (u < 0 || v < 0 || u > SEGMENTS || v > SEGMENTS) return WATER_LEVEL - 4;
    const u0 = Math.floor(u);
    const v0 = Math.floor(v);
    const u1 = Math.min(SEGMENTS, u0 + 1);
    const v1 = Math.min(SEGMENTS, v0 + 1);
    const fu = u - u0;
    const fv = v - v0;
    const h00 = heights[v0 * cols + u0];
    const h10 = heights[v0 * cols + u1];
    const h01 = heights[v1 * cols + u0];
    const h11 = heights[v1 * cols + u1];
    return h00 * (1 - fu) * (1 - fv) + h10 * fu * (1 - fv) + h01 * (1 - fu) * fv + h11 * fu * fv;
  };

  const cell = WORLD_SIZE / SEGMENTS;
  const sampleSlope = (x: number, z: number): number => {
    const dx = sampleHeight(x + cell, z) - sampleHeight(x - cell, z);
    const dz = sampleHeight(x, z + cell) - sampleHeight(x, z - cell);
    return Math.hypot(dx, dz) / (2 * cell);
  };

  const geo = plane.toNonIndexed();
  const gp = geo.attributes.position;
  const colors = new Float32Array(gp.count * 3);
  const c0 = new THREE.Color();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();

  for (let i = 0; i < gp.count; i += 3) {
    a.fromBufferAttribute(gp, i);
    b.fromBufferAttribute(gp, i + 1);
    c.fromBufferAttribute(gp, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac).normalize();
    const slope = 1 - Math.abs(n.y);
    const h = (a.y + b.y + c.y) / 3;
    const mx = (a.x + b.x + c.x) / 3;
    const mz = (a.z + b.z + c.z) / 3;
    const u = THREE.MathUtils.clamp((mx / WORLD_SIZE + 0.5) * SEGMENTS, 0, SEGMENTS);
    const v = THREE.MathUtils.clamp((mz / WORLD_SIZE + 0.5) * SEGMENTS, 0, SEGMENTS);
    const moisture = moist[Math.round(v) * cols + Math.round(u)] ?? 0.5;
    colorFor(h, slope, moisture, c0);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = c0.r;
      colors[(i + k) * 3 + 1] = c0.g;
      colors[(i + k) * 3 + 2] = c0.b;
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  let spawn = new THREE.Vector3(62, 20, 118);
  let best = -Infinity;
  const rng = rngFromString(`${SEED}:spawn`);
  for (let n = 0; n < 80; n++) {
    const ang = rng() * Math.PI * 2;
    const rad = 70 + rng() * 90;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const h = sampleHeight(x, z);
    const sl = sampleSlope(x, z);
    if (h < 8 || h > 26 || sl > 0.55) continue;
    const score = (18 - Math.abs(h - 16)) * (1.2 - sl) + rng() * 0.4;
    if (score > best) {
      best = score;
      spawn = new THREE.Vector3(x, h + 16, z);
    }
  }
  spawn.y = sampleHeight(spawn.x, spawn.z) + 16;
  const spawnYaw = Math.atan2(spawn.x, spawn.z);

  return { geometry: geo, heights, spawn, spawnYaw, sampleHeight, sampleSlope };
}

export type DecorPoint = { x: number; y: number; z: number; s: number; r: number };

export function scatterDecor(): { trees: DecorPoint[]; rocks: DecorPoint[] } {
  const terrain = getTerrain();
  const rng = rngFromString(`${SEED}:decor`);
  const trees: DecorPoint[] = [];
  const rocks: DecorPoint[] = [];
  const half = WORLD_SIZE / 2 - 18;

  for (let i = 0; i < 2200 && trees.length < 340; i++) {
    const x = (rng() * 2 - 1) * half;
    const z = (rng() * 2 - 1) * half;
    const y = terrain.sampleHeight(x, z);
    const sl = terrain.sampleSlope(x, z);
    if (y < WATER_LEVEL + 1.8 || y > 23 || sl > 0.38) continue;
    if (rng() > 0.42) continue;
    trees.push({
      x,
      y,
      z,
      s: 0.75 + rng() * 1.1,
      r: rng() * Math.PI * 2,
    });
  }

  for (let i = 0; i < 1400 && rocks.length < 110; i++) {
    const x = (rng() * 2 - 1) * half;
    const z = (rng() * 2 - 1) * half;
    const y = terrain.sampleHeight(x, z);
    const sl = terrain.sampleSlope(x, z);
    if (y < WATER_LEVEL + 0.6 || y > 46) continue;
    if (sl < 0.22 && y < 28) continue;
    rocks.push({
      x,
      y: y + 0.2,
      z,
      s: 0.5 + rng() * 1.6,
      r: rng() * Math.PI * 2,
    });
  }

  return { trees, rocks };
}

export function scatterGrass(): DecorPoint[] {
  const terrain = getTerrain();
  const rng = rngFromString(`${SEED}:grass`);
  const grass: DecorPoint[] = [];
  const half = WORLD_SIZE / 2 - 16;
  for (let i = 0; i < 1800 && grass.length < 560; i++) {
    const x = (rng() * 2 - 1) * half;
    const z = (rng() * 2 - 1) * half;
    const y = terrain.sampleHeight(x, z);
    const sl = terrain.sampleSlope(x, z);
    if (y < WATER_LEVEL + 1.6 || y > 30 || sl > 0.46) continue;
    grass.push({
      x,
      y,
      z,
      s: 0.7 + rng() * 1.15,
      r: rng() * Math.PI * 2,
    });
  }
  return grass;
}

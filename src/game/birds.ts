import * as THREE from "three";
import { rngFromString } from "./rng";

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
const _tan = new THREE.Vector3();
const _m = new THREE.Matrix4();

/**
 * Flat glider-bird. Nose is local +Z. Wing triangles are wound so their
 * geometric normal points +Y (CCW from above). A keel keeps the silhouette
 * when the wings are edge-on; the material is double-sided.
 */
export function buildBirdGeometry(): THREE.BufferGeometry {
  const M = [0, 0.08, 0.05];
  const N = [0, 0, 0.9];
  const T = [0, 0, -0.55];
  const L = [-1.05, 0, 0.05];
  const R = [1.05, 0, 0.05];
  const B = [0, -0.16, 0.12];
  const tris = [
    [...M, ...L, ...N],
    [...M, ...N, ...R],
    [...M, ...T, ...L],
    [...M, ...R, ...T],
    [...M, ...N, ...B],
    [...M, ...B, ...T],
  ];
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => pos.set(t, i * 9));
  for (let i = 0; i < 4; i++) {
    const o = i * 9;
    const ax = pos[o + 3] - pos[o];
    const az = pos[o + 5] - pos[o + 2];
    const bx = pos[o + 6] - pos[o];
    const bz = pos[o + 8] - pos[o + 2];
    const ny = az * bx - ax * bz;
    if (ny <= 0) throw new Error(`bird wing ${i} faces down`);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

type Flock = {
  homes: Float32Array;
  phases: Float32Array;
  scales: Float32Array;
};

export function createFlockMesh(material: THREE.Material): THREE.InstancedMesh {
  const rng = rngFromString("facet-ridge-01:flock");
  const centers = [
    [46, 52, 24],
    [-78, 60, -16],
    [8, 48, -86],
  ];
  const count = centers.length * 6;
  const homes = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const scales = new Float32Array(count);
  let n = 0;
  for (const c of centers) {
    for (let i = 0; i < 6; i++) {
      homes[n * 3] = c[0] + (rng() - 0.5) * 16;
      homes[n * 3 + 1] = c[1] + (rng() - 0.5) * 6;
      homes[n * 3 + 2] = c[2] + (rng() - 0.5) * 16;
      phases[n] = rng() * Math.PI * 2;
      scales[n] = 1.7 + rng() * 1.3;
      n += 1;
    }
  }
  const mesh = new THREE.InstancedMesh(buildBirdGeometry(), material, count);
  mesh.frustumCulled = false;
  mesh.userData.flock = { homes, phases, scales } satisfies Flock;
  stepFlock(mesh, 0, 0);
  return mesh;
}

export function stepFlock(mesh: THREE.InstancedMesh, time: number, motion: number): void {
  const flock = mesh.userData.flock as Flock;
  const { homes, phases, scales } = flock;
  const fly = motion > 0 ? time : 0;
  for (let i = 0; i < mesh.count; i++) {
    const t = fly * 0.32 + phases[i];
    const ox = homes[i * 3];
    const oy = homes[i * 3 + 1];
    const oz = homes[i * 3 + 2];
    _p.set(ox + Math.sin(t) * 34, oy + Math.sin(t * 2) * 1.5, oz + Math.cos(t * 0.8) * 26);
    _tan.set(Math.cos(t) * 34, Math.cos(t * 2) * 3, -Math.sin(t * 0.8) * 20.8).normalize();
    _q.setFromUnitVectors(Z_AXIS, _tan);
    const s = scales[i];
    _s.set(s, s, s);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

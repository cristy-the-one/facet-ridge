import * as THREE from "three";

const CAP = 40;

const trailVert = /* glsl */ `
attribute float aFade;
varying float vFade;
void main() {
  vFade = aFade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const trailFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying float vFade;
void main() {
  gl_FragColor = vec4(uColor, vFade * uAlpha);
}
`;

type TrailState = {
  pts: Float32Array;
  head: number;
  count: number;
  lastX: number;
  lastY: number;
  lastZ: number;
  hot: boolean;
};

export function createTrail(): THREE.Mesh {
  const positions = new Float32Array(CAP * 2 * 3);
  const fades = new Float32Array(CAP * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
  );
  geo.setAttribute(
    "aFade",
    new THREE.BufferAttribute(fades, 1).setUsage(THREE.DynamicDrawUsage),
  );
  const index = new Uint16Array((CAP - 1) * 6);
  for (let i = 0; i < CAP - 1; i++) {
    const b = i * 2;
    const o = i * 6;
    index[o] = b;
    index[o + 1] = b + 1;
    index[o + 2] = b + 2;
    index[o + 3] = b + 1;
    index[o + 4] = b + 2;
    index[o + 5] = b + 3;
  }
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color("#d5e2e6") },
      uAlpha: { value: 0.42 },
    },
    vertexShader: trailVert,
    fragmentShader: trailFrag,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  const state: TrailState = {
    pts: new Float32Array(CAP * 3),
    head: 0,
    count: 0,
    lastX: Number.NaN,
    lastY: Number.NaN,
    lastZ: Number.NaN,
    hot: false,
  };
  mesh.userData.trail = state;
  return mesh;
}

function trailState(mesh: THREE.Mesh): TrailState {
  return mesh.userData.trail as TrailState;
}

export function pushTrail(
  mesh: THREE.Mesh,
  x: number,
  y: number,
  z: number,
  speed: number,
  boosting: boolean,
  active: boolean,
): void {
  const ud = trailState(mesh);
  if (!active) {
    ud.count = 0;
    ud.lastX = Number.NaN;
    mesh.visible = false;
    return;
  }
  const dx = x - ud.lastX;
  const dy = y - ud.lastY;
  const dz = z - ud.lastZ;
  if (!Number.isFinite(ud.lastX) || dx * dx + dy * dy + dz * dz > 0.4 * 0.4) {
    const o = ud.head * 3;
    ud.pts[o] = x;
    ud.pts[o + 1] = y - 0.22;
    ud.pts[o + 2] = z;
    ud.head = (ud.head + 1) % CAP;
    if (ud.count < CAP) ud.count += 1;
    ud.lastX = x;
    ud.lastY = y;
    ud.lastZ = z;
  }
  const count = ud.count;
  if (count < 2) {
    mesh.visible = false;
    return;
  }

  const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const fade = mesh.geometry.getAttribute("aFade") as THREE.BufferAttribute;
  const pa = pos.array as Float32Array;
  const fa = fade.array as Float32Array;
  const widthBase = (0.12 + Math.min(0.7, speed * 0.018)) * (boosting ? 1.55 : 1);
  let px = 0;
  let pz = 0;
  for (let i = 0; i < count; i++) {
    const idx = (ud.head - count + i + CAP * 2) % CAP;
    const cx = ud.pts[idx * 3];
    const cy = ud.pts[idx * 3 + 1];
    const cz = ud.pts[idx * 3 + 2];
    let tx: number;
    let tz: number;
    if (i < count - 1) {
      const nidx = (idx + 1) % CAP;
      tx = ud.pts[nidx * 3] - cx;
      tz = ud.pts[nidx * 3 + 2] - cz;
    } else {
      tx = cx - px;
      tz = cz - pz;
    }
    // side = normalize(cross(tangent, up)) = (-tz, 0, tx), horizontal.
    let sx = -tz;
    let sz = tx;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl;
    sz /= sl;
    const along = count === 1 ? 1 : i / (count - 1);
    const w = widthBase * (0.25 + along * 0.75);
    const v = i * 2;
    pa[v * 3] = cx + sx * w;
    pa[v * 3 + 1] = cy;
    pa[v * 3 + 2] = cz + sz * w;
    pa[(v + 1) * 3] = cx - sx * w;
    pa[(v + 1) * 3 + 1] = cy;
    pa[(v + 1) * 3 + 2] = cz - sz * w;
    fa[v] = along * along;
    fa[v + 1] = along * along;
    px = cx;
    pz = cz;
  }
  pos.needsUpdate = true;
  fade.needsUpdate = true;
  mesh.geometry.setDrawRange(0, Math.max(0, count - 1) * 6);
  mesh.visible = true;
  if (ud.hot !== boosting) {
    ud.hot = boosting;
    const mat = mesh.material as THREE.ShaderMaterial;
    const color = mat.uniforms.uColor.value as THREE.Color;
    if (boosting) color.setRGB(1, 0.78, 0.55);
    else color.setRGB(0.82, 0.9, 0.92);
    mat.uniforms.uAlpha.value = boosting ? 0.7 : 0.4;
  }
}

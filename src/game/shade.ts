import * as THREE from "three";
import { bindShared, U } from "./world";

const terrainVert = /* glsl */ `
attribute vec3 color;
uniform vec3 uCamPos;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vDist;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vColor = color;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vDist = distance(uCamPos, world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const terrainFrag = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uHemiSky;
uniform vec3 uHemiGround;
uniform float uHemiIntensity;
uniform float uSunIntensity;
uniform float uNight;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vColor;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vDist;

void main() {
  vec3 n = normalize(vNormalW);
  vec3 sun = normalize(uSunDir);
  float ny = n.y * 0.5 + 0.5;
  vec3 hemi = mix(uHemiGround, uHemiSky, ny);
  float lit = clamp(dot(n, sun), 0.0, 1.0);
  vec3 col = vColor * (hemi * uHemiIntensity + uSunColor * lit * uSunIntensity);
  vec3 viewDir = normalize(uCamPos - vWorld);
  vec3 halfV = normalize(sun + viewDir);
  float spec = pow(max(dot(n, halfV), 0.0), 28.0);
  col += spec * uSunColor * mix(0.7, 0.14, uNight);
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
  col += rim * uSunColor * 0.12 * (1.0 - uNight);
  float fog = clamp((uFogFar - vDist) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_FragColor = vec4(mix(uFogColor, col, fog), 1.0);
}
`;

// PlaneGeometry faces +Z. The sea mesh is rotated -90° on X, so local +Z is world up.
const seaVert = /* glsl */ `
uniform float uTime;
uniform float uMotion;
uniform vec3 uCamPos;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vDist;

void main() {
  vec3 p = position;
  float t = uTime;
  float a = p.x * 0.052 + p.y * 0.018;
  float b = p.x * -0.031 + p.y * 0.067;
  float amp = 0.72 * uMotion;
  float h = sin(a + t * 0.75) + sin(b - t * 0.48);
  p.z += h * amp;
  float dhdx = (cos(a + t * 0.75) * 0.052 + cos(b - t * 0.48) * -0.031) * amp;
  float dhdy = (cos(a + t * 0.75) * 0.018 + cos(b - t * 0.48) * 0.067) * amp;
  vec3 nLocal = normalize(vec3(-dhdx, -dhdy, 1.0));
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * nLocal);
  vDist = distance(uCamPos, world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const seaFrag = /* glsl */ `
uniform float uTime;
uniform float uMotion;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform vec3 uCamPos;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vNormalW;
varying vec3 vWorld;
varying float vDist;

void main() {
  vec3 n = normalize(vNormalW);
  float t = uTime * uMotion;
  n.x += sin(vWorld.x * .7 + vWorld.z * .4 + t * 1.4) * .035;
  n.z += cos(vWorld.z * .6 - vWorld.x * .3 + t) * .035;
  n = normalize(n);
  vec3 sun = normalize(uSunDir);
  vec3 viewDir = normalize(uCamPos - vWorld);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);
  float lit = clamp(dot(n, sun), 0.0, 1.0);
  vec3 col = mix(uDeep, uShallow, fres);
  col *= 0.62 + 0.5 * lit;
  vec3 halfV = normalize(sun + viewDir);
  float spec = pow(max(dot(n, halfV), 0.0), 42.0);
  col += spec * uSunColor * mix(1.05, 0.22, uNight);
  float glitter = pow(max(dot(reflect(-sun, n), viewDir), 0.0), 160.0);
  col += glitter * uSunColor * 0.7;
  float crest = smoothstep(0.16, 0.46, 1.0 - n.y);
  col = mix(col, uFoam, crest * 0.55);
  float fog = clamp((uFogFar - vDist) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_FragColor = vec4(mix(uFogColor, col, fog), 1.0);
}
`;

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const skyFrag = /* glsl */ `
uniform float uTime;
uniform float uMotion;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uNight;
varying vec3 vDir;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.58, max(h, 0.0)));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += pow(sunDot, 5.0) * uSunColor * mix(1.05, 0.2, uNight);
  col += smoothstep(0.99915, 0.99972, sunDot) * mix(vec3(1.0, 0.97, 0.9), vec3(0.78, 0.86, 1.0), uNight);
  vec3 grid = dir * 110.0;
  vec3 cell = floor(grid);
  float n = hash(cell);
  float star = step(0.993, n) * smoothstep(0.46, 0.04, length(fract(grid) - 0.5));
  star *= uNight * smoothstep(0.05, 0.22, h);
  col += star * vec3(0.86, 0.91, 1.0) * (0.8 + 0.45 * hash(cell + 3.1));
  // Analytic aurora curtains: no textures, ray marching, or fullscreen passes.
  float azimuth = atan(dir.z, dir.x);
  float drift = uTime * .045 * uMotion;
  float ribbon = .27 + sin(azimuth * 3.0 + drift) * .07 + sin(azimuth * 7.0 - drift) * .025;
  float curtain = exp(-abs(h - ribbon) * 24.0);
  float folds = .5 + .5 * sin(azimuth * 35.0 + sin(azimuth * 9.0 + drift) * 3.0);
  vec3 aurora = mix(vec3(.08,.75,.48), vec3(.32,.23,.7), smoothstep(.2,.48,h));
  col += aurora * curtain * (.25 + folds * .45) * uNight * smoothstep(.03,.16,h);
  float haze = exp(-abs(h - .035) * 16.0) * (1.0 - uNight);
  col += vec3(.18,.085,.025) * haze;
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createTerrainMaterial(): THREE.ShaderMaterial {
  return bindShared(
    new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(U),
      vertexShader: terrainVert,
      fragmentShader: terrainFrag,
    }),
  );
}

export function createSeaMaterial(): THREE.ShaderMaterial {
  const mat = bindShared(
    new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(U),
      vertexShader: seaVert,
      fragmentShader: seaFrag,
    }),
  );
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -2;
  return mat;
}

export function createSkyMaterial(): THREE.ShaderMaterial {
  const mat = bindShared(
    new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(U),
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  return mat;
}

/** Vertex wind for Lambert meshes. Amount is meters of lean per unit of local height. */
export function withSway(
  mat: THREE.MeshLambertMaterial,
  amount: number,
): THREE.MeshLambertMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.uTime;
    shader.uniforms.uMotion = U.uMotion;
    shader.uniforms.uSway = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uMotion;\nuniform float uSway;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float gust = sin(uTime * 1.35 + transformed.x * 0.17 + transformed.z * 0.11) * uMotion;
        transformed.x += gust * position.y * uSway;
        transformed.z += cos(uTime * 1.05 + transformed.x * 0.13) * position.y * uSway * uMotion * 0.65;`,
      );
  };
  mat.customProgramCacheKey = () => `sway-${amount}`;
  return mat;
}

export function withFlap(mat: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.uTime;
    shader.uniforms.uMotion = U.uMotion;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTime;\nuniform float uMotion;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float flap = sin(uTime * 9.0 + float(gl_InstanceID) * 1.7) * uMotion;
        transformed.y += abs(position.x) * flap * 0.75;`,
      );
  };
  mat.customProgramCacheKey = () => "bird-flap";
  return mat;
}

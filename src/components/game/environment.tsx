import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DAY, NIGHT } from "@/game/palette";
import { rngFromString } from "@/game/rng";
import { sim } from "@/game/sim";
import { WATER_LEVEL, WORLD_SIZE } from "@/game/terrain";

export function Environment() {
  const { scene } = useThree();
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const water = useRef<THREE.MeshStandardMaterial>(null);
  const sunMesh = useRef<THREE.Mesh>(null);
  const stars = useRef<THREE.Points>(null);
  const pal = useMemo(
    () => ({
      bg: new THREE.Color(DAY.background),
      fog: new THREE.Color(DAY.fog),
      sky: new THREE.Color(DAY.hemiSky),
      ground: new THREE.Color(DAY.hemiGround),
      sun: new THREE.Color(DAY.sun),
      water: new THREE.Color(DAY.water),
    }),
    [],
  );
  const target = useMemo(
    () => ({
      bg: new THREE.Color(),
      fog: new THREE.Color(),
      sky: new THREE.Color(),
      ground: new THREE.Color(),
      sun: new THREE.Color(),
      water: new THREE.Color(),
    }),
    [],
  );

  const starGeo = useMemo(() => {
    const rng = rngFromString("facet-ridge-01:stars");
    const n = 700;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = rng() * 0.55 + 0.2;
      const theta = rng() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      arr[i * 3] = Math.cos(theta) * r * 380;
      arr[i * 3 + 1] = y * 220 + 20;
      arr[i * 3 + 2] = Math.sin(theta) * r * 380;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);

  const starMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: "#e8eef4",
        size: 1.15,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  useFrame((_, delta) => {
    const src = sim.night ? NIGHT : DAY;
    target.bg.set(src.background);
    target.fog.set(src.fog);
    target.sky.set(src.hemiSky);
    target.ground.set(src.hemiGround);
    target.sun.set(src.sun);
    target.water.set(src.water);
    const k = 1 - Math.exp(-2.1 * delta);
    pal.bg.lerp(target.bg, k);
    pal.fog.lerp(target.fog, k);
    pal.sky.lerp(target.sky, k);
    pal.ground.lerp(target.ground, k);
    pal.sun.lerp(target.sun, k);
    pal.water.lerp(target.water, k);

    scene.background = pal.bg;
    const fog = scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.color.copy(pal.fog);
      fog.near = THREE.MathUtils.damp(fog.near, src.fogNear, 2.1, delta);
      fog.far = THREE.MathUtils.damp(fog.far, src.fogFar, 2.1, delta);
    }
    if (hemi.current) {
      hemi.current.color.copy(pal.sky);
      hemi.current.groundColor.copy(pal.ground);
      hemi.current.intensity = THREE.MathUtils.damp(
        hemi.current.intensity,
        src.hemiIntensity,
        2.1,
        delta,
      );
    }
    if (sun.current) {
      sun.current.color.copy(pal.sun);
      sun.current.intensity = THREE.MathUtils.damp(
        sun.current.intensity,
        src.sunIntensity,
        2.1,
        delta,
      );
    }
    if (water.current) {
      water.current.color.copy(pal.water);
      water.current.opacity = THREE.MathUtils.damp(
        water.current.opacity,
        src.waterOpacity,
        2.1,
        delta,
      );
    }
    if (starMat) {
      starMat.opacity = THREE.MathUtils.damp(starMat.opacity, sim.night ? 0.9 : 0, 2.4, delta);
      starMat.visible = starMat.opacity > 0.02;
    }
    if (sunMesh.current) {
      const mat = sunMesh.current.material as THREE.MeshBasicMaterial;
      mat.color.copy(pal.sun);
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={[DAY.hemiSky, DAY.hemiGround, DAY.hemiIntensity]} />
      <directionalLight ref={sun} position={[48, 72, 28]} intensity={DAY.sunIntensity} color={DAY.sun} />
      <mesh ref={sunMesh} position={[140, 110, 80]}>
        <sphereGeometry args={[7.5, 12, 12]} />
        <meshBasicMaterial color={DAY.sun} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_LEVEL, 0]}>
        <planeGeometry args={[WORLD_SIZE * 1.7, WORLD_SIZE * 1.7, 1, 1]} />
        <meshStandardMaterial
          ref={water}
          color={DAY.water}
          roughness={0.28}
          metalness={0.08}
          transparent
          opacity={DAY.waterOpacity}
          flatShading
        />
      </mesh>
      <points ref={stars} geometry={starGeo} material={starMat} />
      <Clouds />
    </>
  );
}

function Clouds() {
  const group = useRef<THREE.Group>(null);
  const meshes = useMemo(() => {
    const rng = rngFromString("facet-ridge-01:clouds");
    const items: Array<{ pos: THREE.Vector3; s: number }> = [];
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      const r = 40 + rng() * 160;
      items.push({
        pos: new THREE.Vector3(Math.cos(a) * r, 38 + rng() * 18, Math.sin(a) * r),
        s: 6 + rng() * 10,
      });
    }
    return items;
  }, []);
  const mat = useMemo(
    () => new THREE.MeshLambertMaterial({ color: "#eef4f8", flatShading: true }),
    [],
  );

  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.012;
    mat.color.set(sim.night ? "#9aa6b4" : "#eef4f8");
  });

  return (
    <group ref={group}>
      {meshes.map((c, i) => (
        <group key={i} position={c.pos}>
          <mesh material={mat} position={[0, 0, 0]}>
            <icosahedronGeometry args={[c.s, 0]} />
          </mesh>
          <mesh material={mat} position={[c.s * 0.55, -c.s * 0.1, c.s * 0.1]}>
            <icosahedronGeometry args={[c.s * 0.62, 0]} />
          </mesh>
          <mesh material={mat} position={[-c.s * 0.5, -c.s * 0.12, -c.s * 0.15]}>
            <icosahedronGeometry args={[c.s * 0.55, 0]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

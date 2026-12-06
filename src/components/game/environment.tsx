import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createFlockMesh, stepFlock } from "@/game/birds";
import { DAY, SKY } from "@/game/palette";
import { rngFromString } from "@/game/rng";
import { createSeaMaterial, createSkyMaterial, withFlap } from "@/game/shade";
import { WATER_LEVEL, WORLD_SIZE } from "@/game/terrain";
import { bindings, U } from "@/game/world";

const SUN = U.uSunDir.value;

export function Environment() {
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const sky = useRef<THREE.Mesh>(null);
  const cloudGroup = useRef<THREE.Group>(null);

  const skyGeo = useMemo(() => new THREE.SphereGeometry(480, 32, 20), []);
  const skyMat = useMemo(() => createSkyMaterial(), []);
  const seaMat = useMemo(() => createSeaMaterial(), []);
  const cloudMat = useMemo(
    () =>
      new THREE.MeshLambertMaterial({
        color: SKY.dayCloud,
        emissive: SKY.dayCloud,
        emissiveIntensity: 0.62,
        flatShading: true,
      }),
    [],
  );
  const birdMat = useMemo(
    () =>
      withFlap(
        new THREE.MeshBasicMaterial({
          color: SKY.dayBird,
          side: THREE.DoubleSide,
        }),
      ),
    [],
  );
  const clouds = useMemo(() => buildClouds(cloudMat), [cloudMat]);
  const birds = useMemo(() => createFlockMesh(birdMat), [birdMat]);

  useEffect(() => {
    return () => {
      skyGeo.dispose();
      skyMat.dispose();
      seaMat.dispose();
      cloudMat.dispose();
      birdMat.dispose();
      clouds.geometry.dispose();
      clouds.dispose();
      birds.geometry.dispose();
      birds.dispose();
    };
  }, [skyGeo, skyMat, seaMat, cloudMat, birdMat, clouds, birds]);

  useFrame((_, delta) => {
    if (!bindings.hemi && hemi.current) bindings.hemi = hemi.current;
    if (!bindings.sun && sun.current) bindings.sun = sun.current;
    if (!bindings.sky && sky.current) bindings.sky = sky.current;
    bindings.cloudMat = cloudMat;
    bindings.birdMat = birdMat;
    const motion = U.uMotion.value;
    if (motion > 0 && cloudGroup.current) cloudGroup.current.rotation.y += delta * 0.012;
    if (motion > 0) stepFlock(birds, U.uTime.value, motion);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={[DAY.hemiSky, DAY.hemiGround, DAY.hemiIntensity]} />
      <directionalLight
        ref={sun}
        position={[SUN.x * 220, SUN.y * 220, SUN.z * 220]}
        intensity={1.55}
        color={DAY.sun}
      />
      <mesh ref={sky} geometry={skyGeo} material={skyMat} frustumCulled={false} renderOrder={-1} />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, WATER_LEVEL, 0]}
        material={seaMat}
        frustumCulled={false}
      >
        <planeGeometry args={[WORLD_SIZE * 1.7, WORLD_SIZE * 1.7, 48, 48]} />
      </mesh>
      <group ref={cloudGroup}>
        <primitive object={clouds} />
      </group>
      <primitive object={birds} />
    </>
  );
}

function cloudGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.IcosahedronGeometry(0.62, 0),
    new THREE.IcosahedronGeometry(0.55, 0),
  ];
  parts[1].translate(0.55, -0.1, 0.1);
  parts[2].translate(-0.5, -0.12, -0.15);
  const opened = parts.map((geo) => {
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    geo.dispose();
    return flat;
  });
  let count = 0;
  for (const geo of opened) count += geo.getAttribute("position").count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let offset = 0;
  for (const geo of opened) {
    const p = geo.getAttribute("position").array as Float32Array;
    const n = geo.getAttribute("normal").array as Float32Array;
    pos.set(p, offset);
    nor.set(n, offset);
    offset += p.length;
    geo.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return merged;
}

function buildClouds(material: THREE.Material): THREE.InstancedMesh {
  const rng = rngFromString("facet-ridge-01:clouds");
  const count = 16;
  const mesh = new THREE.InstancedMesh(cloudGeometry(), material, count);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = 36 + rng() * 175;
    p.set(Math.cos(a) * r, 112 + rng() * 32, Math.sin(a) * r);
    const size = 8 + rng() * 10;
    s.set(size * 1.8, size * 0.36, size * 0.75);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

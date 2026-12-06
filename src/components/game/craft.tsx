import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { orientCraft } from "@/game/chase";
import { sim } from "@/game/sim";
import { createTrail, pushTrail } from "@/game/trail";
import { U } from "@/game/world";

function useGliderMaterials() {
  return useMemo(() => {
    const hull = new THREE.MeshLambertMaterial({
      color: "#e6e2d6",
      emissive: "#b3d4ec",
      emissiveIntensity: 0,
      flatShading: true,
    });
    const accent = new THREE.MeshLambertMaterial({
      color: "#3f5c56",
      emissive: "#6aa8b2",
      emissiveIntensity: 0,
      flatShading: true,
    });
    const canopy = new THREE.MeshLambertMaterial({
      color: "#1a2428",
      emissive: "#4a7eaa",
      emissiveIntensity: 0,
      flatShading: true,
    });
    const stripe = new THREE.MeshLambertMaterial({
      color: "#c5d0d4",
      emissive: "#cde9f5",
      emissiveIntensity: 0,
      flatShading: true,
    });
    return { hull, accent, canopy, stripe };
  }, []);
}

export function Craft() {
  const group = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Mesh>(null);
  const mats = useGliderMaterials();
  const trail = useMemo(() => createTrail(), []);
  const navLights = useMemo(() => {
    // Self-lit navigation markers in one draw call; no extra scene lights.
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.11, 8, 6),
      new THREE.MeshBasicMaterial(),
      3,
    );
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const lights = [
      { x: 2.27, y: 0.045, z: 0, color: "#ff796f" },
      { x: -2.27, y: 0.045, z: 0, color: "#76ffca" },
      { x: 0, y: 0.59, z: -0.92, color: "#e3f4ff" },
    ];
    lights.forEach((light, i) => {
      mesh.setMatrixAt(i, matrix.makeTranslation(light.x, light.y, light.z));
      mesh.setColorAt(i, color.set(light.color));
    });
    return mesh;
  }, []);

  useEffect(() => {
    return () => {
      trail.geometry.dispose();
      (trail.material as THREE.Material).dispose();
      mats.hull.dispose();
      mats.accent.dispose();
      mats.canopy.dispose();
      mats.stripe.dispose();
      navLights.geometry.dispose();
      (navLights.material as THREE.Material).dispose();
      navLights.dispose();
    };
  }, [trail, mats, navLights]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    orientCraft(g);
    const night = U.uNight.value;
    mats.hull.emissiveIntensity = night * 0.52;
    mats.accent.emissiveIntensity = night * 0.48;
    mats.canopy.emissiveIntensity = night * 0.12;
    mats.stripe.emissiveIntensity = night * 0.72;
    navLights.visible = night > 0.08;
    if (prop.current) {
      const live = sim.playing && !sim.paused;
      const spin = 10 + sim.speed * 1.8 + (live ? 8 : 1) + (sim.boosting ? 18 : 0);
      prop.current.rotation.z += spin * delta;
      const disc = live && U.uMotion.value > 0 ? THREE.MathUtils.clamp(sim.speed / 26, 0, 1) : 0;
      prop.current.scale.set(1, 1 + disc * 13, 1);
    }
    pushTrail(
      trail,
      sim.pos.x,
      sim.pos.y,
      sim.pos.z,
      sim.speed,
      sim.boosting,
      sim.playing && !sim.paused,
    );
  });

  return (
    <>
      <primitive object={trail} />
      <group ref={group}>
        <primitive object={navLights} />
        <mesh material={mats.hull}>
          <boxGeometry args={[0.46, 0.32, 2.15]} />
        </mesh>
        <mesh material={mats.hull} position={[0, 0.02, 1.18]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.22, 0.46, 6]} />
        </mesh>
        <mesh material={mats.canopy} position={[0, 0.22, 0.18]}>
          <boxGeometry args={[0.34, 0.18, 0.7]} />
        </mesh>
        <mesh material={mats.accent} position={[0, -0.02, 0]}>
          <boxGeometry args={[4.6, 0.07, 0.92]} />
        </mesh>
        <mesh material={mats.stripe} position={[0, 0.03, 0]}>
          <boxGeometry args={[4.6, 0.02, 0.18]} />
        </mesh>
        <mesh material={mats.hull} position={[0, 0.28, -0.92]}>
          <boxGeometry args={[0.08, 0.62, 0.42]} />
        </mesh>
        <mesh material={mats.accent} position={[0, 0.04, -1.02]}>
          <boxGeometry args={[1.35, 0.06, 0.32]} />
        </mesh>
        <mesh material={mats.accent} position={[0, -0.22, 0.35]}>
          <boxGeometry args={[0.12, 0.16, 1.1]} />
        </mesh>
        <mesh material={mats.hull} position={[-0.22, -0.32, 0.15]}>
          <boxGeometry args={[0.08, 0.12, 0.7]} />
        </mesh>
        <mesh material={mats.hull} position={[0.22, -0.32, 0.15]}>
          <boxGeometry args={[0.08, 0.12, 0.7]} />
        </mesh>
        <mesh ref={prop} material={mats.stripe} position={[0, 0, 1.42]}>
          <boxGeometry args={[1.15, 0.08, 0.04]} />
        </mesh>
      </group>
    </>
  );
}

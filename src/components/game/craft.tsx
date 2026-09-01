import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sim } from "@/game/sim";

function useGliderMaterials() {
  return useMemo(() => {
    const hull = new THREE.MeshLambertMaterial({ color: "#e6e2d6", flatShading: true });
    const accent = new THREE.MeshLambertMaterial({ color: "#3f5c56", flatShading: true });
    const canopy = new THREE.MeshLambertMaterial({ color: "#1a2428", flatShading: true });
    const stripe = new THREE.MeshLambertMaterial({ color: "#c5d0d4", flatShading: true });
    return { hull, accent, canopy, stripe };
  }, []);
}

export function Craft() {
  const group = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Mesh>(null);
  const mats = useGliderMaterials();
  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    g.position.copy(sim.pos);
    lookTarget.copy(sim.pos);
    lookTarget.x += -Math.sin(sim.yaw) * Math.cos(sim.pitch);
    lookTarget.y += Math.sin(sim.pitch);
    lookTarget.z += -Math.cos(sim.yaw) * Math.cos(sim.pitch);
    g.lookAt(lookTarget);
    g.rotateZ(sim.roll);
    if (prop.current) {
      const spin = 10 + sim.speed * 1.8 + (sim.playing && !sim.paused ? 8 : 1);
      prop.current.rotation.z += spin * delta;
    }
  });

  return (
    <group ref={group}>
      <mesh material={mats.hull} castShadow={false}>
        <boxGeometry args={[0.46, 0.32, 2.15]} />
      </mesh>
      <mesh material={mats.hull} position={[0, 0.02, 1.18]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.22, 0.46, 6]} />
      </mesh>
      <mesh material={mats.canopy} position={[0, 0.22, 0.18]}>
        <boxGeometry args={[0.34, 0.18, 0.7]} />
      </mesh>
      <mesh material={mats.accent} position={[0, -0.02, 0]}>
        <boxGeometry args={[4.35, 0.07, 0.92]} />
      </mesh>
      <mesh material={mats.stripe} position={[0, 0.03, 0]}>
        <boxGeometry args={[4.35, 0.02, 0.18]} />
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
  );
}

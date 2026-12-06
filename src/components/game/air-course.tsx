import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { course, GATE_RADIUS, getCourse } from "@/game/course";
import { U } from "@/game/world";

/** All eight beacons share geometry, material, and one instanced draw call. */
export function AirCourse() {
  const mesh = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      color: "#ffe1a0",
      transparent: true,
      opacity: 0.8,
    });
    const rings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(GATE_RADIUS, 0.15, 5, 64),
      material,
      8,
    );
    const transform = new THREE.Object3D();
    getCourse().forEach((gate, i) => {
      transform.position.copy(gate.position);
      transform.lookAt(gate.position.clone().add(gate.normal));
      transform.updateMatrix();
      rings.setMatrixAt(i, transform.matrix);
      rings.setColorAt(i, new THREE.Color(i === 0 ? "#ffe1a0" : "#6e9a98"));
    });
    rings.instanceMatrix.needsUpdate = true;
    return rings;
  }, []);
  const active = useMemo(() => new THREE.Color("#ffe1a0"), []);
  const inactive = useMemo(() => new THREE.Color("#527c78"), []);
  const complete = useMemo(() => new THREE.Color("#b5f2d3"), []);
  const previous = useMemo(() => ({ gate: -1 }), []);
  useFrame(() => {
    if (previous.gate !== course.gate) {
      for (let i = 0; i < 8; i++)
        mesh.setColorAt(i, i === course.gate ? active : i < course.gate ? complete : inactive);
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      previous.gate = course.gate;
    }
    (mesh.material as THREE.MeshBasicMaterial).opacity =
      0.72 + Math.sin(U.uTime.value * 2) * 0.1 * U.uMotion.value;
  });
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );
  return <primitive object={mesh} />;
}

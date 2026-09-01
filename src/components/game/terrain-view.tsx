import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sim } from "@/game/sim";
import { getTerrain, scatterDecor } from "@/game/terrain";
import { useFrame } from "@react-three/fiber";
import { useHud } from "@/game/store";

export function TerrainView() {
  const terrain = useMemo(() => getTerrain(), []);
  const mat = useMemo(
    () =>
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        wireframe: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  useFrame(() => {
    mat.wireframe = sim.wireframe;
    mat.emissive.set(sim.night && sim.wireframe ? "#15241e" : "#000000");
  });

  return (
    <mesh geometry={terrain.geometry} material={mat} frustumCulled={false} />
  );
}

export function Decor() {
  const { trees, rocks } = useMemo(() => scatterDecor(), []);
  const wireframe = useHud((s) => s.wireframe);

  const treeGeo = useMemo(() => {
    const crown = new THREE.ConeGeometry(0.85, 2.1, 5);
    crown.translate(0, 1.85, 0);
    const trunk = new THREE.CylinderGeometry(0.12, 0.16, 0.7, 5);
    trunk.translate(0, 0.35, 0);
    const c = crown.toNonIndexed();
    const t = trunk.toNonIndexed();
    const colorC = new Float32Array(c.attributes.position.count * 3);
    const colorT = new Float32Array(t.attributes.position.count * 3);
    for (let i = 0; i < c.attributes.position.count; i++) {
      colorC[i * 3] = 0.29;
      colorC[i * 3 + 1] = 0.42;
      colorC[i * 3 + 2] = 0.28;
    }
    for (let i = 0; i < t.attributes.position.count; i++) {
      colorT[i * 3] = 0.32;
      colorT[i * 3 + 1] = 0.24;
      colorT[i * 3 + 2] = 0.18;
    }
    c.setAttribute("color", new THREE.BufferAttribute(colorC, 3));
    t.setAttribute("color", new THREE.BufferAttribute(colorT, 3));
    const merged = mergeSimple(c, t);
    c.dispose();
    t.dispose();
    crown.dispose();
    trunk.dispose();
    return merged;
  }, []);

  const rockGeo = useMemo(() => {
    const g = new THREE.DodecahedronGeometry(0.7, 0);
    g.computeVertexNormals();
    return g;
  }, []);

  const treeMat = useMemo(
    () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    [],
  );
  const rockMat = useMemo(
    () => new THREE.MeshLambertMaterial({ color: "#6e6860", flatShading: true }),
    [],
  );

  const treeMesh = useMemo(() => {
    const mesh = new THREE.InstancedMesh(treeGeo, treeMat, trees.length);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const up = new THREE.Euler();
    trees.forEach((t, i) => {
      p.set(t.x, t.y, t.z);
      up.set(0, t.r, 0);
      q.setFromEuler(up);
      s.set(t.s, t.s, t.s);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [treeGeo, treeMat, trees]);

  const rockMesh = useMemo(() => {
    const mesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const e = new THREE.Euler();
    rocks.forEach((r, i) => {
      p.set(r.x, r.y, r.z);
      e.set(r.r * 0.3, r.r, r.r * 0.15);
      q.setFromEuler(e);
      s.set(r.s, r.s * 0.7, r.s);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [rockGeo, rockMat, rocks]);

  useFrame(() => {
    treeMat.wireframe = wireframe;
    rockMat.wireframe = wireframe;
  });

  useEffect(() => {
    return () => {
      treeGeo.dispose();
      rockGeo.dispose();
      treeMat.dispose();
      rockMat.dispose();
      treeMesh.dispose();
      rockMesh.dispose();
    };
  }, [treeGeo, rockGeo, treeMat, rockMat, treeMesh, rockMesh]);

  return (
    <>
      <primitive object={treeMesh} />
      <primitive object={rockMesh} />
    </>
  );
}

function mergeSimple(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pa = a.attributes.position.array as Float32Array;
  const pb = b.attributes.position.array as Float32Array;
  const ca = a.attributes.color.array as Float32Array;
  const cb = b.attributes.color.array as Float32Array;
  const pos = new Float32Array(pa.length + pb.length);
  const col = new Float32Array(ca.length + cb.length);
  pos.set(pa, 0);
  pos.set(pb, pa.length);
  col.set(ca, 0);
  col.set(cb, ca.length);
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

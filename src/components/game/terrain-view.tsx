import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createTerrainMaterial, withSway } from "@/game/shade";
import { getTerrain, scatterDecor, scatterGrass } from "@/game/terrain";
import { registerWire } from "@/game/world";

export function TerrainView() {
  const terrain = useMemo(() => getTerrain(), []);
  const mat = useMemo(() => {
    const material = createTerrainMaterial();
    registerWire(material);
    return material;
  }, []);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  return <mesh geometry={terrain.geometry} material={mat} frustumCulled={false} />;
}

export function Decor() {
  const { trees, rocks } = useMemo(() => scatterDecor(), []);
  const grass = useMemo(() => scatterGrass(), []);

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

  const rockGeo = useMemo(() => new THREE.DodecahedronGeometry(0.7, 0), []);
  const grassGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(0.38, 1.2, 4);
    geo.translate(0, 0.6, 0);
    return geo;
  }, []);

  const treeMat = useMemo(() => {
    const mat = withSway(
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      0.045,
    );
    registerWire(mat);
    return mat;
  }, []);
  const rockMat = useMemo(() => {
    const mat = new THREE.MeshLambertMaterial({ color: "#6e6860", flatShading: true });
    registerWire(mat);
    return mat;
  }, []);
  const grassMat = useMemo(() => {
    const mat = withSway(
      new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true }),
      0.28,
    );
    registerWire(mat);
    return mat;
  }, []);

  const treeMesh = useMemo(
    () => placeInstances(treeGeo, treeMat, trees, (item, p, q, s, e) => {
      p.set(item.x, item.y, item.z);
      e.set(0, item.r, 0);
      q.setFromEuler(e);
      s.set(item.s, item.s, item.s);
    }),
    [treeGeo, treeMat, trees],
  );

  const rockMesh = useMemo(
    () => placeInstances(rockGeo, rockMat, rocks, (item, p, q, s, e) => {
      p.set(item.x, item.y, item.z);
      e.set(item.r * 0.3, item.r, item.r * 0.15);
      q.setFromEuler(e);
      s.set(item.s, item.s * 0.7, item.s);
    }),
    [rockGeo, rockMat, rocks],
  );

  const grassMesh = useMemo(() => {
    const mesh = placeInstances(grassGeo, grassMat, grass, (item, p, q, s, e) => {
      p.set(item.x, item.y, item.z);
      e.set(0, item.r, 0);
      q.setFromEuler(e);
      s.set(item.s, item.s * (0.85 + (item.r % 0.4)), item.s);
    });
    const colors = new Float32Array(grass.length * 3);
    const tint = new THREE.Color();
    grass.forEach((item, i) => {
      tint.set("#6f8f4a");
      tint.offsetHSL((i % 7) * 0.004, 0.04, ((i % 5) - 2) * 0.035);
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    });
    mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    return mesh;
  }, [grass, grassGeo, grassMat]);

  useEffect(() => {
    return () => {
      treeGeo.dispose();
      rockGeo.dispose();
      grassGeo.dispose();
      treeMat.dispose();
      rockMat.dispose();
      grassMat.dispose();
      treeMesh.dispose();
      rockMesh.dispose();
      grassMesh.dispose();
    };
  }, [treeGeo, rockGeo, grassGeo, treeMat, rockMat, grassMat, treeMesh, rockMesh, grassMesh]);

  return (
    <>
      <primitive object={treeMesh} />
      <primitive object={rockMesh} />
      <primitive object={grassMesh} />
    </>
  );
}

type DecorItem = { x: number; y: number; z: number; s: number; r: number };

function placeInstances(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: DecorItem[],
  pose: (
    item: DecorItem,
    p: THREE.Vector3,
    q: THREE.Quaternion,
    s: THREE.Vector3,
    e: THREE.Euler,
  ) => void,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();
  items.forEach((item, i) => {
    pose(item, p, q, s, e);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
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

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { setWindLevel } from "@/game/audio";
import { forwardTo, headingDeg, resetSim, sim, stepSim, wireControlsTest } from "@/game/sim";
import { useHud } from "@/game/store";

const STEP = 1 / 60;
const FOLLOW_DIST = 13.5;
const FOLLOW_HEIGHT = 3.5;

const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();

let hudAcc = 0;
let wired = false;

export function FlightLoop() {
  const { camera } = useThree();
  const acc = useRef(0);
  const idle = useRef(0);
  const reduced = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  if (!wired) {
    resetSim();
    wireControlsTest();
    wired = true;
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    acc.current += dt;
    let steps = 0;
    while (acc.current >= STEP && steps < 5) {
      stepSim(STEP);
      acc.current -= STEP;
      steps += 1;
    }

    hudAcc += dt;
    if (hudAcc > 0.12) {
      hudAcc = 0;
      useHud.getState().setHud({
        altitude: sim.pos.y,
        agl: sim.agl,
        speed: sim.speed,
        heading: headingDeg(),
        colliding: sim.colliding,
        grounded: sim.grounded,
      });
      setWindLevel(sim.speed, sim.playing);
    }

    if (!sim.playing) {
      idle.current += dt;
      const t = idle.current * (reduced.current ? 0.04 : 0.11);
      camera.position.set(Math.sin(t) * 168, 64, Math.cos(t) * 168);
      camera.lookAt(0, 8, 0);
      return;
    }

    forwardTo(_fwd);
    _desired.copy(sim.pos);
    _desired.addScaledVector(_fwd, -FOLLOW_DIST);
    _desired.y += FOLLOW_HEIGHT + Math.max(0, -sim.pitch) * 2;
    const k = 1 - Math.exp(-5.4 * dt);
    camera.position.lerp(_desired, k);

    if (sim.trauma > 0.01 && !reduced.current) {
      const shake = sim.trauma * sim.trauma;
      const t = state.clock.elapsedTime * 19;
      camera.position.x += Math.sin(t * 1.7) * shake * 0.38;
      camera.position.y += Math.cos(t * 1.3) * shake * 0.26;
    }

    _look.copy(sim.pos).addScaledVector(_fwd, 9);
    _look.y += 1.1;
    camera.lookAt(_look);
  });

  return null;
}

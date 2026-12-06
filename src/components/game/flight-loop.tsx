import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { blipImpact, chimeGate, setWindLevel } from "@/game/audio";
import { paintAttitude } from "@/game/attitude";
import { easeFov, placeChaseCamera } from "@/game/chase";
import { headingDeg, resetSim, sim, stepSim, wireControlsTest } from "@/game/sim";
import { useHud } from "@/game/store";
import { tickWorld, tuneDpr } from "@/game/world";
import { course, crossesGate, getCourse } from "@/game/course";

const STEP = 1 / 60;

let hudAcc = 0;
let wired = false;

export function FlightLoop() {
  const { camera, scene, gl } = useThree();
  const acc = useRef(0);
  const idle = useRef(0);
  const reduced = useRef(false);
  const wasHit = useRef(false);
  const previousPosition = useMemoVector();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      reduced.current = mq.matches;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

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
      previousPosition.copy(sim.pos);
      stepSim(STEP);
      if (
        sim.playing &&
        !sim.paused &&
        crossesGate(previousPosition, sim.pos, getCourse()[course.gate])
      ) {
        course.gate += 1;
        chimeGate(course.gate === 8);
        if (course.gate === 8) {
          course.gate = 0;
          course.lap += 1;
        }
      }
      acc.current -= STEP;
      steps += 1;
    }

    if (sim.colliding && !wasHit.current) blipImpact();
    wasHit.current = sim.colliding;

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
        boosting: sim.boosting,
        vspeed: sim.vel.y,
        gates: course.gate,
        lap: course.lap,
        gateDistance: sim.pos.distanceTo(getCourse()[course.gate].position),
        gateBearing:
          THREE.MathUtils.radToDeg(
            Math.atan2(
              getCourse()[course.gate].position.x - sim.pos.x,
              sim.pos.z - getCourse()[course.gate].position.z,
            ),
          ) - headingDeg(),
        gateClimb: getCourse()[course.gate].position.y - sim.pos.y,
      });
      setWindLevel(sim.speed, sim.playing && !sim.paused);
    }

    const motion = reduced.current ? 0 : 1;
    if (!sim.playing) {
      if (motion) idle.current += dt;
      const t = idle.current * 0.035;
      camera.position.set(Math.sin(t + 0.85) * 270, 156, Math.cos(t + 0.85) * 270);
      camera.lookAt(-25, 15, 0);
    } else {
      placeChaseCamera(camera, dt, {
        shake: motion > 0,
        roll: motion > 0,
        time: state.clock.elapsedTime,
      });
    }
    easeFov(camera, dt, motion);
    paintAttitude(sim.playing && !sim.paused ? sim.roll : 0, motion);
    tuneDpr(gl, dt, reduced.current);
    tickWorld(dt, camera, scene, motion);
  });

  return null;
}

function useMemoVector() {
  const ref = useRef<THREE.Vector3 | null>(null);
  if (!ref.current) ref.current = new THREE.Vector3();
  return ref.current;
}

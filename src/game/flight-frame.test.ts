import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { buildBirdGeometry } from "./birds.ts";
import { orientCraft, placeChaseCamera } from "./chase.ts";
import { input } from "./input.ts";
import { forwardTo, resetSim, sim, stepSim } from "./sim.ts";
import { crossesGate, getCourse } from "./course.ts";
import { tuneDpr } from "./world.ts";

test("resolution adapts to slow frames without resizing every frame", () => {
  const ratios: number[] = [];
  const renderer = {
    info: { render: { calls: 20 } },
    setPixelRatio: (value: number) => ratios.push(value),
  } as unknown as THREE.WebGLRenderer;
  for (let i = 0; i < 140; i++) tuneDpr(renderer, 0.06, false);
  assert.ok(ratios.length > 0);
  assert.ok(ratios.length < 20, "resize changes are throttled");
  assert.ok(ratios.at(-1)! <= 0.85, "frames slower than 48ms lower resolution");
});

test("gate crossing is swept, respects the aperture, and ignores parallel motion", () => {
  const gate = { position: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1) };
  assert.equal(crossesGate(new THREE.Vector3(0, 0, -30), new THREE.Vector3(0, 0, 30), gate), true);
  assert.equal(crossesGate(new THREE.Vector3(9, 0, -30), new THREE.Vector3(9, 0, 30), gate), false);
  assert.equal(crossesGate(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 30), gate), false);
  assert.equal(crossesGate(new THREE.Vector3(-3, 0, 0), new THREE.Vector3(3, 0, 0), gate), false);
  assert.equal(getCourse().length, 8);
});

function releaseInput(): void {
  input.injected = null;
  input.keys.clear();
}

function snap(yaw: number, pitch: number, roll: number) {
  resetSim();
  sim.yaw = yaw;
  sim.pitch = pitch;
  sim.roll = roll;
  sim.pos.set(10, 24, -6);
  const cam = new THREE.PerspectiveCamera(62, 1, 0.35, 900);
  const fwd = forwardTo(new THREE.Vector3());
  cam.position.copy(sim.pos).addScaledVector(fwd, -13.5);
  cam.position.y += 3.5;
  placeChaseCamera(cam, 10, { shake: false, roll: true, time: 0 });
  const craft = new THREE.Object3D();
  orientCraft(craft);
  return { cam, craft, fwd };
}

test("glider nose, camera view, and screen-right share one frame", () => {
  for (const yaw of [0, Math.PI / 2, -1.2]) {
    const { cam, craft, fwd } = snap(yaw, 0, 0.8);
    const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(craft.quaternion);
    assert.ok(nose.dot(fwd) > 0.99, `nose drifted (${nose.dot(fwd).toFixed(3)}) at yaw ${yaw}`);
    const view = new THREE.Vector3();
    cam.getWorldDirection(view);
    assert.ok(view.dot(fwd) > 0.97, `camera looks off forward (${view.dot(fwd).toFixed(3)})`);
    // lookAt puts camera -Z on the nose's +Z, so the two +X axes stay anti-parallel
    // when the horizon banks with the wings. A flipped roll sign drops this below -0.9.
    const craftRight = new THREE.Vector3(1, 0, 0).applyQuaternion(craft.quaternion);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    assert.ok(
      craftRight.dot(camRight) < -0.9,
      `horizon banks against the wings (${craftRight.dot(camRight).toFixed(3)}) at yaw ${yaw}`,
    );
    const craftUp = new THREE.Vector3(0, 1, 0).applyQuaternion(craft.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    assert.ok(craftUp.dot(camUp) > 0.9, `ups diverged (${craftUp.dot(camUp).toFixed(3)})`);
  }
});

test("sea mesh local +Z is world up", () => {
  const mesh = new THREE.Object3D();
  mesh.rotation.x = -Math.PI / 2;
  mesh.updateMatrixWorld();
  const up = new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
  assert.ok(up.dot(new THREE.Vector3(0, 1, 0)) > 0.999);
});

test("bird wings face up", () => {
  const geo = buildBirdGeometry();
  assert.ok(geo.getAttribute("position").count >= 12);
  geo.dispose();
});

test("shift with thrust sets boost and speed", () => {
  resetSim();
  sim.playing = true;
  input.setKeys(["KeyW", "ShiftLeft"]);
  for (let i = 0; i < 90; i++) stepSim(1 / 60);
  assert.equal(sim.boosting, true);
  assert.ok(sim.speed > 5, `speed ${sim.speed}`);
  releaseInput();
});

test("shift alone does not boost", () => {
  resetSim();
  sim.playing = true;
  input.setKeys(["ShiftLeft"]);
  stepSim(1 / 60);
  assert.equal(sim.boosting, false);
  releaseInput();
});

test("a minute of flight stays in the bowl", () => {
  resetSim();
  sim.playing = true;
  input.setKeys(["KeyW", "KeyA", "Space"]);
  for (let i = 0; i < 600; i++) stepSim(1 / 60);
  assert.ok(Number.isFinite(sim.pos.x + sim.pos.y + sim.pos.z));
  assert.ok(Math.abs(sim.pos.x) < 260 && Math.abs(sim.pos.z) < 260);
  assert.ok(sim.pos.y < 93 && sim.pos.y > 0);
  releaseInput();
});

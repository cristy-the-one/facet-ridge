import { Canvas } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Hud, StartScreen, TouchControls } from "@/components/overlay/chrome";
import { mountInput } from "@/game/input";
import { useHud } from "@/game/store";
import { rendererGl, Scene } from "./scene";

export function GameApp() {
  const canvasEl = useRef<HTMLCanvasElement | null>(null);
  const unbind = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => unbind.current?.();
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg" style={{ touchAction: "none" }}>
      <Canvas
        dpr={[1, 1.15]}
        camera={{ fov: 62, near: 0.35, far: 900, position: [140, 70, 140] }}
        gl={rendererGl}
        onCreated={({ gl }) => {
          canvasEl.current = gl.domElement;
          unbind.current = mountInput(gl.domElement);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const { playing, paused } = useHud.getState();
          if (playing && !paused) {
            canvasEl.current?.requestPointerLock?.();
          }
        }}
      >
        <Scene />
      </Canvas>
      <StartScreen />
      <Hud />
      <TouchControls />
    </main>
  );
}

import * as THREE from "three";
import { Craft } from "./craft";
import { Environment } from "./environment";
import { FlightLoop } from "./flight-loop";
import { Decor, TerrainView } from "./terrain-view";

export function Scene() {
  return (
    <>
      <color attach="background" args={["#8eb6d0"]} />
      <fog attach="fog" args={["#9dc0d4", 70, 430]} />
      <Environment />
      <TerrainView />
      <Decor />
      <Craft />
      <FlightLoop />
    </>
  );
}

export const rendererGl = {
  antialias: true,
  alpha: false,
  powerPreference: "high-performance" as const,
  toneMapping: THREE.NoToneMapping,
};

import * as THREE from "three";
import { SKY } from "@/game/palette";
import { Craft } from "./craft";
import { AirCourse } from "./air-course";
import { Environment } from "./environment";
import { FlightLoop } from "./flight-loop";
import { Decor, TerrainView } from "./terrain-view";

export function Scene() {
  return (
    <>
      <color attach="background" args={[SKY.dayHorizon]} />
      <fog attach="fog" args={[SKY.dayHorizon, 80, 460]} />
      <Environment />
      <TerrainView />
      <Decor />
      <AirCourse />
      <Craft />
      <FlightLoop />
    </>
  );
}

export const rendererGl = {
  antialias: false,
  alpha: false,
  stencil: false,
  powerPreference: "high-performance" as const,
  toneMapping: THREE.NoToneMapping,
};

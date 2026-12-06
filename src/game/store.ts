import { create } from "zustand";

export type HudState = {
  altitude: number;
  agl: number;
  speed: number;
  heading: number;
  night: boolean;
  wireframe: boolean;
  playing: boolean;
  paused: boolean;
  colliding: boolean;
  grounded: boolean;
  boosting: boolean;
  vspeed: number;
  gates: number;
  lap: number;
  gateDistance: number;
  gateBearing: number;
  gateClimb: number;
  setHud: (patch: Partial<HudState>) => void;
};

const SETTINGS_KEY = "facet-ridge-v1";

function loadSettings(): { night: boolean; wireframe: boolean } {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { night: false, wireframe: false };
    const parsed = JSON.parse(raw) as { night?: boolean; wireframe?: boolean };
    return {
      night: Boolean(parsed.night),
      wireframe: Boolean(parsed.wireframe),
    };
  } catch {
    return { night: false, wireframe: false };
  }
}

export function persistSettings(night: boolean, wireframe: boolean): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ night, wireframe }));
  } catch {
    /* ignore quota */
  }
}

const initial = typeof window !== "undefined" ? loadSettings() : { night: false, wireframe: false };

export const useHud = create<HudState>((set) => ({
  altitude: 0,
  agl: 0,
  speed: 0,
  heading: 0,
  night: initial.night,
  wireframe: initial.wireframe,
  playing: false,
  paused: false,
  colliding: false,
  grounded: false,
  boosting: false,
  vspeed: 0,
  gates: 0,
  lap: 1,
  gateDistance: 0,
  gateBearing: 0,
  gateClimb: 0,
  setHud: (patch) => set(patch),
}));

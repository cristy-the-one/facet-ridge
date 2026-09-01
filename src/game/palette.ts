export const DAY = {
  background: "#8eb6d0",
  fog: "#9dc0d4",
  hemiSky: "#d9ebf7",
  hemiGround: "#b08958",
  sun: "#fff1cc",
  sunIntensity: 1.28,
  hemiIntensity: 0.82,
  water: "#2f7c86",
  waterOpacity: 0.78,
  fogNear: 70,
  fogFar: 430,
};

export const NIGHT = {
  background: "#0b1018",
  fog: "#0d131c",
  hemiSky: "#1a2740",
  hemiGround: "#0c1210",
  sun: "#d5deea",
  sunIntensity: 0.38,
  hemiIntensity: 0.32,
  water: "#16343c",
  waterOpacity: 0.88,
  fogNear: 50,
  fogFar: 360,
};

export const HEIGHT_STOPS: Array<{ y: number; color: string }> = [
  { y: 0.0, color: "#14343c" },
  { y: 2.2, color: "#1f5c64" },
  { y: 3.4, color: "#c6b489" },
  { y: 6.5, color: "#8fb05e" },
  { y: 14, color: "#5d8a46" },
  { y: 22, color: "#3e6b40" },
  { y: 32, color: "#7a7368" },
  { y: 42, color: "#9c9790" },
  { y: 52, color: "#e6eef4" },
];

export const ROCK = "#6e6860";
export const DRY_GRASS = "#b7a66a";

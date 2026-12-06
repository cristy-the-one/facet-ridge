let node: HTMLElement | null = null;
let lastDeg = Number.NaN;

export function bindAttitude(el: HTMLElement | null): void {
  node = el;
  lastDeg = Number.NaN;
}

/** Bank the HUD horizon with the glider. Skips the write when the angle has not moved. */
export function paintAttitude(roll: number, motion: number): void {
  if (!node) return;
  const deg = motion > 0 ? (-roll * 180) / Math.PI : 0;
  if (Math.abs(deg - lastDeg) < 0.08) return;
  lastDeg = deg;
  node.style.transform = `rotate(${deg}deg)`;
}

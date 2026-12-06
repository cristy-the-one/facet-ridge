let ctx: AudioContext | null = null;
let windGain: GainNode | null = null;
let windFilter: BiquadFilterNode | null = null;
let impactGain: GainNode | null = null;
let started = false;
let lastBlip = 0;

function makeWind(ac: AudioContext): GainNode {
  const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 4.5;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 380;
  const gain = ac.createGain();
  gain.gain.value = 0.0001;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
  windFilter = filter;

  const hitSrc = ac.createBufferSource();
  hitSrc.buffer = buffer;
  hitSrc.loop = true;
  const hitFilter = ac.createBiquadFilter();
  hitFilter.type = "bandpass";
  hitFilter.frequency.value = 180;
  hitFilter.Q.value = 0.7;
  impactGain = ac.createGain();
  impactGain.gain.value = 0.0001;
  hitSrc.connect(hitFilter);
  hitFilter.connect(impactGain);
  impactGain.connect(ac.destination);
  hitSrc.start();
  return gain;
}

export async function unlockAudio(): Promise<void> {
  if (started) return;
  started = true;
  try {
    ctx = new AudioContext();
    if (ctx.state === "suspended") await ctx.resume();
    windGain = makeWind(ctx);
  } catch {
    started = false;
  }
}

export function setWindLevel(speed: number, playing: boolean): void {
  if (!windGain || !ctx || !windFilter) return;
  const target = playing ? 0.018 + Math.min(0.07, speed * 0.0024) : 0.008;
  windGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  const freq = playing ? 260 + Math.min(1500, speed * 32) : 220;
  windFilter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.3);
}

export function blipImpact(): void {
  if (!ctx || !impactGain) return;
  const now = ctx.currentTime;
  if (now - lastBlip < 0.28) return;
  lastBlip = now;
  const g = impactGain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(0.14, now);
  g.exponentialRampToValueAtTime(0.0001, now + 0.16);
}

export function chimeGate(lap: boolean): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < (lap ? 4 : 2); i++) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = [523.25, 659.25, 783.99, 1046.5][i];
    const start = now + i * 0.085;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.055, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + 0.55);
  }
}

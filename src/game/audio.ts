let ctx: AudioContext | null = null;
let windGain: GainNode | null = null;
let started = false;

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
  if (!windGain || !ctx) return;
  const target = playing ? 0.018 + Math.min(0.07, speed * 0.0024) : 0.008;
  const g = windGain.gain;
  g.setTargetAtTime(target, ctx.currentTime, 0.25);
}

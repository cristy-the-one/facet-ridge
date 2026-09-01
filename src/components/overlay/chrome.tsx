import { Box, Compass, Moon, Mountain, Sun } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { unlockAudio } from "@/game/audio";
import { input } from "@/game/input";
import { resumeFlight, startFlight, toggleNight, toggleWireframe } from "@/game/sim";
import { useHud } from "@/game/store";
import { cn } from "@/lib/utils";

export function StartScreen() {
  const playing = useHud((s) => s.playing);
  if (playing) return null;

  const begin = () => {
    void unlockAudio();
    startFlight();
  };

  return (
    <div className="absolute inset-0 z-20 flex">
      <button
        type="button"
        className="absolute inset-0 cursor-pointer bg-transparent"
        aria-label="Start flight"
        onClick={begin}
      />
      <aside className="relative z-10 flex w-full flex-col justify-end bg-gradient-to-t from-bg via-bg/92 to-transparent p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:w-[min(28rem,40vw)] md:justify-center md:border-r md:border-border md:bg-bg md:bg-none md:p-10">
        <p className="mb-3 text-xs font-medium tracking-[0.22em] text-moss uppercase">
          Low-poly overflight
        </p>
        <h1 className="font-display text-5xl leading-[0.9] font-bold tracking-tight text-balance text-fg md:text-6xl">
          Facet Ridge
        </h1>
        <p className="mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          Scout a generated island from a light glider. Height paints the mesh —
          water, meadow, stone, snow. Stay off the ground.
        </p>

        <Button
          size="lg"
          className="mt-6 h-12 w-full rounded-lg md:w-auto"
          onClick={(e) => {
            e.stopPropagation();
            begin();
          }}
        >
          Start flight
        </Button>

        <ul className="mt-8 hidden space-y-2 text-sm text-muted md:block">
          <ControlRow keys={["Mouse"]} label="Look" />
          <ControlRow keys={["W", "S"]} label="Thrust / brake" />
          <ControlRow keys={["A", "D"]} label="Turn left / right" />
          <ControlRow keys={["Space", "C"]} label="Climb / descend" />
          <ControlRow keys={["Shift"]} label="Boost" />
          <ControlRow keys={["F"]} label="Wireframe" />
          <ControlRow keys={["N"]} label="Day / night" />
        </ul>
        <p className="mt-6 hidden text-xs text-subtle md:block">
          Click the view to capture the mouse. Esc pauses.
        </p>
      </aside>
    </div>
  );
}

function ControlRow({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <span className="flex gap-1">
        {keys.map((k) => (
          <kbd key={k}>{k}</kbd>
        ))}
      </span>
    </li>
  );
}

export function Hud() {
  const playing = useHud((s) => s.playing);
  const paused = useHud((s) => s.paused);
  const altitude = useHud((s) => s.altitude);
  const agl = useHud((s) => s.agl);
  const speed = useHud((s) => s.speed);
  const heading = useHud((s) => s.heading);
  const night = useHud((s) => s.night);
  const wireframe = useHud((s) => s.wireframe);
  const colliding = useHud((s) => s.colliding);
  const grounded = useHud((s) => s.grounded);

  if (!playing) return null;

  const low = agl < 6;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 p-3 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-lg border border-border bg-bg/80 px-3 py-2">
          <p className="font-display text-sm font-semibold tracking-tight text-fg">Facet Ridge</p>
          <p className="text-xs tracking-[0.18em] text-muted uppercase">Survey flight</p>
        </div>
        <div className="pointer-events-auto flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-11 rounded-md sm:h-9"
            onClick={() => {
              document.exitPointerLock?.();
              toggleNight();
            }}
            aria-label={night ? "Switch to day" : "Switch to night"}
          >
            {night ? <Moon /> : <Sun />}
            <span className="hidden sm:inline">{night ? "Night" : "Day"}</span>
          </Button>
          <Button
            type="button"
            variant={wireframe ? "default" : "secondary"}
            size="sm"
            className="h-11 rounded-md sm:h-9"
            onClick={() => {
              document.exitPointerLock?.();
              toggleWireframe();
            }}
            aria-label="Toggle wireframe"
          >
            <Box />
            <span className="hidden sm:inline">{wireframe ? "Wire" : "Solid"}</span>
          </Button>
        </div>
      </div>

      <div className="pointer-events-none absolute top-3 left-1/2 hidden -translate-x-1/2 md:block">
        <div className="flex items-center gap-2 rounded-md border border-border bg-bg/80 px-3 py-1.5">
          <Compass className="size-3.5 text-moss" />
          <span className="font-mono text-sm tabular-nums text-fg">
            {heading.toFixed(0).padStart(3, "0")}°
          </span>
        </div>
      </div>

      <div
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2",
          low ? "text-warn" : "text-fg/70",
        )}
        aria-hidden
      >
        <span className="absolute top-1/2 left-0 h-px w-3 bg-current" />
        <span className="absolute top-0 left-1/2 h-3 w-px bg-current" />
      </div>

      <div className="absolute top-20 left-3 flex items-end justify-between gap-3 md:top-auto md:right-5 md:bottom-5 md:left-5">
        <div className="pointer-events-auto w-max rounded-lg border border-border bg-bg/85 px-3 py-2 md:px-4 md:py-3">
          <dl className="grid grid-cols-3 gap-4 font-mono text-sm tabular-nums md:gap-6">
            <Stat
              icon={<Mountain className="size-3.5" />}
              label="ALT"
              value={altitude.toFixed(1)}
            />
            <Stat label="AGL" value={agl.toFixed(1)} warn={low} />
            <Stat label="SPD" value={speed.toFixed(1)} />
          </dl>
          {(low || colliding || grounded) && (
            <p
              className={cn(
                "mt-2 text-xs font-medium tracking-[0.16em] uppercase",
                colliding ? "text-danger" : "text-warn",
              )}
            >
              {colliding ? "Terrain contact" : "Low altitude"}
            </p>
          )}
        </div>
        <p className="hidden max-w-44 text-right text-xs leading-relaxed text-muted md:block">
          A left · D right · W thrust · Space climb
        </p>
      </div>

      {paused && <PauseMenu />}
    </div>
  );
}

function Stat({
  label,
  value,
  warn,
  icon,
}: {
  label: string;
  value: string;
  warn?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-xs tracking-[0.16em] text-muted uppercase">
        {icon}
        {label}
      </dt>
      <dd className={cn("mt-0.5 text-base text-fg md:text-lg", warn && "text-warn")}>{value}</dd>
    </div>
  );
}

function PauseMenu() {
  const night = useHud((s) => s.night);
  const wireframe = useHud((s) => s.wireframe);

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-bg/55 p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-bg-elevated p-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight">Paused</h2>
        <p className="mt-1 text-sm text-muted">Esc resumes. Lighting and mesh stay yours.</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button size="lg" className="rounded-lg" onClick={() => resumeFlight()}>
            Resume
          </Button>
          <Button variant="secondary" className="rounded-md" onClick={() => toggleNight()}>
            {night ? "Switch to day" : "Switch to night"}
          </Button>
          <Button variant="secondary" className="rounded-md" onClick={() => toggleWireframe()}>
            {wireframe ? "Solid mesh" : "Wireframe mesh"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TouchControls() {
  const playing = useHud((s) => s.playing);
  const paused = useHud((s) => s.paused);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    const decide = () => {
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      const narrow = window.matchMedia("(max-width: 767px)").matches;
      setTouch(coarse || navigator.maxTouchPoints > 0 || narrow);
    };
    decide();
    window.addEventListener("resize", decide);
    return () => window.removeEventListener("resize", decide);
  }, []);

  if (!playing || paused || !touch) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 md:hidden">
      <Stick
        className="pointer-events-auto absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4"
        onChange={(x, y) => {
          input.touchSteer = -x;
          input.touchThrottle = y;
        }}
      />
      <div className="pointer-events-auto absolute right-4 bottom-16 flex flex-col gap-2 md:bottom-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="secondary"
          className="size-12 rounded-full"
          aria-label="Climb"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchClimb = 1;
          }}
          onPointerUp={() => {
            input.touchClimb = 0;
          }}
          onPointerCancel={() => {
            input.touchClimb = 0;
          }}
        >
          Up
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="size-12 rounded-full"
          aria-label="Descend"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchClimb = -1;
          }}
          onPointerUp={() => {
            input.touchClimb = 0;
          }}
          onPointerCancel={() => {
            input.touchClimb = 0;
          }}
        >
          Down
        </Button>
      </div>
      <LookPad />
    </div>
  );
}

function Stick({
  className,
  onChange,
}: {
  className?: string;
  onChange: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pid = useRef<number | null>(null);

  const end = () => {
    pid.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  const move = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (clientX - cx) / (r.width / 2);
    let dy = (clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) {
      dx /= m;
      dy /= m;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx, -dy);
  };

  return (
    <div
      ref={ref}
      className={cn("relative size-28 rounded-full border border-border bg-bg/50", className)}
      onPointerDown={(e) => {
        e.preventDefault();
        pid.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pid.current !== e.pointerId) return;
        move(e.clientX, e.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute top-1/2 left-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/90"
        style={{
          transform: `translate(calc(-50% + ${knob.x * 28}px), calc(-50% + ${knob.y * 28}px))`,
        }}
      />
    </div>
  );
}

function LookPad() {
  const last = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="pointer-events-auto absolute top-16 right-0 h-[46%] w-[46%]"
      aria-label="Look"
      onPointerDown={(e) => {
        last.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!last.current) return;
        input.addLook(e.clientX - last.current.x, e.clientY - last.current.y);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        last.current = null;
      }}
      onPointerCancel={() => {
        last.current = null;
      }}
    />
  );
}

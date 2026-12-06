const GAME_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyC",
  "KeyF",
  "KeyN",
  "KeyL",
  "KeyQ",
  "KeyE",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
]);

export type FlightActions = {
  throttle: number;
  steer: number;
  climb: number;
  boost: boolean;
  lookX: number;
  lookY: number;
};

const _actions: FlightActions = {
  throttle: 0,
  steer: 0,
  climb: 0,
  boost: false,
  lookX: 0,
  lookY: 0,
};

class Input {
  keys = new Set<string>();
  injected: string[] | null = null;
  injectedSteer: number | null = null;
  lookDeltaX = 0;
  lookDeltaY = 0;
  dragging = false;
  touchThrottle = 0;
  touchSteer = 0;
  touchClimb = 0;
  touchBoost = false;
  readonly justPressed = new Set<string>();
  private readonly prev = new Set<string>();
  private readonly scratch = new Set<string>();

  isDown(code: string): boolean {
    if (this.injected) return this.injected.includes(code);
    return this.keys.has(code);
  }

  setKeys(codes: string[]): void {
    this.injected = codes;
  }

  setSteer(v: number): void {
    this.injectedSteer = v;
  }

  beginDrag(): void {
    this.dragging = true;
  }

  endDrag(): void {
    this.dragging = false;
  }

  addLook(dx: number, dy: number): void {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  tickEdges(): void {
    this.justPressed.clear();
    const curr = this.scratch;
    curr.clear();
    if (this.injected) {
      for (let i = 0; i < this.injected.length; i++) curr.add(this.injected[i]);
    } else {
      for (const code of this.keys) curr.add(code);
    }
    for (const code of curr) {
      if (!this.prev.has(code)) this.justPressed.add(code);
    }
    this.prev.clear();
    for (const code of curr) this.prev.add(code);
  }

  consumeLook(): { x: number; y: number } {
    const x = this.lookDeltaX;
    const y = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { x, y };
  }

  actions(): FlightActions {
    let throttle = this.touchThrottle;
    if (this.isDown("KeyW") || this.isDown("ArrowUp")) throttle += 1;
    if (this.isDown("KeyS") || this.isDown("ArrowDown")) throttle -= 1;

    let steer = this.touchSteer;
    if (this.isDown("KeyA") || this.isDown("ArrowLeft")) steer += 1;
    if (this.isDown("KeyD") || this.isDown("ArrowRight")) steer -= 1;
    if (this.injectedSteer !== null) steer = this.injectedSteer;

    let climb = this.touchClimb;
    if (this.isDown("Space")) climb += 1;
    if (this.isDown("KeyC") || this.isDown("ControlLeft") || this.isDown("ControlRight")) {
      climb -= 1;
    }

    const look = this.consumeLook();
    _actions.throttle = clamp(throttle, -1, 1);
    _actions.steer = clamp(steer, -1, 1);
    _actions.climb = clamp(climb, -1, 1);
    _actions.boost = this.touchBoost || this.isDown("ShiftLeft") || this.isDown("ShiftRight");
    _actions.lookX = look.x;
    _actions.lookY = look.y;
    return _actions;
  }
}

export const input = new Input();

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function mountInput(canvas: HTMLElement): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (GAME_CODES.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    input.keys.delete(e.code);
  };
  const clear = () => {
    input.keys.clear();
    input.touchSteer = 0;
    input.touchThrottle = 0;
    input.touchClimb = 0;
    input.touchBoost = false;
    input.endDrag();
  };
  const onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement || input.dragging) {
      input.addLook(e.movementX, e.movementY);
    }
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button === 0) {
      input.beginDrag();
      canvas.setPointerCapture(e.pointerId);
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      input.endDrag();
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
  };
  const onLostLock = () => input.endDrag();
  const onVisibilityChange = () => {
    if (document.hidden) clear();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", onVisibilityChange);
  document.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  document.addEventListener("pointerlockchange", onLostLock);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", clear);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    document.removeEventListener("pointerlockchange", onLostLock);
  };
}

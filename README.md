# Facet Ridge

**Leave the ordinary.** A browser-based flight playground above a procedurally generated island. Chase gold rings over faceted ridges, boost through golden hour, or fly beneath the aurora after nightfall.

![Facet Ridge launch screen overlooking the island at golden hour](docs/images/launch.png)

## The flight

- **An island to explore:** seeded terrain with height-colored biomes, rocky ridges, trees, wind-swayed grass, clouds, and flocks of birds.
- **The Ridgeline Run:** an eight-gate aerial circuit with lap tracking, distance and direction guidance, climb/descent cues, and completion chimes.
- **A changing atmosphere:** animated water, sun glints, smooth day/night transitions, stars, and procedural aurora curtains.
- **A readable aircraft at night:** softly illuminated fuselage and wing markings, with red, green, and white navigation lights.
- **Responsive flight:** thrust, braking, banking, climbing, boost, terrain contact, a chase camera, and a flight trail.
- **Flight instruments:** altitude, clearance above ground, speed, vertical speed, heading, and terrain warnings.
- **Desktop and touch controls:** keyboard and mouse, or an on-screen stick with climb, descend, boost, and pause controls.

Explore freely or follow the gold rings. Hold thrust to build speed and climb early when approaching a ridge.

## Screenshots

| Golden-hour flight                                                                                     | Night flight                                                                          |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| ![Glider flying above the ridgeline with flight instruments and gate guidance](docs/images/flight.png) | ![Illuminated glider and navigation lights beneath the aurora](docs/images/night.png) |

<details>
<summary>Mobile launch screen</summary>

<img src="docs/images/mobile.png" alt="Facet Ridge launch screen on a narrow mobile viewport" width="280" />

</details>

Screenshots are captured from the running game with Playwright, rather than rendered mockups.

## Run locally

Use Node.js 24 and npm.

```bash
npm ci
npm run dev
```

Open [localhost:8080](http://localhost:8080), then select **Take flight**. A browser with WebGL support is required. Audio starts after the launch interaction.

If the development wrapper reports `spawn vite ENOENT` on Windows, launch Vite directly:

```bash
node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 8080
```

## Controls

| Input                                              | Action             |
| -------------------------------------------------- | ------------------ |
| `W` / `S` or `↑` / `↓`                             | Thrust / brake     |
| `A` / `D` or `←` / `→`                             | Turn left / right  |
| `Space` / `C`                                      | Climb / descend    |
| `Shift` + thrust                                   | Boost              |
| Mouse drag, or move after clicking the flight view | Look               |
| `N` or `L`                                         | Toggle day / night |
| `F`                                                | Toggle wireframe   |
| `Esc`                                              | Pause / resume     |

The HUD also has pause, lighting, and wireframe buttons. On touch devices, use the left stick for steering and thrust, drag the upper-right area to look, and use the right-side buttons for boost and altitude. Boost requires forward thrust. Day/night and wireframe preferences are saved locally.

## Rendering and performance

The scene uses Three.js through React Three Fiber, with custom GLSL materials for terrain, water, and sky. Trees, rocks, grass, clouds, birds, course rings, and navigation markers use instanced meshes. All eight course rings share one draw call; the aircraft's three navigation lights share another.

Flight simulation advances at a fixed 60 Hz with bounded catch-up work. HUD telemetry updates separately from rendering. Adaptive pixel density responds to sustained slow frames and throttles resolution changes to avoid resizing every frame. The game also respects reduced-motion preferences.

These are rendering strategies, not a guaranteed frame rate; performance depends on the device, browser, and viewport.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

With the development server running, run the browser smoke check:

```bash
npx playwright install chromium
node scripts/flight-visual-qa.mjs
```

It checks launch, thrust, boost, night mode, pause/resume, mobile controls, horizontal overflow, and browser errors. It writes desktop and mobile captures to `facet-ridge-qa` inside the system temporary directory. The checked-in copies used above live in [`docs/images`](docs/images).

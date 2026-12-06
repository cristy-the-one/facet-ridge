import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const output = join(tmpdir(), "facet-ridge-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(process.env.QA_URL || "http://localhost:8080", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Take flight" }).waitFor();
  await page.waitForFunction(() => window.__ridge?.calls > 0);
  await page.screenshot({ path: join(output, "launch.png") });
  await page.getByRole("button", { name: "Take flight" }).click();
  await page.keyboard.down("w");
  await page.keyboard.down("Space");
  await page.waitForTimeout(500);
  assert.ok(
    (await page.evaluate(() => window.__controlsTest.getSpeed())) > 1,
    "thrust accelerates",
  );
  await page.keyboard.down("Shift");
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(output, "flight.png") });
  await page.keyboard.up("Shift");
  await page.keyboard.up("w");
  await page.keyboard.up("Space");
  const nightSwitch = page.getByRole("button", { name: "Switch to night", exact: true });
  if (await nightSwitch.count()) await nightSwitch.click();
  await page.getByRole("button", { name: "Switch to day", exact: true }).waitFor();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(output, "night.png") });
  await page.getByRole("button", { name: "Pause flight", exact: true }).click();
  await page.getByRole("heading", { name: "Paused", exact: true }).waitFor();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  assert.equal(await page.getByRole("heading", { name: "Paused", exact: true }).count(), 0);
  console.log(
    JSON.stringify({ output, render: await page.evaluate(() => window.__ridge), errors }),
  );
  assert.deepEqual(errors, [], "no runtime or shader errors");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Take flight" }).waitFor();
  await page.screenshot({ path: join(output, "mobile.png") });
  await page.getByRole("button", { name: "Take flight" }).click();
  await page.getByRole("button", { name: "Climb", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  console.log("PASS: launch, thrust, boost, night, pause/resume, mobile controls and layout");
} finally {
  await browser.close();
}

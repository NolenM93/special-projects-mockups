import { test, expect, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("screenshots/threejs-rebuild");
fs.mkdirSync(OUT, { recursive: true });

async function waitReady(page) {
  await page.waitForFunction(() => window.SP3D && window.SP3D.ready, null, { timeout: 30000 });
  await page.waitForFunction(() => window.SP3D && !window.SP3D.info().looping, null, { timeout: 15000 });
  await page.waitForTimeout(200);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

test.describe("Direction A real-time miniature", () => {
  test("Pixel 7 chrome-aware views, idle renders, and perf sample", async ({ browser }) => {
    const context = await browser.newContext({
      ...devices["Pixel 7"],
      viewport: { width: 412, height: 743 },
    });
    const page = await context.newPage();
    const errors = [];
    const pageErrors = [];
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const t = msg.text();
      if (t.includes("404") || t.includes("File not found")) return;
      errors.push(t);
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.waitForTimeout(1600);
    await shot(page, "pixel7-start.png");

    const idle = await page.evaluate(() => window.SP3D.idleRenders(2000));
    const restInfo = await page.evaluate(() => window.SP3D.info());

    const move = await page.evaluate(() => window.SP3D.sampleMove(36));
    await shot(page, "pixel7-rotated.png");

    const sheetInertClosed = await page.evaluate(() => document.getElementById("sheet").inert);
    expect(sheetInertClosed).toBe(true);

    await page.evaluate(() => window.SP3D.openRoom("residential"));
    await page.waitForTimeout(1100);
    await shot(page, "pixel7-room-half.png");

    const halfReachable = await page.evaluate(() => {
      const bodyEl = document.getElementById("sheet-body");
      const last = bodyEl.lastElementChild;
      bodyEl.scrollTop = bodyEl.scrollHeight;
      const r = last.getBoundingClientRect();
      return r.bottom <= window.innerHeight + 4;
    });
    expect(halfReachable).toBe(true);

    await page.evaluate(() => window.SP3D.sheet("full"));
    await page.waitForTimeout(400);
    await shot(page, "pixel7-sheet-full.png");

    await page.evaluate(() => window.SP3D.tour(0));
    await page.waitForTimeout(500);
    await page.locator('[data-tour="next"]').click();
    await page.waitForTimeout(500);

    await page.goto("/a/?plain", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await shot(page, "pixel7-plain.png");
    await page.getByRole("button", { name: "Open restoration" }).click();
    await expect(page.locator(".lb")).toBeVisible();

    const report = {
      viewport: "Pixel 7 chrome-aware 412x743",
      cpuThrottle: 4,
      note: "Headless Chromium software GL (SwiftShader). Not a phone GPU.",
      idleRendersIn2s: idle,
      rest: restInfo,
      move,
      consoleErrors: errors,
      pageErrors,
    };
    fs.writeFileSync(path.join(OUT, "pixel7-metrics.json"), JSON.stringify(report, null, 2));

    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(errors, errors.join("\n")).toEqual([]);
    expect(idle).toBe(0);
    expect(restInfo.drawCalls).toBeLessThan(100);
    expect(restInfo.labelOverlaps).toBe(0);
    await context.close();
  });

  test("iPhone 14 start and room sheet", async ({ browser }) => {
    const context = await browser.newContext({ ...devices["iPhone 14"] });
    const page = await context.newPage();
    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.waitForTimeout(1400);
    await shot(page, "iphone14-start.png");
    await page.evaluate(() => window.SP3D.openRoom("theming"));
    await page.waitForTimeout(1100);
    await shot(page, "iphone14-room-half.png");
    await context.close();
  });

  test("Desktop 1440x900 and /b/ hero button", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.waitForTimeout(1400);
    await shot(page, "desktop-start.png");
    await page.evaluate(() => window.SP3D.sampleMove(24));
    await shot(page, "desktop-rotated.png");
    await page.evaluate(() => window.SP3D.openRoom("textures"));
    await page.waitForTimeout(1100);
    await shot(page, "desktop-room-card.png");
    expect(errors).toEqual([]);

    await page.goto("/b/", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await shot(page, "b-hero-button.png");
    await context.close();
  });
});

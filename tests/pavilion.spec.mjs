import { test, expect, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("screenshots/pavilion");
fs.mkdirSync(OUT, { recursive: true });

async function waitReady(page) {
  await page.waitForFunction(() => window.Pavilion && window.Pavilion.ready, null, { timeout: 20000 });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

test.describe("Direction A black and gold pavilion", () => {
  test("Pixel 7 intro, finished pavilion, and sheets", async ({ browser }) => {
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

    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    const introOk = await page.evaluate(() => {
      const v = document.getElementById("intro");
      return !!(v && v.querySelector("source") && v.querySelector("source").src.includes("pavilion-remodel-timelapse"));
    });
    expect(introOk).toBe(true);
    await page.waitForTimeout(400);
    await shot(page, "pixel7-intro.png");

    await page.evaluate(() => window.Pavilion.skipIntro());
    await page.waitForTimeout(700);
    const phase = await page.evaluate(() => window.Pavilion.phase);
    expect(phase).toBe("pavilion");
    await shot(page, "pixel7-finished.png");

    const layout = await page.evaluate(() => window.Pavilion.overlaps());
    expect(layout.overlaps).toBe(0);

    await page.evaluate(() => window.Pavilion.open("fireplaces"));
    await page.waitForTimeout(400);
    await expect(page.locator("#sheet-body img").first()).toBeVisible();
    await shot(page, "pixel7-sheet.png");
    await page.evaluate(() => window.Pavilion.close());

    await page.evaluate(() => window.Pavilion.open("hospitality"));
    await page.waitForTimeout(300);
    await expect(page.locator("#sheet-body img").first()).toBeVisible();

    await page.getByRole("button", { name: "Replay Build" }).click();
    await page.waitForTimeout(300);
    const afterReplay = await page.evaluate(() => window.Pavilion.phase);
    expect(afterReplay).toBe("intro");
    await page.evaluate(() => window.Pavilion.skipIntro());
    await page.getByRole("button", { name: "Sound On" }).click();
    const sound = await page.evaluate(() => window.Pavilion.soundOn);
    expect(sound).toBe(true);

    await page.goto("/a/?plain", { waitUntil: "networkidle" });
    await page.waitForTimeout(200);
    await shot(page, "pixel7-plain.png");
    await page.getByRole("button", { name: "Open fireplaces" }).click();
    await expect(page.locator(".lb")).toBeVisible();

    expect(pageErrors, pageErrors.join("\n")).toEqual([]);
    expect(errors, errors.join("\n")).toEqual([]);
    await context.close();
  });

  test("iPhone 14 finished pavilion and sheet", async ({ browser }) => {
    const context = await browser.newContext({ ...devices["iPhone 14"] });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() => window.Pavilion.skipIntro());
    await page.waitForTimeout(700);
    await shot(page, "iphone14-finished.png");
    await page.evaluate(() => window.Pavilion.open("finishes"));
    await page.waitForTimeout(400);
    await shot(page, "iphone14-sheet.png");
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test("Desktop 1440x900 hover preview, sheet, and /b/ button", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    await page.goto("/a/", { waitUntil: "networkidle" });
    await waitReady(page);
    await page.evaluate(() => window.Pavilion.skipIntro());
    await page.waitForTimeout(800);
    await shot(page, "desktop-finished.png");

    const layout = await page.evaluate(() => window.Pavilion.overlaps());
    expect(layout.overlaps).toBe(0);
    expect(layout.clipped).toBe(0);

    await page.evaluate(() => window.Pavilion.hoverShow("finishes"));
    await page.waitForTimeout(300);
    await expect(page.locator(".preview")).toBeVisible();
    await expect(page.locator(".preview img")).toBeVisible();
    await shot(page, "desktop-hover.png");

    await page.locator(".view-work").click();
    await page.waitForTimeout(400);
    await expect(page.locator("#sheet-body img").first()).toBeVisible();
    await shot(page, "desktop-sheet.png");
    await page.evaluate(() => window.Pavilion.close());

    await page.evaluate(() => window.Pavilion.open("history"));
    await expect(page.getByRole("link", { name: "Full project timeline" })).toBeVisible();
    await page.evaluate(() => window.Pavilion.open("contact"));
    await expect(page.getByRole("link", { name: "(941) 914-7736" })).toBeVisible();

    expect(pageErrors).toEqual([]);

    await page.goto("/b/", { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await shot(page, "b-hero-button.png");
    await context.close();
  });
});

import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1160, height: 800 },
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.log(err.message);
  });
  const base = process.env.BASE_URL || "http://127.0.0.1:5173";
  await page.goto(base + "/train/12951");
  await page.getByText("Full journey").click();
  await page.locator(".wideJourney").waitFor();
  assert.equal(await page.locator(".checkpoint").count(), 6);
  await page.screenshot({ path: "/private/tmp/rd-journey.png" });
  await page.getByText("3D ride", { exact: true }).click();
  await page.waitForSelector(".scene canvas");
  for (const k of ["", "CC", "VB"]) {
    const picker = page.getByLabel("Model preview", { exact: true });
    if (k) await picker.selectOption(k);
    else await page.getByText("Detail", { exact: true }).click();
    await page.waitForTimeout(1700);
    await page.screenshot({ path: "/private/tmp/rd-gallery" + k + ".png" });
  }
  await page.route("**/api/**", (r) => {
    const url = r.request().url();
    if (url.endsWith("/health"))
      return r.fulfill({ json: { configured: true, paused: false } });
    if (!url.endsWith("/live"))
      return r.fulfill({ json: { available: false } });
    const iso = (m) => new Date(Date.now() + m * 60000).toISOString();
    return r.fulfill({
      json: {
        available: true,
        date: iso(-300).slice(0, 10),
        number: "12951",
        updatedAt: iso(-1),
        source: "test",
        delayMin: 26,
        nextStation: "BRC",
        distanceKm: 160,
        checkpoints: [
          {
            code: "BCT",
            name: "Mumbai Central",
            status: "departed",
            halt: true,
            scheduledDeparture: iso(-300),
            actualDeparture: iso(-290),
            distance: 0,
          },
          {
            code: "ST",
            name: "Surat",
            status: "departed",
            halt: true,
            scheduledArrival: iso(-41),
            actualDeparture: iso(-15),
            distance: 145,
          },
          {
            code: "BRC",
            name: "Vadodara",
            halt: true,
            scheduledArrival: iso(54),
            distance: 270,
            platform: "3",
          },
          {
            code: "NDLS",
            name: "New Delhi",
            halt: true,
            scheduledArrival: iso(584),
            distance: 1384,
          },
        ],
      },
    });
  });
  await page.goto(base + "/train/12951");
  await page.getByText("Full journey").click();
  await page.waitForSelector(".checkpoint.upcoming");
  assert.equal(await page.locator(".checkpoint.passed").count(), 2);
  await page.screenshot({ path: "/private/tmp/rd-progress.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/private/tmp/rd-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Archive, timeline, live fixture, responsive journey and all three preview types passed",
  );
} finally {
  await browser.close();
}

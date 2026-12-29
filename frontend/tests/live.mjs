import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.clock.install();
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { configured: true, paused: false } }),
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let count = 0;
  const timestamp = new Date().toISOString();
  await page.route("**/api/trains/*/live*", (route) => {
    count++;
    return route.fulfill({
      json: {
        number: "12951",
        available: true,
        date: timestamp.slice(0, 10),
        updatedAt: timestamp,
        source: "test feed",
        speedKmh: count === 1 ? 55 : 72,
        coordinates: [72.815, 18.97],
      },
    });
  });
  await page.goto(
    (process.env.BASE_URL || "http://127.0.0.1:5173") + "/train/12951",
  );
  await page.waitForSelector("text=55 km/h");
  assert.equal(count, 1);
  await page.clock.fastForward(61000);
  await page.waitForSelector("text=72 km/h");
  assert.equal(count, 2);
  await page.clock.fastForward(310000);
  await page.waitForSelector("text=No recent report available");
  assert.equal(await page.getByText("72 km/h").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Current service auto-refresh and expiry passed");
} finally {
  await browser.close();
}

import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1160, height: 750 },
    permissions: ["geolocation"],
    geolocation: { latitude: 18.969, longitude: 72.819 },
  });
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { configured: true, paused: false } }),
  );
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 350));
  });
  page.on("dialog", (dialog) => dialog.accept());
  page.setDefaultTimeout(25000);
  await page.goto("http://127.0.0.1:5173/ride/12951");
  await page.getByText("3D map", { exact: true }).click();

  await page.waitForSelector(".geoHUD");
  await page.waitForTimeout(6500);
  assert.ok((await page.locator(".geoScene").boundingBox()).height > 600);
  await page.screenshot({ path: "/private/tmp/geomap.png" });
  console.log(await page.locator(".geoHUD").innerText());
  await page.route("**/api/trains/*/live*", (r) =>
    r.fulfill({
      json: {
        available: true,
        number: "12951",
        date: "2026-12-28",
        coordinates: [72.819, 18.969],
        updatedAt: new Date().toISOString(),
        source: "Test",
      },
    }),
  );
  await page.getByText("Check train").click();
  await page.waitForSelector("text=Test · reported coordinates");
  await page.getByText("On board", { exact: true }).click();
  await page.waitForSelector("text=Your device");
  await page.getByText("Stop GPS", { exact: true }).click();
  await page.getByText("Front", { exact: true }).click();
  await page.waitForSelector(".scene canvas");
  await page.waitForTimeout(2500);
  await page.screenshot({ path: "/private/tmp/newtrain.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

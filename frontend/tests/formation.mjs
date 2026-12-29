import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1260, height: 790 },
  });
  page.setDefaultTimeout(30000);
  await page.route("**/api/health", (r) =>
    r.fulfill({ json: { configured: true, paused: false } }),
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const codes = "ENG-LPR-H1-A1-B1-B2-M1-S1-C1-PC-LPR".split("-");
  let available = true;
  await page.route("**/api/trains/*/live*", (route) =>
    route.fulfill({
      json: available
        ? {
            number: "12951",
            date: "2026-12-28",
            source: "test",
            available: true,
            updatedAt: new Date().toISOString(),
            formation: codes.map((code) => ({ code })),
          }
        : { available: false, reason: "no-report" },
    }),
  );
  await page.goto(
    (process.env.BASE_URL || "http://127.0.0.1:5173") + "/train/12951",
  );
  await page.locator(".coachList summary").click();
  assert.equal(await page.locator(".coachList div").count(), 11);
  await page.getByText("3D ride", { exact: true }).click();
  await page.waitForSelector(".scene canvas");
  const select = page.getByLabel("Inspect coach");
  assert.equal(await select.locator("option").count(), 11);
  for (const index of [3, 7, 8, 10]) {
    await select.selectOption(String(index));
    await page.waitForSelector('.cameras .on:text-is("Side")');
    await page.waitForTimeout(550);
    await page.screenshot({ path: "/private/tmp/coach" + index + ".png" });
  }
  await page.getByLabel("Exit ride").click();
  available = false;
  await page.getByText("Check running status").click();
  await page.getByText("Formation unavailable", { exact: true }).waitFor();
  await page.getByText("3D ride", { exact: true }).click();
  await page.waitForSelector(".missingFormation");
  assert.equal(await select.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "10 coaches plus engine, four focus switches, missing formation passed",
  );
} finally {
  await browser.close();
}

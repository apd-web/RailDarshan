import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.goto("http://127.0.0.1:4173/train/12951");
  await page.getByLabel("Save train", { exact: true }).click();
  await page.getByLabel("Saved trains").click();
  await page.locator(".row").first().click();
  await page.locator(".stop").first().click();
  await page.waitForSelector("select");
  await page.locator("select").selectOption("NDLS");
  await page.waitForSelector(".row");
  assert.match(await page.locator("aside").innerText(), /12951/);
  assert.deepEqual(errors, []);
  console.log(
    "Offline journey, saved trains, station board and direct route passed",
  );
} finally {
  await browser.close();
}

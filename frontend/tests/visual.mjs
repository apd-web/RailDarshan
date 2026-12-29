import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1120, height: 700 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  page.setDefaultTimeout(18000);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:5173") + "/map");
  const clock = page.locator(".time b");
  async function ticking(el) {
    const before = await el.innerText();
    await page.waitForTimeout(2200);
    const after = await el.innerText();
    console.log(before, after);
    assert.notEqual(before, after);
  }
  await ticking(clock);
  const replay = page.getByRole("slider", { name: "History" });
  assert.equal(await replay.inputValue(), "0");
  await replay.focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByText("recorded positions", { exact: true }).waitFor();
  await page.getByText("Return to live", { exact: true }).click();
  assert.equal(await replay.inputValue(), "0");
  await page.goto(
    (process.env.BASE_URL || "http://127.0.0.1:5173") + "/ride/12951",
  );
  await page.waitForSelector(".scene canvas");
  await ticking(page.locator(".ridebar time"));
  await page.screenshot({ path: "/private/tmp/front.png" });
  await page.getByRole("button", { name: "Side", exact: true }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/private/tmp/side.png" });
  await page.getByRole("button", { name: "Front", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/private/tmp/portrait.png" });
  await page.getByLabel("Exit ride").click();
  await page.setViewportSize({ width: 960, height: 600 });
  await page.clock.setFixedTime(new Date("2026-12-28T22:00:00+05:30"));
  await page.goto(
    (process.env.BASE_URL || "http://127.0.0.1:5173") + "/ride/12951",
  );
  await page.waitForSelector(".scene canvas");
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "/private/tmp/railnight.png" });
  for (const name of [
    "Chase",
    "Aerial",
    "Driver",
    "Orbit",
    "Trackside",
    "Window",
    "Cinema",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForSelector('.cameras .on:text-is("' + name + '")');
  }
  await page.getByLabel("Exit ride").click();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

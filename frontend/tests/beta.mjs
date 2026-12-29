import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const base = process.env.BASE_URL || "http://127.0.0.1:5173";
  const p = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const health = await (await p.request.get(base + "/api/health")).json();
  assert.ok(health.paused);
  await p.goto(base);
  const search = p.getByLabel("Search trains and stations");
  await search.fill("mumbai to delhi");
  await search.press("Enter");
  await p.locator(".direct button").first().waitFor();
  await p.goto(base);
  await search.fill("12951");
  await search.press("Enter");
  await p.waitForURL("**/train/12951");
  await p.getByText("Full journey").click();
  await p.locator(".wideJourney").waitFor();
  await p.goto(base + "/map");
  assert.equal(await p.locator(".playback").count(), 0);
  await p.getByText("Simulate", { exact: true }).click();
  await p.waitForFunction(
    () => parseInt(document.querySelector(".summary h1")?.innerText) > 0,
  );
  await p.getByLabel("Pause", { exact: true }).click();
  await p.getByLabel("Simulation date").fill("2026-12-24");
  await p.getByLabel("Play", { exact: true }).click();
  await p.getByText("Reports", { exact: true }).click();
  await p.getByText("recent positions", { exact: true }).waitFor();
  await p.goto(base + "/passport");
  await p.getByText("Sign in with Google").waitFor();
  await p.goto(base + "/pricing");
  await p.getByText("Join team waitlist").click();
  await p.getByLabel("Email address").fill("test@example.org");
  await p.getByRole("checkbox").check();
  await p.route("**/api/v1/waitlist", (r) =>
    r.fulfill({ json: { joined: true } }),
  );
  await p.getByText("Join waitlist", { exact: true }).click();
  await p.getByText("You’re on the team waitlist.").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/pricing", "/nearby", "/passport"]) {
    await p.goto(base + path);
    await p.locator(".dash").waitFor();
    assert.ok(
      await p
        .locator(".dash")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      path,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Dashboard, route search, journey, simulation, passport gate, waitlist form and mobile widths passed",
  );
} finally {
  await browser.close();
}

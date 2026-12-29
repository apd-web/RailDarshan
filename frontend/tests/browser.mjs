import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1320, height: 850 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  p.setDefaultTimeout(8000);
  await p.goto((process.env.BASE_URL || "http://127.0.0.1:5173") + "/map");
  await p.waitForSelector("canvas");
  await p.waitForTimeout(1400);
  await p.screenshot({ path: "/private/tmp/rail.png" });
  await p.locator(".search input").fill("12951");
  await p.keyboard.press("Enter");
  if (await p.getByText("Check running status").isEnabled())
    await p.getByText("Check running status").click();
  await p.waitForTimeout(350);
  console.log((await p.locator("aside").innerText()).slice(0, 340));
  await p.getByText("3D ride").click();
  await p.waitForSelector(".scene canvas");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: "/private/tmp/ride.png" });
  await p.getByLabel("Exit ride").click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.screenshot({ path: "/private/tmp/phone.png" });
} finally {
  await b.close();
}

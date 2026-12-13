const { chromium } = require("playwright");
const assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (e) => {
    if (!e.ok() && e.status() !== 304) errors.push(e.url());
  });
  await p.goto("http://127.0.0.1:8172/");
  await p.click("#tour");
  await p.waitForTimeout(3300);
  assert.equal(await p.locator("#year").textContent(), "1622");
  await p.click("#play");
  assert.equal(
    await p.locator("#play").getAttribute("title"),
    "Continuar viaje",
  );
  await p.click("#play");
  await p.waitForFunction(
    () => document.querySelector("#year").textContent === "1656",
  );
  await p.waitForTimeout(1300);
  await p.screenshot({ path: "/tmp/texeira.jpg" });
  await p.click("#explore");
  await p.click("#search");
  await p.fill("input[type=search]", "Gran via de hortaleza");
  await p.locator("#matches button").first().click();
  await p.waitForTimeout(1300);
  await p.locator("#ticks button").last().click();
  await p.waitForTimeout(3000);
  await p.screenshot({ path: "/tmp/outer.jpg" });
  await b.close();
  console.log(errors);
  assert.equal(errors.length, 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

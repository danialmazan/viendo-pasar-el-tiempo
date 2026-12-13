const { chromium } = require("playwright");
const assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  for (let fallback of [false, true]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    if (fallback)
      await p.addInitScript(() => {
        let fn = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (name, ...args) {
          if (name === "webgl2") return null;
          return fn.call(this, name, ...args);
        };
      });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:8172/");
    await p.waitForTimeout(3000);
    await p.screenshot({ path: "/tmp/result" + fallback + ".jpg" });
    await p.click("#explore");
    if (!fallback) {
      for (let x = 650; x < 1100; x += 27) {
        await p.mouse.click(x, 320);
        await p.waitForTimeout(100);
        if ((await p.locator("#notice").textContent()).includes("Catastro"))
          break;
      }
      console.log(await p.locator("#notice").textContent());
      assert.match(await p.locator("#notice").textContent(), /Catastro/);
    }
    await p.click("#portal");
    await p.waitForTimeout(900);
    await p.mouse.move(640, 368);
    await p.mouse.down();
    await p.mouse.move(780, 460, { steps: 10 });
    await p.mouse.up();
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/lens" + fallback + ".jpg" });
    await p.click("#closeCompare");
    await p.click("#play");
    await p.waitForTimeout(1800);
    await p.click("#play");
    console.log(fallback, await p.locator("#year").textContent());
    await p.close();
  }
  await b.close();
  console.log(errors);
  assert.equal(errors.length, 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

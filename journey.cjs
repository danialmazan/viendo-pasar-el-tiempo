const { chromium } = require("playwright");
const assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  for (const width of [1280, 390]) {
    const p = await b.newPage({
      viewport: { width, height: 820 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (e) => {
      if (!e.ok() && e.status() !== 304) errors.push([e.status(), e.url()]);
    });
    await p.goto("http://127.0.0.1:8172/");
    const shot = async (n) => {
      await p.waitForTimeout(650);
      await p.screenshot({ path: "/tmp/" + n + width + ".jpg", quality: 90 });
    };
    await p.waitForTimeout(2000);
    await p.click("#lang");
    await p.click("#info");
    await p.click("#dismiss");
    await p.click("#explore");
    await p.click("#resume");
    const chapter = () => p.locator("#kicker").textContent();
    assert.match(await chapter(), /01 \/ 07/);
    let anchor;
    for (let j = 0; j < 7; j++) {
      if (j) await p.click("#tour");
      await p.waitForTimeout(400);
      const positions = await p.evaluate(() =>
        ["#kicker", "h1", "#intro", "#tour", "#explore", "#year"].map((sel) => {
          const { x, y } = document.querySelector(sel).getBoundingClientRect();
          return [x, y];
        }),
      );
      anchor ??= positions;
      assert.deepEqual(positions, anchor);
      if (j === 2) {
        await p.mouse.click(width * 0.58, 210);
        await p.click("#plus");
        assert.match(await chapter(), /03 \/ 07/);
        await p.click("#explore");
        await p.click("#resume");
        assert.match(await chapter(), /03 \/ 07/);
        assert.equal(await p.isVisible("#exitStep"), width === 390);
        assert.equal(await p.isVisible("#tools"), width !== 390);
        if (width === 390) await p.click("#exitStep");
        await p.click("#dim");
        await p.waitForTimeout(300);
        assert.equal(await p.locator("#year").textContent(), "2026");
        await p.click("#resume");
        assert.match(await chapter(), /03 \/ 07/);
      }
      if ([2, 4, 6].includes(j)) await shot("guide" + j);
    }
    await p.click("#mode");
    await shot("split");
    await p.click("#closeCompare");
    await p.click("#search");
    await p.fill("input[type=search]", "Gran Vía 1");
    await p.getByText("CL GRAN VIA 1", { exact: true }).click();
    await shot("address");
    await p.click("#layers");
    assert.equal(await p.locator("#directory button").count(), 57);
    await p
      .locator("#directory button")
      .filter({ hasText: "Gran Vía" })
      .click();
    await shot("place");
    await p.click("#then");
    assert.equal(await p.locator("#past").inputValue(), "1877");
    await p.click("#closeCompare");
    assert(await p.isHidden("#restart"));
    assert(await p.isHidden("#forget"));
    await p.click("#resume");
    await p.click("#tour");
    await p.click("#explore");
    await p.click("#restart");
    assert.match(await chapter(), /01 \/ 07/);
    await p.click("#home");
    await p.click("#explore");
    await p.click("#play");
    await p.waitForTimeout(650);
    assert.equal(await p.locator("#dim").getAttribute("aria-pressed"), "false");
    await p.click("#play");
    for (let i = 0; i < 11; i++) {
      await p
        .locator("#ticks button")
        .nth(i)
        .evaluate((e) => e.click());
      await p.waitForTimeout(200);
    }
    await p.waitForTimeout(900);
    assert.equal(await p.locator("#year").textContent(), "2026");
    await p.close();
  }
  await b.close();
  console.log(errors);
  assert.equal(errors.length, 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  for (const [width, height] of [
    [1280, 820],
    [390, 844],
    [320, 568],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 600));
    });
    p.on("response", (e) => {
      if (e.status() >= 400) errors.push(e.url());
    });
    await p.goto("http://127.0.0.1:8172/");
    const shot = async (n) => {
      await p.waitForTimeout(800);
      await p.screenshot({ path: "/tmp/m" + n + width + ".jpg", quality: 90 });
    };
    await p.waitForTimeout(1400);
    await shot("home");
    if (width === 1280) {
      await p.click("#explore");
      const pin = p.locator('#labels button[title="Puerta del Sol"]');
      const pos = await pin.boundingBox();
      await pin.hover();
      await p.mouse.wheel(0, -110);
      await p.waitForTimeout(500);
      assert.notEqual((await pin.boundingBox()).x, pos.x);
      await pin.click();
      await p.waitForTimeout(500);
      await p.click("#then");
      await p.selectOption("#past", "1957");
      await p.waitForTimeout(1200);
      await shot("sol");
      await p.click("#home");
      await p.waitForTimeout(400);
    }
    await p.click("#dim");
    await shot("day");
    await p.fill("#hour", "22");
    await shot("night");
    await p.click("#ages");
    await shot("age");
    await p.click("#heights");
    await p.click("#orbit");
    await p.waitForTimeout(350);
    await p.click("#orbit");
    await p.click("#resume");
    for (let j = 1; j <= 6; j++) {
      await p.click("#tour");
      await p.waitForTimeout(170);
      if (j === 4) {
        await shot("stadium");
        await p.click("#explore");
        await shot("left");
        await p.click("#forget");
        assert(await p.isHidden("#restart"));
        await p.click("#resume");
        for (let i = 0; i < 4; i++) await p.click("#tour");
      }
    }
    await shot("end");
    await p.click("#explore");
    assert(await p.isHidden("#restart"));
    assert(await p.isHidden("#forget"));
    await p.click("#layers");
    await p.uncheck("#names");
    await p.check("#names");
    await p.selectOption("#district", "Barajas");
    await shot("list");
    await p
      .locator("#directory")
      .getByText("Barajas T4", { exact: false })
      .first()
      .click();
    await shot("t4");
    await p.click("#then");
    await shot("then");
    await p.click("#closeCompare");
    const r = await p.locator("#time").boundingBox();
    await p.mouse.move(r.x + 8, r.y + 20);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.723, r.y + 20, { steps: 5 });
    await p.mouse.up();
    await p.waitForTimeout(300);
    console.log(
      width,
      await p.locator("#time").inputValue(),
      await p.locator("#year").textContent(),
    );
    assert.equal(await p.locator("#time").inputValue(), "7");
    await p.close();
  }
  await b.close();
  console.log(errors);
  assert.equal(errors.length, 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

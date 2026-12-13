const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const [width, height] of [
      [1280, 820],
      [390, 844],
      [320, 568],
      [740, 800],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width < 500,
        reducedMotion: width === 1280 ? "no-preference" : "reduce",
      });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      await page.goto("http://127.0.0.1:8172/");
      const find = (id) => page.locator("#" + id),
        click = (id) => find(id).click(),
        wait = (ms) => page.waitForTimeout(ms),
        angle = () =>
          find("north").evaluate((el) => parseFloat(el.style.rotate)),
        active = (id) => find(id).getAttribute("aria-pressed");
      await page.evaluate(() => document.fonts.ready);
      if (width === 1280) {
        const box = await find("home").boundingBox();
        for (const target of ["#sun", ".masthead"]) {
          await page.hover(target);
          await page.waitForFunction(
            () =>
              getComputedStyle(
                document.querySelector(".masthead span:last-child"),
              ).opacity === "1",
          );
          assert.deepEqual(await find("home").boundingBox(), box);
          await find("home").screenshot({ path: "/tmp/title.png" });
          await page.mouse.move(640, 450);
          await page.waitForFunction(
            () =>
              getComputedStyle(
                document.querySelector(".masthead span:last-child"),
              ).opacity === "0",
          );
        }
      }
      await click("dim");
      await wait(width === 1280 ? 1500 : 450);
      const start = await angle();
      if (width < 500) await find("turnRight").tap();
      else await click("turnRight");
      await wait(250);
      assert(Math.abs((await angle()) - start - Math.PI / 12) < 0.001);
      await find("turnLeft").hover();
      await page.mouse.down();
      await wait(760);
      await page.mouse.up();
      await wait(200);
      const stopped = await angle();
      assert(stopped < start - 0.1);
      await wait(180);
      assert.equal(stopped, await angle());
      await click("orbit");
      await click("sunPlay");
      const before = await find("hourText").innerText();
      await wait(750);
      assert.notEqual(before, await find("hourText").innerText());
      assert.notEqual(stopped, await angle());
      assert.equal(await active("orbit"), "true");
      const colors = await find("orbit").evaluate((el) => [
        getComputedStyle(el).color,
        getComputedStyle(el).backgroundColor,
      ]);
      assert.notEqual(...colors);
      await page.screenshot({ path: "/tmp/motion" + width + ".jpg" });
      await click("turnLeft");
      assert.equal(await active("orbit"), "false");
      assert.equal(await active("sunPlay"), "true");
      await find("hour").fill("22");
      assert.equal(await active("sunPlay"), "false");
      await click("lang");
      const overflow = await find("studio").evaluate(
        (el) => el.scrollWidth - el.clientWidth,
      );
      console.log(width, colors, overflow, errors);
      assert.equal(overflow, 0);
      await click("sunPlay");
      await click("ages");
      assert.equal(await active("sunPlay"), "false");
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();

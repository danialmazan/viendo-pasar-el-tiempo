const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [];
  try {
    const ctx = await browser.newContext({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e);
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(14000);
    const home = "http://127.0.0.1:8172/",
      click = async (k) => {
        if (["camera", "watch"].includes(k) && (await p.isHidden("#" + k)))
          await p.click("#more");
        await p.click("#" + k);
      },
      shot = async (n) => {
        await p.waitForTimeout(500);
        await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 92 });
      };
    await p.goto(home);
    await p.waitForTimeout(1200);
    if (process.argv.includes("search")) {
      await p.setViewportSize({ width: 320, height: 568 });
      await click("lang");
      await click("camera");
      await click("findCard");
      await p.fill("#cardSearch input", "Barajas T4");
      await shot("search320");
      await p.click("#cardMatches button");
      await p.locator("#print").waitFor({ state: "visible" });
      assert.equal(await p.inputValue("#edition"), "1999");
      await shot("airport");
      await p.selectOption("#edition", "1622");
      await p.waitForFunction(() =>
        document.querySelector("#loadingCard").textContent.includes("coverage"),
      );
      assert(await p.isDisabled("#link"));
      await click("findCard");
      await p.fill("#cardSearch input", "Gran Vía 1");
      await p.click("#cardMatches button");
      await p.locator("#print").waitFor({ state: "visible" });
      await shot("street");
      await click("link");
      const url = await p.evaluate(() => navigator.clipboard.readText());
      assert(url.endsWith("l=en"));
      console.log(url);
      await p.goto(home + "?reload" + new URL(url).hash);
      await p.locator("#print").waitFor({ state: "visible" });
      assert.equal(await p.innerText("#postTitle"), "Postcards through time");
      await click("visit");
      await click("home");
      await click("watch");
      await shot("english");
      await click("exitFilm");
      assert.deepEqual(errors, []);
      return;
    }
    if (process.argv.includes("film")) {
      const start = Date.now();
      await click("watch");
      await p.waitForFunction(
        () => document.querySelector("#reel").value === "60",
        null,
        { timeout: 85000 },
      );
      console.log("duration", Date.now() - start);
      await shot("finish");
      await click("toggleFilm");
      await p.waitForTimeout(600);
      assert(+(await p.inputValue("#reel")) < 4);
      await p.keyboard.press("Escape");
      assert(await p.isVisible("#watch"));
      assert.deepEqual(errors, []);
      return;
    }
    for (const [width, height] of [
      [1280, 820],
      [390, 844],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height });
      await shot("start" + width);
      await click("camera");
      await p.locator("#print").waitFor({ state: "visible" });
      await p.selectOption("#edition", "1957");
      await p.locator("#print").waitFor({ state: "visible" });
      await p.fill("#caption", "Puerta del Sol · Madrid");
      await shot("card" + width);
      const download = p.waitForEvent("download");
      await click("save");
      await (await download).saveAs("/tmp/postal" + width + ".png");
      await click("link");
      const url = await p.evaluate(() => navigator.clipboard.readText());
      console.log(width, url);
      assert(url.includes("#postal?"));
      await p.goto(home + "?test=" + width + new URL(url).hash);
      await p.locator("#print").waitFor({ state: "visible" });
      assert.equal(await p.inputValue("#caption"), "Puerta del Sol · Madrid");
      await click("visit");
      await shot("visit" + width);
      assert.equal(await p.inputValue("#past"), "1957");
      await click("camera");
      await click("closeCard");
      await click("home");
      await click("watch");
      await p.waitForTimeout(800);
      await click("toggleFilm");
      for (const t of ["3", "25", "55"]) {
        await p.fill("#reel", t);
        await shot("film" + t + "-" + width);
      }
      await click("exitFilm");
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
})();

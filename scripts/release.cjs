// Exercise the packaged files under the public URL, entirely through local routing.
// No DNS lookup, analytics delivery or production write is needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const root = "https://danielalmazan.com/viendo-pasar-el-tiempo/";
const beacon = "https://static.cloudflareinsights.com/beacon.min.js";
const runs = [];
async function view(browser, path = "", { optOut, blocked, duplicate } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    permissions: ["clipboard-write", "clipboard-read"],
    reducedMotion: "reduce",
  });
  const errors = [],
    seen = [];
  let mask = blocked;
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  if (optOut)
    await p.addInitScript(() =>
      localStorage.setItem("exclude_cf_analytics", "1"),
    );
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    seen.push(url);
    if (url === beacon)
      return route.fulfill({
        contentType: "application/javascript",
        body: "window.beaconLoaded=true",
      });
    if (!url.startsWith(root)) {
      errors.push("Unknown external URL " + url);
      return route.abort();
    }
    const key = url.slice(root.length).split("?")[0];
    if (mask?.test(key)) return route.abort("failed");
    const file =
      "site/" + (key.endsWith("/") || !key ? key + "index.html" : key);
    if (!fs.existsSync(file)) {
      errors.push(file);
      return route.fulfill({ status: 404 });
    }
    if (duplicate && file.endsWith("index.html"))
      return route.fulfill({
        contentType: "text/html",
        body: fs
          .readFileSync(file, "utf8")
          .replace(
            "<!-- Cloudflare Web Analytics -->",
            '<script src="' + beacon + '"></script>',
          ),
      });
    return route.fulfill({ path: file });
  });
  await p.goto(root + path);
  return {
    p,
    seen,
    unblock: () => (mask = null),
    finish: async () => {
      assert.deepEqual(errors, []);
      const count = seen.filter((url) => url === beacon).length;
      assert.equal(count, optOut || path.includes("#postal?") ? 0 : 1);
      assert.ok(seen.some((url) => url.includes("worker.js?v=")));
      runs.push({
        path: path.split("#")[0],
        optOut: !!optOut,
        duplicate: !!duplicate,
        beacons: count,
      });
      await ctx.close();
    },
  };
}
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const width of [390, 1360]) {
      const { p, seen, finish } = await view(b, "");
      await p.setViewportSize({ width, height: 844 });
      await p.click("#explore");
      await p.click("#dim");
      await p.click("#search");
      await p.fill("#results input", "Calle Maqueda 29");
      await p.waitForSelector("#matches [data-default]");
      const street = (year) => seen.filter(url => url.includes(year + "_street_"));
      assert.equal(street("").length, 0, "Opening must not fetch street tiles");
      const cell = (year) => p.waitForResponse(response =>
        response.ok() && response.url().includes(year + "_street_-5000_-3000.webp"));
      await Promise.all([cell(2025), p.click("#matches [data-default]")]);
      await Promise.all([cell(1978), p.click("#portal")]);
      // Choose a fresh layer while zoomed out so the cache cannot hide a request.
      for (let i = 0; i < (width < 700 ? 3 : 2); i++) {
        await p.click("#minus");
        await p.waitForTimeout(300);
      }
      await p.selectOption("#past", "1999");
      await p.waitForTimeout(500);
      assert.equal(street(1999).length, 0, "Overview fetched street tiles");
      await Promise.all([cell(1999), p.click("#plus")]);
      await Promise.all([cell(1957), p.selectOption("#past", "1957")]);
      console.log("Close zoom in Latina OK", width);
      await finish();
    }
    for (const path of ["", "en/"]) {
      const { p, seen, finish } = await view(b, path);
      const lang = path ? "en" : "es";
      assert.equal(await p.getAttribute("html", "lang"), lang);
      assert.equal(
        await p.getAttribute("link[rel=canonical]", "href"),
        root + path,
      );
      assert.equal(await p.locator("link[hreflang]").count(), 3);
      assert.equal(
        await p.getAttribute('meta[property="og:image"]', "content"),
        root + (path ? "social-en.jpg" : "social.jpg"),
      );
      await p.waitForFunction(() =>
        document.querySelector("#source").innerText.includes("3D"),
      );
      await p.click("#lang");
      assert.equal(p.url(), root + (path ? "" : "en/"));
      await p.click("#lang");
      assert.equal(p.url(), root + path);
      const compact = await p.evaluate(() => {
        const get = (id) => document.getElementById(id);
        const box = (id) => get(id).getBoundingClientRect();
        return {
          tools: ["layers", "dim", "portal"].map((id) =>
            get(id).innerText.trim(),
          ),
          search: get("search").innerText.trim(),
          circle: box("search").width === box("search").height,
          ordered:
            box("search").bottom < box("north").top &&
            box("minus").bottom < box("layers").top &&
            box("portal").bottom < box("more").top &&
            !box("watch").width &&
            !box("camera").width,
          idle: !get("portal").classList.contains("active"),
          timeline:
            box("year").right < box("play").left &&
            box("play").right < box("rail").left &&
            Math.abs(box("year").y - box("play").y) < 2 &&
            Math.abs(box("play").y - box("rail").y) < 2,
        };
      });
      assert.deepEqual(compact, {
        tools: ["", "3D", ""],
        search: "",
        circle: true,
        ordered: true,
        idle: true,
        timeline: true,
      });
      await p.tap("#more");
      for (const id of ["watch", "camera"]) {
        assert(await p.isVisible("#" + id + " svg"));
        assert(await p.isVisible("#" + id + " span"));
      }
      await p.tap("#more");
      assert(await p.isHidden("#watch"));
      await p.tap("#more");
      await p.tap("#layers");
      assert(await p.isHidden("#camera"));
      await p
        .locator("#directory button")
        .filter({ hasText: "Puerta del Sol" })
        .first()
        .tap();
      await p.waitForSelector("#place");
      for (const [width, height] of [
        [1280, 820],
        [720, 480],
        [568, 320],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForFunction(
          () =>
            !!document.querySelector("nav #tools") ===
            (innerWidth <= 680 || innerHeight <= 460),
        );
        const failures = await p.evaluate(() => {
          const ids = [
            "layers",
            "dim",
            "portal",
            ...(document.querySelector("nav #tools")
              ? ["more"]
              : ["watch", "camera"]),
            "north",
            "plus",
            "minus",
            "then",
          ];
          const blocked = ids.filter((id) => {
            const button = document.getElementById(id);
            const { x, y, width, height } = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(x + width / 2, y + height / 2),
            );
          });
          const mobile = innerWidth <= 680 || innerHeight <= 460;
          const axis = mobile ? "x" : "y";
          const positions = ["layers", "dim", "portal"].map(
            (id) => document.getElementById(id).getBoundingClientRect()[axis],
          );
          if (new Set(positions).size !== 1) blocked.push("tool alignment");
          return blocked;
        });
        assert.deepEqual(
          failures,
          [],
          "Selected place controls at " + width + " × " + height,
        );
      }
      await p.tap("#home");
      await p.click("#explore");
      await p.focus("#scene");
      await p.keyboard.press("ArrowRight");
      await p.click("#portal");
      // The portal is shown in the next animation frame.
      await p.waitForSelector("#lens[aria-valuenow]");
      await p.focus("#lens");
      const x = await p.getAttribute("#lens", "aria-valuenow");
      await p.keyboard.press("ArrowRight");
      await p.waitForFunction(
        (x) => document.querySelector("#lens").ariaValueNow !== x,
        x,
      );
      await p.tap("#more");
      await p.click("#camera");
      await p.waitForSelector("#print");
      await p.click("#findCard");
      await p.tap("#caption");
      assert(await p.isHidden("#cardSearch"));
      assert.equal(await p.getAttribute("#findCard", "aria-expanded"), "false");
      await p.click("#findCard");
      await p.fill(
        "#cardSearch input",
        "Carretera del Castillo de Viñuelas 6500",
      );
      await p.waitForSelector("#cardMatches button:disabled");
      assert.equal(await p.locator("#cardMatches [data-default]").count(), 0);
      await p.fill("#cardSearch input", "Plaza Mayor 1");
      await p.waitForSelector("#cardMatches [data-default]");
      await p.keyboard.press("Enter");
      assert.equal(await p.inputValue("#caption"), "PZ MAYOR 1");
      await p.waitForSelector("#print");
      await p.click("#link");
      const shared = await p.evaluate(() => navigator.clipboard.readText());
      assert.ok(shared.startsWith(root + path + "#postal?"));
      assert(!seen.some((u) => u.includes("MAYOR") || u.includes("#postal")));
      await finish();
      const card = await view(b, shared.slice(root.length));
      await card.p.waitForSelector("#print");
      assert.equal(await card.p.inputValue("#caption"), "PZ MAYOR 1");
      await card.finish();
      for (const config of [{ optOut: true }, { duplicate: true }]) {
        const test = await view(b, path, config);
        await test.p.waitForSelector("#tour");
        await test.finish();
      }
    }
    for (const [blocked, action, retry, done] of [
      [/^maps\.json/, null, "#notice:enabled", "#notice:empty"],
      [
        /^addresses\.json/,
        "#search",
        "#matches button:first-child",
        "#matches [data-default]",
      ],
      [/^quick\/mayor/, "#watch", "#retryFilm", "#line"],
      [/^quick\/sol1656/, "#camera", "#loadingCard button", "#print"],
      [/^city\/0_0\.bin/, null, "#notice:enabled", "#notice:empty"],
    ]) {
      const { p, unblock, finish } = await view(b, "", { blocked });
      if (action === "#watch" || action === "#camera") await p.tap("#more");
      if (action) await p.click(action);
      if (action === "#search") await p.fill("#results input", "Gran Vía,1");
      await p.waitForSelector(retry);
      if (action === "#watch") {
        assert.equal(await p.inputValue("#reel"), "0");
        assert.equal(await p.innerText("#line"), "");
      }
      unblock();
      await p.click(retry);
      await p.waitForSelector(done, {
        state: done.includes("empty") ? "attached" : "visible",
      });
      console.log("Retry succeeded", String(blocked));
      await finish();
    }
    const { p, seen, finish } = await view(b, "en/#minute");
    await p.waitForSelector("#line");
    await p.click("#toggleFilm");
    await p.fill("#reel", "55");
    await p.waitForFunction(() =>
      document.querySelector("#line").innerText.includes("Night falls"),
    );
    const tiles = seen.filter((x) => x.startsWith(root + "city/")).length;
    assert(tiles >= 30);
    await p.fill("#reel", "60");
    await p.click("#filmCard");
    await p.waitForSelector("#print");
    assert.equal(await p.inputValue("#caption"), "Puerta del Sol");
    assert.equal(await p.inputValue("#edition"), "1656");
    console.log("Cold seek and end card OK", tiles, "blocks");
    await finish();
    console.log(
      "Intercepted production URL tests passed",
      JSON.stringify(runs),
    );
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

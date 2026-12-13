// Run with npm start serving the exhibition. Compare the rendered gold marker
// and surrounding streets after touch drags, independently of DOM coordinates.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const session = await page.context().newCDPSession(page);
    const touch = (type, y) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y ? [{ x: 102, y }] : [],
      });
    await page.goto("http://127.0.0.1:8172/");
    await page.tap("#dim");
    await page.waitForFunction(() =>
      document.querySelector("#source").innerText.includes("3D"),
    );
    for (let i = 0; i < 3; i++) {
      await page.tap("#minus");
      await page.waitForTimeout(200);
    }
    await page.tap("#notice:enabled");
    await page.waitForFunction(() =>
      document.querySelector("#source").innerText.includes("3D"),
    );
    for (const mode of ["3D", "aerial"]) {
      if (mode === "aerial") {
        await page.tap("#leavePlace");
        await page.tap("#dim");
      }
      await page.tap("#layers");
      await page
        .locator("#directory button")
        .filter({ hasText: "Puente de Toledo" })
        .tap();
      await page.waitForSelector("#place");
      await page.waitForTimeout(1800);
      const capture = async (y) =>
        (
          await page.screenshot({
            clip: { x: 135, y: y - 25, width: 120, height: 78 },
          })
        ).toString("base64");
      const reference = await capture(422);
      for (let i = 0; i < 6; i++) {
        const direction = i % 2 ? 1 : -1;
        await touch("touchStart", 320);
        for (let step = 1; step <= 5; step++)
          await touch("touchMove", 320 + direction * step * 20);
        const after = await capture(i % 2 ? 422 : 322);
        await touch("touchEnd");
        const metrics = await page.evaluate(
          async (images) => {
            const [a, b] = await Promise.all(
              images.map(async (data) => {
                const img = new Image();
                img.src = "data:image/png;base64," + data;
                await img.decode();
                const ctx = new OffscreenCanvas(120, 78).getContext("2d");
                ctx.drawImage(img, 0, 0);
                return ctx.getImageData(0, 0, 120, 78).data;
              }),
            );
            // Compare street detail away from the pin, allowing for the vignette.
            let delta = 0,
              count = 0;
            for (let y = 0; y < 78; y++)
              for (let x = 0; x < 120; x++) {
                if (Math.abs(x - 60) < 15) continue;
                const j = (y * 120 + x) * 4;
                delta += Math.abs(a[j + 1] - b[j + 1]);
                count++;
              }
            const center = (25 * 120 + 60) * 4;
            return { error: delta / count, gold: b[center] - b[center + 2] };
          },
          [reference, after],
        );
        console.log(mode, i + 1, metrics);
        assert(metrics.gold > 60 && metrics.error < 12);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

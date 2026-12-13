const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", console.log);
  p.on("console", (m) => console.log(m.text().slice(0, 350)));
  await p.goto("http://127.0.0.1:8172/");
  const shot = async (n) => {
    await p.waitForTimeout(1400);
    await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 90 });
  };
  await p.waitForTimeout(3500);
  console.log(
    await p.evaluate(() => [
      performance
        .getEntriesByType("resource")
        .reduce((n, r) => n + r.transferSize, 0),
      document.querySelector("canvas").getContext("webgl2").getParameter(7937),
    ]),
  );
  for (const sel of ["#plus", "#portal", "#play"]) {
    console.log(
      sel,
      await p.evaluate(async (sel) => {
        let f = [],
          t = performance.now(),
          a = t;
        document.querySelector(sel).click();
        while (performance.now() - t < 1500) {
          await new Promise(requestAnimationFrame);
          const n = performance.now();
          f.push(Math.round(n - a));
          a = n;
        }
        return [
          f.length,
          f.sort((a, b) => a - b)[Math.floor(f.length / 2)],
          Math.max(...f),
        ];
      }, sel),
    );
    if (sel === "#portal") {
      await shot("portal");
      await p.click("#closeCompare");
      await p.click("#dim");
      await p.waitForTimeout(1250);
    }
  }
  await p.click("#play");
  await p.locator("#ticks button").nth(6).click();
  await p.waitForTimeout(1200);
  await shot("flight");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

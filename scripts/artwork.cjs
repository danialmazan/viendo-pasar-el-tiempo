// Run against the local build after npm start. Render the live map behind
// catalogue typography. Use the same georeferenced Sol pair as the PNG editor.
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const base = process.argv[2] || "http://127.0.0.1:8172/";
if (new URL(base).hostname !== "127.0.0.1") throw Error("Use a local build");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 2000, height: 1200 },
      deviceScaleFactor: 1,
    });
    await p.goto(base, { waitUntil: "networkidle" });
    if (!(await p.isVisible("#dim")))
      throw Error("WebGL2 required for the portfolio view");
    await p.click("#explore");
    await p.fill("#hour", "17.8");
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(1100);
    await p.addStyleTag({
      content: `
      body > :not(#scene,#cover) {display:none!important}
      #cover {position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;
        padding-left:6.5vw;background:linear-gradient(90deg,rgba(5,14,25,.99),rgba(7,18,31,.91) 16%,rgba(7,18,31,.72) 36%,rgba(7,18,31,.07) 76%),
        linear-gradient(0deg,#05101d80,transparent 35%,transparent 68%,#05101d52)}
      #cover img {width:8vw}
      #cover div {display:flex;align-items:center;gap:2vw;letter-spacing:.3vw;text-transform:uppercase;
        font:700 1.8vw Manrope;color:#ffcf88}
      #cover h1 {margin:2vw 0 0;font:500 10.1vw/.88 CG;letter-spacing:-.42vw;text-shadow:0 .2vw 1vw #06101a66}
      #cover i {font-weight:500;font-size:1.04em}
      #pair {display:flex;inset:0;position:absolute;isolation:isolate;justify-content:center;
        align-items:center;color:#fff7e9;flex-direction:column}
      #pair::after,#pair::before {content:"";position:absolute;inset:0 50% 0 0;z-index:-2;
        background:url(quick/sol1656.webp) center center/cover}
      #pair::after {inset:0 0 0 50%;background-image:url(quick/sol2025.webp);border-left:2px solid #ffcf88}
      #pair section {position:absolute;inset:0;z-index:-1;
        background:linear-gradient(0deg,#06111df2,transparent 26%,transparent 74%,#06111dbb),
        linear-gradient(0deg,transparent 18%,#091827ea 43%,#091827ee 57%,transparent 82%)}
      #pair img {width:7vw;filter:drop-shadow(0 1px 5px #06111d)}
      #pair h1 {font:500 8.6vw/1.05 CG;letter-spacing:-.32vw;margin:1.1vw 0 1.8vw;text-shadow:0 4px 18px #091827}
      #pair b {font:700 1.6vw Manrope;letter-spacing:.34vw;text-shadow:0 2px 6px #000;text-transform:uppercase}
      #pair footer {bottom:3.2vw;justify-content:space-between;font:600 4.2vw CG;letter-spacing:-.14vw}
      #pair small {font:600 1.5vw Manrope;letter-spacing:.08vw}
      body:has(#pair)>#pair {display:flex!important}
      body:has(#pair)>#cover,body:has(#pair)>#scene {display:none!important}
    `,
    });
    await p.evaluate(async () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div id="cover"><div><img src="alcala.svg">Madrid · 1622 — Hoy</div><h1>Viendo pasar<br><i>el tiempo</i></h1></div>',
      );
      await document.querySelector("#cover img").decode();
      await document.fonts.ready;
    });
    const city = await p.screenshot();
    const files = [];
    for (const [width, suffix, quality] of [
      [480, "-small", 0.85],
      [960, "", 0.82],
      [2000, "-lead", 0.76],
    ]) {
      const url = await p.evaluate(
        async ({ src, width, quality }) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = width;
          c.height = width * 0.6;
          const g = c.getContext("2d");
          g.imageSmoothingQuality = "high";
          g.drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL("image/webp", quality);
        },
        {
          src: "data:image/png;base64," + city.toString("base64"),
          width,
          quality,
        },
      );
      const data = Buffer.from(url.split(",")[1], "base64");
      const sha = createHash("sha256").update(data).digest("hex").slice(0, 12);
      const path =
        "assets/portfolio/viendo-pasar-el-tiempo" +
        suffix +
        "-" +
        sha +
        ".webp";
      writeFileSync("publication/" + path, data);
      files.push(path);
    }
    writeFileSync(
      "publication/catalogue-assets.json",
      JSON.stringify(files, null, 2) + "\n",
    );
    await p.setViewportSize({ width: 1200, height: 630 });
    await p.evaluate(async () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div id="pair"><section></section><img src="alcala.svg"><h1>Viendo pasar <i>el tiempo</i></h1><b>Puerta del Sol · Madrid</b><footer><span>1656</span><small>danielalmazan.com</small><span>2025</span></footer></div>',
      );
      await Promise.all(
        ["quick/sol1656.webp", "quick/sol2025.webp", "alcala.svg"].map(
          (src) => {
            let img = new Image();
            img.src = src;
            return img.decode();
          },
        ),
      );
      await document.fonts.ready;
    });
    for (const en of [false, true]) {
      if (en)
        await p.evaluate(
          () =>
            (document.querySelector("#pair h1").innerHTML =
              "Watching <i>time go by</i>"),
        );
      await p.screenshot({
        path: en ? "site/social-en.jpg" : "site/social.jpg",
        quality: 87,
      });
    }
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

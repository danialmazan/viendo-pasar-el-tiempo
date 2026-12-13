const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 1360, height: 840 } });
  p.on("pageerror", console.log);
  p.on("console", (m) => console.log(m.text().slice(0, 800)));
  await p.goto("http://127.0.0.1:8172/");
  const shot = async (n) => {
    await p.waitForTimeout(3000);
    await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 90 });
  };
  await shot("desk");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await shot("mob");
  await p.click("#tour");
  await shot("story");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

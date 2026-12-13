import { build } from "esbuild";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";

const root = "https://danielalmazan.com/viendo-pasar-el-tiempo/";
const template = readFileSync("scripts/index.html", "utf8");
const analytics = readFileSync("scripts/analytics.html", "utf8").trim();
const hash = createHash("sha256");
for (const path of [
  "package-lock.json",
  "site/style.css",
  "scripts/register.py",
  "scripts/registration-1927.csv",
  "scripts/registration-outer.csv",
  ...readdirSync("scripts")
    .filter((f) => /\.(m?js|html|json)$/.test(f))
    .sort()
    .map((f) => "scripts/" + f),
  ...readdirSync("site")
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => "site/" + f),
])
  hash.update(readFileSync(path));
const version = hash.digest("hex").slice(0, 12);
await build({
  entryPoints: ["scripts/app.js", "scripts/worker.js"],
  bundle: true,
  minify: true,
  outdir: "site",
  define: { __RELEASE__: JSON.stringify(version) },
});
mkdirSync("site/en", { recursive: true });
for (const lang of ["es", "en"]) {
  const en = lang === "en";
  const values = {
    lang,
    root,
    version,
    analytics,
    base: en ? "../" : "./",
    title: en
      ? "Watching time go by · Madrid"
      : "Viendo pasar el tiempo · Madrid",
    description: en
      ? "Explore four centuries of Madrid through historic maps, aerial photographs and a 3D city. Watch the one-minute film and make a postcard of your street."
      : "Recorre cuatro siglos de Madrid con planos históricos, fotografías aéreas y la ciudad en 3D. Mira la película de un minuto y crea una postal de tu calle.",
    canonical: root + (en ? "en/" : ""),
    locale: en ? "en_GB" : "es_ES",
    alternate: en ? "es_ES" : "en_GB",
    image: root + (en ? "social-en.jpg" : "social.jpg"),
    alt: en
      ? "Puerta del Sol on Texeira’s 1656 map of Madrid and in a 2025 aerial photograph."
      : "La Puerta del Sol en el plano de Texeira de 1656 y en la fotografía aérea de Madrid de 2025.",
    noscript: en
      ? "Enable JavaScript to explore Madrid."
      : "Activa JavaScript para explorar Madrid.",
  };
  const page = template.replace(/{{(\w+)}}/g, (_, key) => {
    if (!(key in values)) throw new Error("Missing template key " + key);
    return values[key];
  });
  writeFileSync(en ? "site/en/index.html" : "site/index.html", page);
}
console.log("Built ES and EN · " + version);

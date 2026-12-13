import { tilePlan, cancelObsolete } from "./render";
import { asset, tileURL } from "./assets";

const id = (k) => document.getElementById(k);
const paper = id("print"),
  ctx = paper.getContext("2d");
const gold = "#ffcf88",
  ink = "#162432";
const panel = 736;
const fixed = (n, d = 2) => Number(n.toFixed(d));
function available(year, view) {
  const {
    box: [l, b, r, t],
    dx,
    dy,
  } = tilePlan(year, view);
  const x = view.x + 440000 - dx,
    y = view.y + 4474000 - dy;
  return x >= l && x <= r && y >= b && y <= t;
}
async function photograph(year, view, active, signal, proof = false) {
  const { preview, wanted } = tilePlan(year, view);
  const photo = document.createElement("canvas");
  photo.width = photo.height = panel;
  const c = photo.getContext("2d", { willReadFrequently: true });
  c.translate(panel / 2, panel / 2);
  c.scale(panel / view.w, panel / view.w);
  c.rotate(view.a);
  c.translate(-view.x, view.y);
  c.imageSmoothingQuality = "high";
  const sol =
    view.x === 291 &&
    view.y === 257 &&
    view.w === 1000 &&
    view.a === 0 &&
    (year === 1656 || year === 2025);
  const overview = [...preview.slice(0, 3), "quick/" + preview[3]];
  const patches = wanted
    .slice(0, 16)
    .filter(
      ([, , d, key]) =>
        !(d === 1000 && key.includes("_detail_") && view.w >= 960),
    );
  // Keep the overview for uncovered edges. A central 2000 m tile already
  // exceeds the required print resolution at a 1 km crop.
  const layers = proof
    ? [overview]
    : sol
      ? [[-209, -243, 1000, "quick/sol" + year]]
      : [patches.length ? overview : preview, ...patches.reverse()];
  async function paint([x, y, size, key]) {
    if (!active()) return;
    const blob = await asset(tileURL(key), "blob", signal);
    const image = new Image();
    image.src = URL.createObjectURL(blob);
    try {
      await image.decode();
      c.drawImage(image, x, -y - size, size, size);
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }
  // Overlapping resolutions are painted in order, two adjacent tiles at a time.
  for (let i = 0; i < layers.length && active();) {
    const count = layers[i][2] === layers[i + 1]?.[2] ? 2 : 1;
    await Promise.all(layers.slice(i, i + count).map(paint));
    i += count;
  }
  if (!active()) return;
  const pixels = c.getImageData(0, 0, panel, panel).data;
  let covered = 0;
  for (let i = 3; i < pixels.length; i += 64) if (pixels[i] > 80) covered++;
  if (covered < ((panel * panel) / 16) * 0.15) return null;
  return photo;
}

function compose(images, view, t) {
  const { past, title } = view;
  ctx.fillStyle = "#faf2df";
  ctx.fillRect(0, 0, 1600, 1080);
  function text(label, x, y, font, color = ink, align = "left", max = 1500) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillText(label, x, y, max);
  }
  text(
    t(
      "P O S T A L E S   D E L   T I E M P O",
      "P O S T C A R D S   T H R O U G H   T I M E",
    ),
    52,
    52,
    "700 20px Manrope",
    "#86512e",
  );
  text(title || "Madrid", 48, 136, "italic 600 86px CG", ink, "left", 1220);
  ctx.save();
  ctx.translate(1469, 86);
  ctx.rotate(-0.16);
  ctx.strokeStyle = "#945230";
  ctx.lineWidth = 2;
  for (const r of [61, 67]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  text("MADRID", 0, -14, "800 20px Manrope", "#945230", "center");
  text(past + "—2025", 0, 16, "700 16px Manrope", "#945230", "center");
  text("✦", 0, 43, "20px serif", "#945230", "center");
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    ctx.moveTo(-168, j * 12 - 16);
    ctx.bezierCurveTo(-120, j * 12 - 40, -120, j * 12 + 4, -46, j * 12 - 12);
    ctx.stroke();
  }
  ctx.restore();
  images.forEach((photo, i) => {
    const x = 52 + i * 760;
    ctx.fillStyle = ink;
    ctx.fillRect(x, 172, panel, panel);
    ctx.drawImage(photo, x, 172);
    const shade = ctx.createLinearGradient(0, 710, 0, 908);
    shade.addColorStop(0, "#07142400");
    shade.addColorStop(1, "#071424ee");
    ctx.fillStyle = shade;
    ctx.fillRect(x, 710, panel, 198);
    text(
      i ? "2025" : String(past),
      x + 28,
      872,
      "500 90px CG",
      i ? "#fff7e9" : gold,
    );
  });
  text("Viendo pasar el tiempo", 52, 974, "italic 600 44px CG");
  text("danielalmazan.com", 1548, 972, "700 26px Manrope", ink, "right");
  ctx.fillStyle = "#b49876";
  ctx.fillRect(52, 996, 1496, 2);
  text(
    "Origen de los datos: Ayuntamiento de Madrid · Geoportal  ·  " +
      past +
      " / 2025  ·  " +
      t("Consulta 12.12.2026", "Accessed 12.12.2026"),
    52,
    1043,
    "500 22px Manrope",
  );
  text("Daniel Almazán", 1548, 1043, "600 22px Manrope", ink, "right");
}
export function postcards({
  maps,
  t,
  button,
  icon,
  visit,
  ready,
  retry,
  showMatches,
  loadAddresses,
  language,
}) {
  const modal = id("postcard"),
    caption = id("caption"),
    edition = id("edition");
  let view,
    images,
    controller,
    revision = 0;
  function link() {
    const data = new URLSearchParams({
      x: view.x,
      y: view.y,
      w: view.w,
      a: view.a,
      p: view.past,
      n: view.title,
      l: language(),
    });
    const url = new URL(language() === "en" ? "en/" : "./", document.baseURI);
    return url.href + "#postal?" + data;
  }
  function refresh() {
    id("url").hidden = true;
    id("feedback").textContent = "";
    view.title = caption.value.trim();
    if (images) {
      compose(images, view, t);
      paper.ariaLabel =
        (view.title || "Madrid") + " · " + view.past + " — 2025";
    }
  }
  async function develop() {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    const ticket = ++revision,
      active = () => ticket === revision && modal.open;
    images = null;
    view = { ...view, past: +edition.value };
    refresh();
    paper.style.visibility = "hidden";
    const loading = id("loadingCard");
    id("proof")?.remove();
    loading.classList.remove("proof");
    loading.hidden = false;
    loading.textContent = t(
      "Revelando la postal…",
      "Developing your postcard…",
    );
    for (const key of ["save", "link", "share", "visit"])
      id(key).disabled = true;
    try {
      const [initialized] = await Promise.all([
        ready(),
        document.fonts.load("italic 600 86px CG"),
        document.fonts.load("500 90px CG"),
        document.fonts.load("700 20px Manrope"),
      ]);
      if (!active()) return;
      if (!initialized) throw new Error("Missing archive index");
      if (!available(view.past, view) || !available(2025, view)) {
        loading.textContent = t(
          "Sin cobertura. Prueba otro año o mueve el mapa.",
          "No coverage. Try another year or move the map.",
        );
        return;
      }
      const pair = (proof) =>
        Promise.all(
          [view.past, 2025].map((year) =>
            photograph(year, view, active, signal, proof),
          ),
        );
      const preview = await pair(true).catch(() => null);
      if (!active()) return;
      if (preview?.every(Boolean)) {
        compose(preview, view, t);
        const proof = paper.cloneNode();
        proof.id = "proof";
        proof.setAttribute("aria-hidden", "true");
        proof.style.visibility = "visible";
        proof.getContext("2d").drawImage(paper, 0, 0);
        paper.after(proof);
        loading.classList.add("proof");
      }
      const result = await pair(false);
      if (!active()) return;
      id("proof")?.remove();
      loading.classList.remove("proof");
      if (!result.every(Boolean)) {
        loading.textContent = t(
          "Falta imagen en esta zona. Elige otro año.",
          "Missing imagery here. Choose another year.",
        );
        return;
      }
      images = result;
      refresh();
      paper.style.visibility = "visible";
      loading.hidden = true;
      for (const key of ["save", "link", "share", "visit"])
        id(key).disabled = false;
    } catch (error) {
      if (!active()) return;
      id("proof")?.remove();
      loading.classList.remove("proof");
      loading.textContent = t(
        "Error al cargar las imágenes.",
        "Could not load the images.",
      );
      const again = document.createElement("button");
      again.textContent = t("Reintentar", "Retry");
      again.onclick = () => {
        retry();
        develop();
      };
      loading.append(again);
    }
  }
  const search = id("cardSearch"),
    query = search.querySelector("input");
  function showSearch(visible) {
    search.hidden = !visible;
    id("findCard").setAttribute("aria-expanded", String(visible));
  }
  function closeOutside(event) {
    if (
      search.hidden ||
      search.contains(event.target) ||
      id("findCard").contains(event.target)
    )
      return;
    showSearch(false);
  }
  modal.addEventListener("pointerdown", closeOutside);
  modal.addEventListener("click", closeOutside);
  modal.addEventListener("focusin", closeOutside);
  function choose(p) {
    showSearch(false);
    const [, x, y, past] = p;
    const central = Math.max(Math.abs(x - 1000), Math.abs(y - 1000)) < 4500;
    view = { x, y, w: past ? 1000 : 650, a: 0, t: 0, aspect: 1 };
    edition.value = past || (central ? 1927 : 1978);
    caption.value = p[0].slice(0, 46);
    id("findCard").focus();
    develop();
  }
  function matches() {
    showMatches(id("cardMatches"), query.value, choose);
  }
  query.oninput = matches;
  query.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      id("cardMatches").querySelector("button[data-default]")?.click();
    }
  };
  modal.addEventListener("cancel", (e) => {
    if (!search.hidden) {
      e.preventDefault();
      showSearch(false);
      id("findCard").focus();
    }
  });
  id("findCard").onclick = async () => {
    showSearch(search.hidden);
    if (search.hidden) return;
    query.value = "";
    query.focus();
    matches();
    await loadAddresses();
    if (!search.hidden) matches();
  };
  function open(data) {
    cancelObsolete(true);
    id("cardNote").textContent = t(
      "Vista cenital. El vuelo es de 2025 y el modelo 3D de 2026. Quien reciba el enlace verá el título y la ubicación exacta. Para enviar la imagen, descarga el PNG.",
      "Overhead view. The flight is from 2025 and the 3D model from 2026. Anyone with the link can see the title and exact location. Download the PNG to send the image.",
    );
    id("url").ariaLabel = t("Enlace de la postal", "Postcard link");
    showSearch(false);
    query.placeholder = t(
      "Lugar o calle y número",
      "Place or street and number",
    );
    query.ariaLabel = query.placeholder;
    button(
      "findCard",
      t("Lugar · Buscar otro lugar", "Place · Find another place"),
      icon("search") + t("Lugar", "Place"),
    );
    view = {
      x: fixed(data.x),
      y: fixed(data.y),
      w: fixed(data.w),
      a: fixed(data.a, 6),
      aspect: 1,
      t: 0,
      past: data.past,
    };
    id("postTitle").textContent = t(
      "Postales del tiempo",
      "Postcards through time",
    );
    edition.replaceChildren(
      ...maps.slice(0, -1).map((y) => new Option(y + " — 2025", y)),
    );
    edition.value = view.past;
    caption.value = data.title || "";
    caption.placeholder = t("Ponle un título", "Give it a title");
    caption.ariaLabel = t("Título de la postal", "Postcard title");
    edition.ariaLabel = t("Año histórico", "Archive year");
    paper.ariaLabel = t(
      "Comparación con el vuelo de 2025",
      "Comparison with the 2025 aerial photograph",
    );
    button("closeCard", t("Cerrar", "Close"), icon("close"));
    for (const [key, txt] of [
      ["save", t("Descargar PNG", "Save PNG")],
      ["link", t("Copiar enlace", "Copy link")],
      ["share", t("Compartir", "Share")],
      ["visit", t("Ver en el mapa", "Explore map")],
    ])
      button(key, txt, txt);
    id("share").hidden = !navigator.share;
    modal.showModal();
    develop();
  }
  edition.onchange = develop;
  caption.oninput = refresh;
  id("closeCard").onclick = () => modal.close();
  modal.onclose = () => {
    controller?.abort();
    revision++;
    images = null;
  };
  id("visit").onclick = () => {
    modal.close();
    visit(view);
  };
  id("save").onclick = () =>
    paper.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Madrid-" + view.past + "-2025.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  id("link").onclick = async () => {
    const url = link();
    try {
      await navigator.clipboard.writeText(url);
      id("feedback").textContent = t("Enlace copiado", "Link copied");
    } catch {
      const field = id("url");
      field.hidden = false;
      field.value = url;
      field.select();
    }
  };
  id("share").onclick = async () => {
    try {
      await navigator.share({ title: view.title || "Madrid", url: link() });
    } catch (e) {
      if (e.name !== "AbortError") id("link").click();
    }
  };
  return open;
}
export function sharedCard(maps) {
  if (!location.hash.startsWith("#postal?")) return;
  const q = new URLSearchParams(location.hash.slice(8));
  const [x, y, w, a, past] = ["x", "y", "w", "a", "p"].map((k) =>
    q.has(k) ? Number(q.get(k)) : NaN,
  );
  if (
    ![x, y, w, a, past].every(Number.isFinite) ||
    Math.max(Math.abs(x), Math.abs(y)) > 30000 ||
    w < 240 ||
    w > 24000 ||
    Math.abs(a) > 10000 ||
    !maps.slice(0, -1).includes(past)
  )
    return;
  return {
    x,
    y,
    w,
    a,
    past,
    title: (q.get("n") || "").slice(0, 46),
    en: q.get("l") === "en",
  };
}

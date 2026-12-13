import { draw, gpu, prepare, itinerary, cancelObsolete } from "./render";
const id = (k) => document.getElementById(k);
const length = 60;
// start, source, centre, entry and exit widths in metres, bearing, intertitle
const shots = [
  [
    0,
    1622,
    0,
    120,
    2040,
    1390,
    -0.07,
    "En torno a la Plaza Mayor",
    "Around Plaza Mayor",
  ],
  [
    7,
    1656,
    1570,
    300,
    2320,
    1730,
    0.04,
    "Un jardín al borde de la villa",
    "A garden at the edge of town",
  ],
  [
    14,
    1859,
    1610,
    1550,
    3410,
    2490,
    -0.06,
    "El Ensanche, sobre el papel",
    "The expansion, on paper",
  ],
  [
    21,
    1927,
    1610,
    1550,
    2490,
    1840,
    0,
    "De la cuadrícula a las manzanas",
    "From grid lines to city blocks",
  ],
  [
    28,
    1957,
    1633,
    4265,
    2200,
    1520,
    0.08,
    "Al norte, el Bernabéu",
    "The Bernabéu in the north",
  ],
  [
    35,
    1999,
    -1280,
    -300,
    2210,
    1690,
    -0.05,
    "La M-30 junto al Manzanares",
    "The M-30 along the Manzanares",
  ],
  [
    42,
    2025,
    -1280,
    -300,
    1690,
    1280,
    0,
    "La ciudad recupera el río",
    "The city reclaims the river",
  ],
  [
    49,
    2025,
    290,
    255,
    1900,
    1060,
    -0.36,
    "Cae la noche sobre Sol",
    "Night falls over Sol",
  ],
];
const time = (n) =>
  "0" + Math.floor(n / 60) + ":" + String(Math.floor(n) % 60).padStart(2, "0");
export function cinema({
  t,
  icon,
  button,
  request,
  reduce,
  retry,
  failed,
  solCard,
}) {
  const modal = id("cinema"),
    cover = id("dissolve"),
    seek = id("reel");
  let elapsed = 0,
    previous = null,
    running = false,
    index = -1,
    prior = null,
    transition = -1;
  function controls() {
    const label =
      elapsed >= length
        ? t("Repetir", "Replay")
        : running
          ? t("Pausa", "Pause")
          : t("Continuar", "Resume");
    button(
      "toggleFilm",
      label,
      icon(elapsed >= length ? "reset" : running ? "pause" : "play"),
    );
  }
  function toggle() {
    if (elapsed >= length) {
      elapsed = 0;
      index = -1;
      prior = null;
      transition = -1;
      running = true;
    } else running = !running;
    previous = null;
    controls();
    request();
  }
  function open() {
    cancelObsolete(true);
    cover.style.opacity = 0;
    id("subtitles").style.opacity = 0;
    id("counter").textContent = "00:00 / 01:00";
    seek.value = 0;
    seek.style.setProperty("--progress", "0%");
    id("filmCard").hidden = true;
    id("filmCard").textContent = t(
      "Crear una postal de Sol",
      "Make a Sol postcard",
    );
    elapsed = 0;
    index = -1;
    prior = null;
    transition = -1;
    previous = null;
    running = true;
    id("filmTitle").textContent = t(
      "Madrid en un minuto",
      "Madrid in a minute",
    );
    button("exitFilm", t("Cerrar película", "Close film"), icon("close"));
    seek.ariaLabel = t("Tiempo de reproducción", "Playback position");
    modal.showModal();
    controls();
    id("toggleFilm").focus();
    request();
  }
  id("exitFilm").onclick = () => modal.close();
  id("filmCard").onclick = () => {
    modal.close();
    solCard();
  };
  id("retryFilm").onclick = retry;
  modal.onclose = () => {
    prior = null;
    cover.width = 1;
    cancelObsolete(true);
    running = false;
    request();
  };
  id("toggleFilm").onclick = toggle;
  seek.oninput = () => {
    cancelObsolete(true);
    cover.style.opacity = 0;
    elapsed = +seek.value;
    previous = null;
    prior = null;
    transition = -1;
    index = -1;
    if (elapsed === length) running = false;
    controls();
    request();
  };
  modal.onkeydown = (e) => {
    if (
      e.code === "Space" &&
      (!e.target.closest("button") || e.target === id("toggleFilm"))
    ) {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (modal.open) previous = null;
  });
  const sol = { x: 290, y: 255, w: 2840, t: 0, a: 0, aspect: 1 };
  function frame(now) {
    if (running && previous !== null && !document.hidden)
      elapsed = Math.min(length, elapsed + Math.max(0, now - previous) / 1000);
    previous = now;
    if (elapsed === length && running) {
      running = false;
      controls();
    }
    const i = shots.findLastIndex(([start]) => elapsed >= start);
    const [start, year, x, y, from, to, bearing, es, eng] = shots[i];
    const duration = (shots[i + 1]?.[0] ?? length) - start;
    const f = (elapsed - start) / duration,
      final = i === shots.length - 1,
      city = final && gpu;
    const motion = reduce ? 0 : f;
    const changed = i !== index;
    // Keep the last complete frame on screen. Resume on the asset callback,
    // without counting buffering time or moving captions ahead of the image.
    const status = failed()
      ? "failed"
      : prepare(itinerary[i], city ? sol : null);
    id("filmBuffer").hidden = status === "ready";
    id("retryFilm").hidden = status !== "failed";
    id("filmCard").hidden = status !== "ready" || elapsed < length;
    if (status !== "ready") {
      previous = null;
      id("bufferText").textContent =
        status === "failed"
          ? t("No se pudo cargar la escena.", "Could not load the scene.")
          : t("Cargando escena…", "Loading scene…");
      id("retryFilm").textContent = t("Reintentar", "Retry");
      return;
    }
    if (changed) {
      if (prior && !reduce) {
        // Read WebGL in the same frame as the render, without preserveDrawingBuffer.
        draw(prior);
        const scene = id("scene");
        cover.width = scene.width;
        cover.height = scene.height;
        cover.getContext("2d").drawImage(scene, 0, 0);
        transition = elapsed;
      }
      index = i;
    }
    const scale = Math.min(1, (innerWidth / innerHeight) * 1.12);
    const state = {
      x,
      y,
      w: (from + (to - from) * motion) * scale,
      a: bearing * (1 - motion) - (city ? motion * 0.74 : 0),
      t: city ? 0.12 + 0.76 * Math.min(1, motion * 2) : 0.08,
      a0: year,
      a1: year,
      mix: 0,
      year: city ? 2026 : year,
      build: city,
      hour: 15 + 6 * f,
      mode: 0,
      compare: false,
      cx: 0,
      cy: 0,
      cues: [itinerary[i]],
      upcoming: running ? itinerary.slice(i + 1, i + 2) : [],
      warm: gpu && running && i >= 5 && !final ? sol : null,
    };
    draw(state);
    prior = state;
    const fade =
      transition < 0 ? 0 : Math.max(0, 1 - (elapsed - transition) / 1.35);
    cover.style.opacity = fade;
    const end = elapsed >= 57;
    if (changed || id("line").dataset.end !== String(end)) {
      id("line").dataset.end = end;
      id("era").textContent = end
        ? "1622  —  " + t("HOY", "TODAY")
        : city
          ? t("HOY · 3D ESTIMADO", "TODAY · ESTIMATED 3D")
          : year;
      id("line").textContent = end
        ? "Viendo pasar el tiempo"
        : final && !gpu
          ? t("Regreso a la Puerta del Sol", "Back to Puerta del Sol")
          : t(es, eng);
      id("byline").textContent = end
        ? "Daniel Almazán  ·  danielalmazan.com"
        : city
          ? t(
              "Luz simulada · Catastro · Vuelo 2025",
              "Simulated light · Cadastre · 2025 aerial imagery",
            )
          : t(
              "Geoportal · Ayuntamiento de Madrid",
              "Geoportal · Madrid City Council",
            );
    }
    id("subtitles").style.opacity =
      reduce || end
        ? 1
        : Math.min(1, 0.2 + f * 6, (duration - elapsed + start) * 1.8);
    seek.value = elapsed < length ? Math.min(elapsed, 59.9) : length;
    seek.style.setProperty("--progress", (elapsed / length) * 100 + "%");
    id("counter").textContent = time(elapsed) + " / 01:00";
    if (running) request();
  }
  return { open, frame };
}

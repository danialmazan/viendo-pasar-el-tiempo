import { matches, indexAddresses } from "./search";
import { postcards, sharedCard } from "./postcard";
import { cinema } from "./cinema";
import { asset } from "./assets";
import { places } from "./places";
import {
  setup,
  resize,
  draw,
  buildingLimit,
  gpu,
  inspect,
  itinerary,
  retryAssets,
  withinFlight,
} from "./render";
const $ = (q) => document.querySelector(q),
  id = (q) => $("#" + q);
const box = $("main"),
  scene = id("scene"),
  rail = id("time"),
  panel = id("panel"),
  dialog = $("dialog");
const small = () =>
    innerWidth <= 680 && (innerWidth <= 500 || innerHeight > 460),
  reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Keep map, worker and font URLs at the project root through in-place language changes.
$("base").href = document.baseURI;
let en = location.hash === "#en" || location.pathname.endsWith("/en/"),
  t = (a, b) => (en ? b : a);
const icons = {
  postcard: "M2 5h20v14H2zM13 8v8m3-8h3v3h-3zM5 11h5m-5 3h4",
  film: "M2 4h20v16H2zM6 4v16M18 4v16M2 9h4m-4 6h4m12-6h4m-4 6h4M10 9l5 3-5 3z",
  cube: "M12 2 22 7v10l-10 5-10-5V7z M2 7l10 5 10-5M12 12v10",
  reset: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  pin: "M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.5",
  portal:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 3v18 M8 5l-4 5 M12 6l-8 9 M12 12l-6 7 M12 17l-3 3",

  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  play: "M6 3l14 9-14 9z",
  pause: "M7 4h3v16H7zM14 4h3v16h-3z",
  close: "M5 5l14 14M19 5 5 19",
  drag: "M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5",
};
function icon(i) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (["play", "pause"].includes(i) ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[i] +
    '"/></svg>'
  );
}
const years = [
    1622, 1656, 1769, 1859, 1877, 1911, 1927, 1957, 1978, 1999, 2026,
  ],
  maps = [...years.slice(0, -1), 2025];
const credit = [
  "Gómez de Mora",
  "Pedro Texeira",
  "Espinosa",
  "Ensanche",
  "Ibáñez de Ibero",
  "Núñez Granés",
];
const opening = () => ({
  x: small() ? 330 : 80,
  y: small() ? 130 : 445,
  w: small() ? 830 : 1850,
  a: -0.36,
  t: gpu ? 0.84 : 0.25,
});
const s = {
  ...opening(),
  year: 2026,
  pos: 10,
  build: gpu,
  hour: 17,
  mode: 0,
  orbit: false,
  daylight: false,
  labels: true,

  compare: false,
  past: 1927,
  split: false,
  cx: innerWidth * 0.53,
  cy: innerHeight * 0.47,
  r: 0,
};
let automatic = false,
  chapterReady = false,
  guidedCamera = false,
  chapterTime = 0,
  baseWidth = 0;
let view = "intro",
  chapter = 0,
  playing = false,
  anim = null,
  pending = false,
  last = 0,
  focus = null,
  selected = null;
let bookmark = null;
const stories = [
  [
    0,
    0,
    120,
    1900,
    "La plaza y la villa",
    "The town square",
    "Busca el rectángulo de la Plaza Mayor. A su alrededor, las calles se doblan y se estrechan antes de llegar al campo.",
    "Find the rectangle of Plaza Mayor. Around it, streets bend and narrow before they reach open country.",
  ],
  [
    1,
    1590,
    300,
    2340,
    "Un jardín real",
    "A royal garden",
    "En el borde de la villa aparece el Buen Retiro. Sigue las tapias del jardín hasta el estanque que todavía da forma al parque.",
    "The Buen Retiro palace appears at the edge of town. Trace the garden walls to the pond that still defines the park.",
  ],
  [
    3,
    1780,
    1730,
    3200,
    "El Ensanche",
    "A city on paper",
    "Las calles rectas del Ensanche se extienden sobre las afueras. Este plano dibuja un proyecto. Avanza hasta el primer vuelo para ver qué llegó a construirse.",
    "The planned grid of the Ensanche stretches into the outskirts. Fly forward to see how much of this proposal was built.",
  ],
  [
    6,
    1500,
    1610,
    2450,
    "Crece Salamanca",
    "A grid emerges",
    "En 1920 Madrid sumaba 728.937 habitantes. Siete años después, el vuelo revela los patios de Salamanca y los solares que aún quedan al norte.",
    "Madrid had 728,937 residents in 1920. Seven years later, the flight reveals the courtyards of Salamanca and vacant lots to the north.",
  ],
  [
    7,
    1633,
    4265,
    1880,
    "Hacia el norte",
    "Heading north",
    "Al este de la Castellana asoma el óvalo del estadio Santiago Bernabéu. Abre el portal para ver qué había aquí en 1927.",
    "Look east of the Castellana for the oval of Santiago Bernabéu Stadium. Open the portal to see what stood here in 1927.",
  ],
  [
    9,
    -1280,
    -300,
    1760,
    "El río y la M-30",
    "Roads by the river",
    "Fíjate en las calzadas que acompañan al Manzanares. En la siguiente parada la cámara se quedará aquí.",
    "Look at the roads running along the Manzanares. The camera will stay here for the next stop.",
  ],
  [
    10,
    -1280,
    -300,
    1760,
    "Volver al río",
    "Back to the river",
    "Donde pasaba el tráfico, Madrid Río enlaza hoy las dos orillas. Mueve la ventana a 1999 sobre el parque para recorrer el antiguo trazado.",
    "Madrid Río now links the banks where traffic once ran. Drag the window into 1999 across the park to trace the old roads.",
  ],
];
function button(key, name, html) {
  let b = id(key);
  b.title = name;
  b.setAttribute("aria-label", name);
  if (html != null) b.innerHTML = html;
}
function copy() {
  document.documentElement.lang = en ? "en" : "es";
  document.title = t(
    "Viendo pasar el tiempo · Madrid",
    "Watching time go by · Madrid",
  );
  scene.ariaLabel = t(
    "Mapa de Madrid. Usa las flechas para desplazarte.",
    "Madrid map. Use the arrow keys to pan.",
  );
  id("skip").textContent = t("Saltar a los controles", "Skip to controls");
  id("labels").ariaLabel = t("Lugares del mapa", "Map places");
  id("studio").ariaLabel = t("Controles 3D", "3D controls");
  id("panel").ariaLabel = t("Lugares por distrito", "Places by district");
  id("compareGroup").ariaLabel = t("Comparar años", "Compare years");
  id("tools").ariaLabel = t("Herramientas", "Tools");
  id("journey").ariaLabel = t("Viaje", "Journey");
  id("credits").ariaLabel = t("Créditos", "Credits");
  button(
    "home",
    t("Viendo pasar el tiempo · Inicio", "Viendo pasar el tiempo · Home"),
  );
  button(
    "search",
    t("Buscar dirección", "Search address"),
    icon("search") +
      "<span>" +
      t("Buscar dirección", "Search address") +
      "</span>",
  );
  button(
    "lang",
    "ES / EN · " + t("English", "Español"),
    en ? "ES / <b>EN</b>" : "<b>ES</b> / EN",
  );
  button("info", t("Fuentes y ayuda", "Sources and help"), icon("info"));
  const listName = t("Lugares", "Places");
  button(
    "layers",
    listName + " " + places.length,
    icon("pin") +
      '<span class="placeName">' +
      listName +
      '</span> <span class="count">' +
      places.length +
      "</span>",
  );
  button(
    "restart",
    t("Empezar de nuevo", "Start again"),
    icon("reset") + "<span>" + t("Empezar de nuevo", "Start again") + "</span>",
  );
  button(
    "forget",
    t("Descartar el viaje pendiente", "Dismiss unfinished journey"),
    icon("close"),
  );
  id("attribution").textContent = t("Fuentes y método", "Sources and methods");
  $("#credits a:last-child span").textContent = t(
    "Invítame a un café",
    "Buy me a coffee",
  );
  studioText();
  const postcardName = t("Postales del tiempo", "Postcards through time");
  button("more", t("Vídeo y postales", "Video and postcards"));
  button(
    "camera",
    postcardName,
    icon("postcard") + "<span>" + postcardName + "</span>",
  );
  const filmName = t("Madrid en un minuto", "Madrid in a minute");
  button("watch", filmName, icon("film") + "<span>" + filmName + "</span>");
  button("exitStep", t("Salir del viaje", "Exit journey"), icon("close"));
  button("leavePlace", t("Cerrar", "Close"), icon("close"));
  id("dim").hidden = !gpu;
  id("dim").dataset.mode = "";
  placeText();
  button(
    "portal",
    t("Portal del tiempo", "Time portal"),
    icon("portal") +
      '<span class="long">' +
      t("Portal del tiempo", "Time portal") +
      '</span><span class="short">Portal</span>',
  );
  button("plus", t("Acercar", "Zoom in"));
  button("minus", t("Alejar", "Zoom out"));
  button("north", t("Orientar al norte", "Face north"));

  for (let b of ["dismiss", "closeCompare"])
    button(b, t("Cerrar", "Close"), icon("close"));
  id("mode").textContent = s.split
    ? t("Círculo", "Circle")
    : t("Dividir", "Split");
  $("#lens span").innerHTML = icon("drag");
  id("past").ariaLabel = t("Año del portal", "Portal year");
  rail.max = 10;
  rail.ariaLabel = t("Año", "Year");
  id("ticks").innerHTML = years
    .map(
      (y, i) =>
        '<button style="left:' +
        i * 10 +
        '%">' +
        (i === 10 ? t("Hoy", "Today") : y) +
        "</button>",
    )
    .join("");
  [...id("ticks").children].forEach((el, i) => (el.onclick = () => jump(i)));
  $("#results input").placeholder = t(
    "Calle y número o lugar",
    "Street and number or place",
  );
  $("#results input").ariaLabel = $("#results input").placeholder;

  updateText();
  pins();
  playButton();
  request();
}
function updateText() {
  box.hidden = view === "free";
  document.body.className = view;
  placeText();
  id("back").hidden = view !== "story";
  id("back").disabled = chapter === 0;
  id("journey").hidden = view !== "free";
  id("restart").hidden = id("forget").hidden = !bookmark;
  document.body.classList.toggle("ending", view === "story" && chapter === 6);
  id("resume").innerHTML =
    icon("play") +
    (bookmark
      ? t("Volver al viaje", "Back to journey") +
        " · 0" +
        (bookmark.chapter + 1)
      : t("Iniciar viaje", "Start journey"));
  button("back", t("Anterior", "Previous"), icon("arrow"));
  if (view === "intro") {
    id("kicker").textContent = t(
      "Madrid · 1622 — Hoy",
      "Madrid · 1622 — Today",
    );
    $("h1").innerHTML = t(
      "Viendo pasar<br><i>el tiempo</i>",
      "Watching<br><i>time go by</i>",
    );
    id("intro").textContent = t(
      "Cuatro siglos de historia de Madrid a través de sus mapas, sus calles y sus edificios.",
      "Four centuries of Madrid’s history through its maps, streets and buildings.",
    );
    id("tour").innerHTML = icon("play") + t("Iniciar viaje", "Start journey");
    id("explore").innerHTML =
      t("Explorar libremente", "Explore freely") + icon("arrow");
  } else if (view === "story") {
    const c = stories[chapter];
    id("kicker").textContent =
      "0" + (chapter + 1) + " / 07   ·   " + years[c[0]];
    $("h1").textContent = c[en ? 5 : 4];
    id("intro").textContent = c[en ? 7 : 6];
    id("tour").innerHTML =
      (chapter === 6 ? t("Repetir", "Replay") : t("Siguiente", "Next")) +
      icon("arrow");
    id("explore").textContent =
      chapter === 6
        ? t("Terminar viaje", "Finish journey")
        : t("Salir del viaje", "Exit journey");
  }
}
function placeText() {
  const show = !!focus?.[3];
  id("place").hidden = !show;
  document.body.classList.toggle("reading", show);
  if (!show) return;
  $("#place small").textContent =
    focus[6] + " · " + focus[3] + " — " + t("Hoy", "Today");
  $("#place h2").textContent = focus[0];
  $("#place p").textContent = focus[en ? 5 : 4];
  id("then").innerHTML =
    icon("portal") + t("Comparar con ", "Compare with ") + focus[3];
}
function clearFocus() {
  focus = null;
  placeText();
  pins();
  request();
}
id("leavePlace").onclick = clearFocus;
id("then").onclick = () => {
  const y = focus[3];
  s.past = y;
  id("past").value = y;
  s.pos = 10;
  s.compare = true;
  s.split = false;
  s.cx = innerWidth * 0.5;
  s.cy = innerHeight * 0.46;
  clearFocus();
};
function pins() {
  id("labels").replaceChildren();
  for (const p of focus ? [focus] : places) {
    const b = document.createElement("button");
    b.textContent = p[0];
    b.className = "pin";
    b.title = p[0];
    b.ariaLabel = p[0];
    b.p = p;
    b.onclick = (e) => {
      if (e.detail && movedPin) return;
      if (focus) {
        clearFocus();
      } else locate(p);
    };
    id("labels").append(b);
  }
}
function position() {
  const scale = innerWidth / s.w,
    co = Math.cos(s.a),
    si = Math.sin(s.a),
    seen = [];
  for (const b of id("labels").children) {
    const [, x, y] = b.p,
      u = x - s.x,
      v = y - s.y;
    const left = innerWidth / 2 + scale * (u * co + v * si),
      top = innerHeight / 2 - scale * (v * co - u * si) * Math.cos(s.t);
    const narrow = small();
    const labelWidth = Math.max(68, b.p[0].length * (narrow ? 7 : 8) + 18);
    const blocked =
      (view === "intro" &&
        !narrow &&
        left - labelWidth / 2 < innerWidth * 0.48) ||
      left < labelWidth / 2 ||
      left > innerWidth - labelWidth / 2 ||
      top < (view === "free" ? 180 : 134) ||
      (left > innerWidth - 108 && top < innerHeight * 0.65) ||
      seen.some(
        ([a, c, w]) =>
          Math.abs(a - left) < (w + labelWidth) / 2 + 8 &&
          Math.abs(c - top) < 62,
      );
    b.hidden =
      view === "story" ||
      (!focus &&
        (!s.labels ||
          s.compare ||
          left < 6 ||
          left > innerWidth - 6 ||
          top < 72 ||
          top > innerHeight * 0.79 ||
          (view === "intro" &&
            (narrow
              ? top > innerHeight * (innerHeight < 620 ? 0.24 : 0.35)
              : left < innerWidth * 0.46))));
    if (!b.hidden) {
      b.classList.toggle("dot", !focus && blocked);
      if (!blocked) seen.push([left, top, labelWidth]);
      b.style.left = left + "px";
      b.style.top = top + "px";
    }
  }
}
function request() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(frame);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    last = performance.now();
    request();
  }
});
function frame(now) {
  pending = false;
  if (id("cinema").open) return film.frame(now);
  if (id("postcard").open) return;
  if (anim) {
    let f = Math.min(1, Math.max(0, (now - anim.start) / anim.ms)),
      k = f * f * (3 - 2 * f);
    for (const key in anim.to)
      s[key] = anim.from[key] + (anim.to[key] - anim.from[key]) * k;
    if (f === 1) anim = null;
    else request();
  }
  if (
    view === "story" &&
    automatic &&
    !anim &&
    chapterReady &&
    !document.hidden
  ) {
    chapterTime += Math.max(0, Math.min(100, now - last));
    const k = Math.min(1, chapterTime / 12000);
    if (!reduce && chapter < 5)
      s.w = baseWidth * (1 - 0.09 * k * k * (3 - 2 * k));
    id("play").style.setProperty("--arc", k * 360 + "deg");
    if (k === 1) {
      story(chapter + 1);
      return;
    }
    request();
  }
  if (playing) {
    s.pos = Math.min(10, s.pos + Math.max(0, Math.min(now - last, 100)) / 3400);
    if (s.pos === 10) pause();
    else request();
  }
  const showStudio =
    view === "free" && s.build && !s.compare && !focus?.[3] && s.pos === 10;
  id("studio").hidden = !showStudio;
  const dt = Math.min(100, Math.max(0, now - last));
  if (!showStudio && (s.orbit || s.daylight || turning)) {
    turning = null;
    s.orbit = s.daylight = false;
    studioText();
  }
  if (turning) {
    if (now > turning.start)
      rotateBy(
        (turning.sign * Math.min(dt, now - turning.start) * Math.PI) / 2000,
      );
    request();
  } else if (s.orbit && !anim) {
    rotateBy(dt * 0.00017);
    request();
  }
  if (s.daylight) {
    s.hour = 6 + ((s.hour - 6 + dt / 1500) % 17);
    updateTime();
    request();
  }
  last = now;
  s.pos = Math.max(0, Math.min(10, s.pos));
  s.fast = !!(anim && anim.to.pos != null);
  // Avoid requesting every neighbourhood crossed during a camera flight.
  s.moving = !!anim;
  let i = Math.min(9, Math.floor(s.pos)),
    f = s.pos - i;
  s.year = years[i] + (years[i + 1] - years[i]) * f;
  s.a0 = maps[i];
  s.a1 = maps[i + 1];
  s.mix = f;
  s.r =
    view === "story"
      ? small()
        ? Math.min(
            innerWidth * 0.27,
            Math.max(46, (innerHeight * 0.72 - 345) / 2.5),
          )
        : Math.min(innerWidth * 0.185, innerHeight * 0.238)
      : Math.min(innerWidth * 0.36, innerHeight * 0.25);
  if (s.fast && Math.abs(anim.to.pos - anim.from.pos) > 1.01) {
    s.a0 = maps[Math.round(anim.from.pos)];
    s.a1 = maps[Math.round(anim.to.pos)];
    s.mix = (s.pos - anim.from.pos) / (anim.to.pos - anim.from.pos);
  }
  // Only present-day geometry is known. Archive playback never draws current footprints.
  if (s.pos !== 10 || playing) s.build = false;
  const home = opening();
  s.cues =
    view === "story" && guidedCamera
      ? [itinerary[chapter], ...(chapter === 6 ? ["motorway"] : [])]
      : view === "intro" ||
          (s.build && s.x === home.x && s.y === home.y && s.w === home.w)
        ? ["opening"]
        : [];
  if (s.fast && view === "story" && anim.from.cues?.length)
    s.cues.push(anim.from.cues[0]);
  s.upcoming =
    view === "story" && chapter < 6 && !anim && chapterReady &&
    (automatic || small()) && !navigator.connection?.saveData
      ? [itinerary[chapter + 1]]
      : [];
  position();
  const result = draw(s, mobileRail.matches ? id("labels").children : null);
  if (view === "story") {
    const ready = !!result.ready && !result.failed && !anim;
    if (ready && !chapterReady && (automatic || small())) request();
    chapterReady = ready;
  }
  reading = result.model;
  const y = Math.round(s.year);
  const failed = setupFailed || result.failed;
  id("notice").textContent = failed
    ? t("No se pudo cargar el mapa · Reintentar", "Could not load map · Retry")
    : result.out
      ? t(
          "Sin cobertura aquí · vuelve al centro",
          "Outside coverage · return to centre",
        )
      : !result.ready
        ? t("Cargando archivo…", "Loading archive…")
        : s.build && !result.model
          ? t("Acércate para ver edificios", "Zoom in for buildings")
          : selected || "";
  const zoomToBuildings =
    mobileRail.matches && result.ready && s.build && !result.model && gpu;
  id("notice").disabled = !(failed || result.out || zoomToBuildings);
  if (failed) {
    id("notice").style.pointerEvents = "auto";
    id("notice").onclick = retry;
  } else if (result.out) {
    id("notice").style.pointerEvents = "auto";
    id("notice").onclick = () => {
      clearFocus();
      fly({ x: 290, y: 260, w: 1350 });
    };
  } else if (zoomToBuildings) {
    id("notice").style.pointerEvents = "auto";
    id("notice").onclick = () =>
      zoom(Math.min(950, buildingLimit() * 0.8) / s.w);
  } else {
    id("notice").onclick = null;
    id("notice").style.pointerEvents = "none";
  }
  id("year").textContent = y;
  if (!scrubbing) rail.value = s.pos;
  rail.setAttribute("aria-valuetext", y);
  id("scale").style.setProperty("--pct", s.pos * 10 + "%");
  let n = Math.round(s.pos);
  const data =
    s.mix > 0.01 && s.mix < 0.99
      ? s.a0 + " ↔ " + s.a1
      : credit[n] || t("Vuelo ", "Aerial ") + maps[n];
  id("source").textContent =
    (result.model ? t("3D estimado · ", "Est. 3D · ") : "") + data;
  [...id("ticks").children].forEach((el, j) =>
    el.classList.toggle("active", j === n),
  );
  id("north").style.rotate = s.a + "rad";
  const active3D = s.build && view !== "intro" && !s.compare && !focus?.[3];
  if (id("dim").dataset.mode !== String(active3D) + en) {
    id("dim").dataset.mode = String(active3D) + en;
    button(
      "dim",
      active3D
        ? t("Madrid 3D · Ver foto aérea", "3D Madrid · View aerial photo")
        : t("Madrid 3D · Activar", "3D Madrid · Enable"),
      icon("cube") +
        '<span class="long">' +
        t("Madrid 3D", "3D Madrid") +
        '</span><span class="short">3D</span>',
    );
    id("dim").classList.toggle("active", active3D);
    id("dim").setAttribute("aria-pressed", active3D);
  }
  document.body.classList.toggle("comparing", s.compare);
  id("portal").classList.toggle("active", s.compare);
  id("portal").setAttribute("aria-pressed", String(s.compare));
  id("compare").hidden = id("lens").hidden = !s.compare;
  if (s.compare) {
    id("mode").textContent = s.split
      ? t("Círculo", "Circle")
      : t("Dividir", "Split");
    id("lens").ariaLabel = s.split
      ? t("División. Mueve con las flechas.", "Split. Move with arrow keys.")
      : t("Lente. Mueve con las flechas.", "Lens. Move with arrow keys.");
    id("lens").ariaValueNow = Math.round((100 * s.cx) / innerWidth);
    id("lens").ariaValueText =
      id("lens").ariaValueNow +
      "%" +
      (s.split ? "" : " · " + Math.round((100 * s.cy) / innerHeight) + "%");
    id("lens").classList.toggle("split", s.split);
    id("lens").classList.toggle(
      "left",
      !s.split && s.cx + s.r > innerWidth - 24,
    );
    Object.assign(id("lens").style, {
      left: s.cx + "px",
      top: (s.split ? innerHeight * 0.5 : s.cy) + "px",
      width: s.r * 2 + "px",
      height: s.r * 2 + "px",
    });
  }
}
function fly(to, ms = 1100) {
  anim = { from: { ...s }, to, start: performance.now(), ms: reduce ? 1 : ms };
  request();
}
function pause() {
  playing = false;
  playButton();
}
function free() {
  if (view === "story") {
    bookmark =
      chapter === 6 ? null : { chapter, time: chapterTime, auto: automatic };
    if (anim?.to.pos != null) Object.assign(s, anim.to);
  }

  selected = null;
  automatic = false;
  anim = null;
  view = "free";
  pause();
  panel.hidden = true;
  id("results").hidden = true;
  updateText();
  request();
}
function archive() {
  free();
  s.build = false;
  if (focus?.[3]) clearFocus();
}
function jump(pos) {
  archive();
  fly({ pos }, Math.min(1900, 450 + Math.abs(pos - s.pos) * 190));
}
function journeyY() {
  return Math.min(innerHeight * 0.32, Math.max(139, innerHeight * 0.38 - 70));
}
function storyView(j) {
  const [pos, x, y, width] = stories[j];
  baseWidth = small() ? width * 0.66 : width;
  return {
    pos,
    x: x - (small() ? 0 : width * (innerHeight <= 460 ? 0.2 : 0.15)),
    y:
      y -
      (small()
        ? ((innerHeight * 0.5 - journeyY()) * baseWidth) / innerWidth
        : 0),
    w: baseWidth * (1 - (j < 5 && !reduce ? (0.09 * chapterTime) / 12000 : 0)),
    a: 0,
    t: 0.12,
  };
}
function story(j, resume = null) {
  const advance = resume ? resume.auto : view === "story" ? automatic : !reduce;
  free();
  view = "story";
  chapter = j;
  chapterReady = false;
  guidedCamera = true;
  focus = null;
  chapterTime = resume?.time || 0;
  automatic = j !== 6 && advance;
  playButton();
  id("play").style.setProperty("--arc", chapterTime * 0.03 + "deg");
  s.compare = j === 6;
  s.split = false;
  s.past = j === 6 ? 1999 : j === 3 ? 1911 : j < 3 ? 2025 : 1927;
  id("past").value = s.past;
  s.cx = innerWidth * (small() ? 0.47 : 0.68);
  s.cy = small() ? journeyY() : innerHeight * 0.44;
  s.build = false;
  bookmark = { chapter: j, time: chapterTime, auto: automatic };
  pins();
  updateText();
  if (!reduce)
    for (const el of [$("h1"), id("intro")])
      el.animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 480 });
  fly(storyView(j), j === 0 ? 2500 : 1750);
}
id("forget").onclick = () => {
  bookmark = null;
  updateText();
  id("resume").focus();
};
id("resume").onclick = () => story(bookmark?.chapter ?? 0, bookmark);
id("restart").onclick = () => story(0);
id("back").onclick = () => story(chapter - 1);
id("tour").onclick = () =>
  view === "intro"
    ? story(0)
    : chapter === 6
      ? story(0, { auto: !reduce, time: 0 })
      : story(chapter + 1);
id("exitStep").onclick = id("explore").onclick = () => {
  if (view === "story") s.compare = false;
  free();
};
id("home").onclick = () => {
  free();
  view = "intro";
  focus = null;
  Object.assign(s, {
    compare: false,
    build: gpu,
    hour: 17,
    mode: 0,
    orbit: false,
    daylight: false,
    labels: true,
  });
  pins();
  updateText();
  studioText();
  s.pos = 10;
  fly(opening());
};
function languagePath() {
  return new URL(en ? "en/" : "./", document.baseURI).pathname;
}
id("lang").onclick = () => {
  en = !en;
  history.replaceState(null, "", languagePath() + location.search);
  panel.hidden = id("results").hidden = true;
  copy();
};
let scrubbing = false;
rail.onpointerdown = () => {
  scrubbing = true;
};
function snap() {
  scrubbing = false;
  if (view === "free" && !playing) {
    anim = null;
    s.pos = Math.round(+rail.value);
    rail.value = s.pos;
    request();
  }
}
rail.onchange = snap;
rail.onpointercancel = snap;
rail.onlostpointercapture = () => {
  if (scrubbing) snap();
};
rail.onpointerup = snap;
rail.oninput = () => {
  archive();
  s.pos = +rail.value;
};
rail.onkeydown = (e) => {
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    jump(
      Math.max(
        0,
        Math.min(10, Math.round(s.pos) + (e.key === "ArrowRight" ? 1 : -1)),
      ),
    );
  }
};
function playButton() {
  const guided = view === "story" && chapter < 6;
  if (view === "story" && chapter === 6) {
    id("play").classList.remove("guided");
    return button("play", t("Repetir viaje", "Replay journey"), icon("reset"));
  }
  id("play").classList.toggle("guided", guided);
  if (guided)
    return button(
      "play",
      automatic
        ? t("Pausar viaje", "Pause journey")
        : t("Continuar viaje", "Resume journey"),
      icon(automatic ? "pause" : "play"),
    );
  button(
    "play",
    playing ? t("Pausa", "Pause") : t("Reproducir", "Play"),
    icon(playing ? "pause" : "play"),
  );
}
id("play").onclick = () => {
  if (view === "story" && chapter === 6) return id("tour").click();
  if (view === "story" && chapter < 6) {
    automatic = !automatic;
    last = performance.now();
    playButton();
    request();
    return;
  }
  if (playing) return pause();
  archive();
  if (s.t > 0.2) fly({ t: 0, a: 0 }, 650);
  if (s.pos >= 9.999) s.pos = 0;
  playing = true;
  last = performance.now();
  playButton();
};
id("past").innerHTML = maps.map((y) => "<option>" + y + "</option>").join("");
id("past").onchange = (e) => {
  s.past = +e.target.value;
  request();
};
id("portal").onclick = () => {
  const was = view === "story";
  if (was) {
    automatic = false;
    playButton();
  }
  if (!was) {
    if (focus?.[3] && !s.compare) return id("then").click();
    free();
    if (focus?.[3]) clearFocus();
  }
  s.compare = !s.compare;
  if (s.compare) {
    if (!was) {
      const central =
        Math.max(Math.abs(s.x - 1000), Math.abs(s.y - 1000)) < 4500;
      s.past = s.pos < 9.99 ? maps[Math.round(s.pos)] : central ? 1927 : 1978;
      s.pos = 10;
    }
    id("past").value = s.past;
    s.cx = innerWidth * (was ? (small() ? 0.47 : 0.66) : 0.5);
    s.cy = was && small() ? journeyY() : innerHeight * 0.46;
  }
  request();
};
id("closeCompare").onclick = () => {
  s.compare = false;
  request();
};
id("mode").onclick = () => {
  s.split = !s.split;
  copy();
};
let drag,
  tap,
  reading = false;
id("lens").onpointerdown = (e) => {
  drag = [e.clientX - s.cx, e.clientY - s.cy];
  id("lens").setPointerCapture(e.pointerId);
};
id("lens").onpointermove = (e) => {
  if (drag) {
    s.cx = Math.max(15, Math.min(innerWidth - 20, e.clientX - drag[0]));
    s.cy = Math.max(60, Math.min(innerHeight - 80, e.clientY - drag[1]));
    request();
  }
};
id("lens").onlostpointercapture = () => (drag = null);
const clamp = (w) => Math.min(24000, Math.max(240, w));
function navigate() {
  guidedCamera = false;
  if (s.orbit) {
    s.orbit = false;
    studioText();
  }
  if (view !== "story") return free();
  automatic = false;
  playButton();
  if (anim?.to.pos != null) Object.assign(s, anim.to);
  anim = null;
  request();
}
function zoom(k) {
  navigate();
  fly({ w: clamp(s.w * k) }, 350);
}
id("plus").onclick = () => zoom(0.65);
id("minus").onclick = () => zoom(1.55);
id("north").onclick = () => {
  navigate();
  fly({ a: 0 });
};
id("dim").onclick = () => {
  const enable = !s.build || view === "intro" || s.compare || !!focus?.[3];
  if (focus?.[3]) clearFocus();
  free();
  s.build = enable;
  s.orbit = false;
  studioText();
  s.pos = 10;
  s.compare = false;
  fly({
    t: enable ? 0.82 : 0,
    w: enable ? Math.min(s.w, small() ? 950 : 1900) : s.w,
  });
};
const pointers = new Map();
let movedPin = false;
function spacing() {
  const [a, b] = [...pointers.values()];
  return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
}
scene.oncontextmenu = (e) => e.preventDefault();
scene.onpointerdown = (e) => {
  if (!pointers.size) movedPin = false;
  else movedPin = true;
  if (s.orbit) {
    s.orbit = false;
    studioText();
  }
  tap =
    view === "free" &&
    e.target === scene &&
    !pointers.size &&
    e.button === 0 &&
    !anim &&
    !playing &&
    s.build &&
    !s.compare &&
    reading
      ? [e.clientX, e.clientY]
      : null;
  if (view !== "story" && (e.target === scene || pointers.size)) free();
  else if (!panel.hidden || !id("results").hidden)
    panel.hidden = id("results").hidden = true;
  e.target.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
};
scene.onpointerup = (e) => {
  if (!tap || Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 4) return;
  const hit = inspect(...tap);
  tap = null;
  if (hit) {
    const [year, floors] = hit;
    selected =
      t("Catastro · ", "Cadastre · ") +
      year +
      " · " +
      floors +
      t(" plantas", " floors") +
      " · ≈ " +
      Math.round(floors * 3.35) +
      " m";
    request();
  }
};
scene.onlostpointercapture = (e) => pointers.delete(e.pointerId);
scene.onpointermove = (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (
    p.target !== scene &&
    pointers.size === 1 &&
    !movedPin &&
    Math.hypot(e.clientX - p.clientX, e.clientY - p.clientY) < 5
  )
    return;
  movedPin = true;
  if (view === "story" || view === "intro") navigate();
  let d = spacing();
  pointers.set(e.pointerId, e);
  let dx = e.clientX - p.clientX,
    dy = e.clientY - p.clientY;
  if (d) s.w = clamp((s.w * d) / Math.max(1, spacing()));
  else if (e.buttons === 2 || e.shiftKey) {
    s.a += dx * 0.005;
    s.t = Math.max(0, Math.min(1.05, s.t + dy * 0.004));
  } else pan(dx, dy);
  request();
};
for (const key of ["onpointerdown", "onpointermove", "onlostpointercapture"])
  id("labels")[key] = scene[key];
function pan(dx, dy) {
  dy /= Math.cos(s.t);
  s.x = Math.max(
    -12000,
    Math.min(
      17500,
      s.x - ((dx * Math.cos(s.a) + dy * Math.sin(s.a)) * s.w) / innerWidth,
    ),
  );
  s.y = Math.max(
    -11000,
    Math.min(
      19000,
      s.y + ((dy * Math.cos(s.a) - dx * Math.sin(s.a)) * s.w) / innerWidth,
    ),
  );
}
scene.onkeydown = id("lens").onkeydown = (event) => {
  const delta = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[event.key];
  if (!delta) return;
  event.preventDefault();
  const [dx, dy] = delta.map((v) => v * (event.shiftKey ? 60 : 16));
  if (event.currentTarget === scene) {
    navigate();
    pan(-dx, -dy);
  } else {
    s.cx = Math.max(
      15,
      Math.min(innerWidth - 20, s.cx + (s.split && dy ? -dy : dx)),
    );
    if (!s.split) s.cy = Math.max(60, Math.min(innerHeight - 80, s.cy + dy));
  }
  request();
};
scene.onwheel =
  id("labels").onwheel =
  id("lens").onwheel =
    (e) => {
      e.preventDefault();
      navigate();
      s.w = clamp(
        s.w * Math.exp(Math.max(-0.35, Math.min(0.35, e.deltaY * 0.0025))),
      );
    };
scene.ondblclick = () => zoom(0.55);
function locate(p) {
  free();
  focus = p;
  if (p[3]) {
    s.compare = false;
    s.pos = 10;
  }
  placeText();
  pins();
  const outside = Math.max(Math.abs(p[1] - 1000), Math.abs(p[2] - 1000)) > 4050;
  fly({
    x: p[1],
    y: p[2],
    w: !p[3] ? (small() ? 410 : 770)
      : outside ? (small() ? 750 : 1420)
      : (small() ? 670 : 1150),
  });
}
let addresses,
  addressError = false;
function results() {
  showMatches(id("matches"), $("#results input").value, locate);
}
function showMatches(el, query, choose) {
  const { items, unambiguous } = matches(query, places, addresses);
  el.replaceChildren();
  for (const p of items) {
    const b = document.createElement("button");
    b.textContent = p[0];
    if (!withinFlight(p[1], p[2])) {
      b.disabled = true;
      b.textContent += t(
        " · Fuera del vuelo de 2025",
        " · Outside the 2025 aerial survey",
      );
    } else if (!el.childElementCount && unambiguous) b.dataset.default = "";
    b.onclick = () => choose(p);
    el.append(b);
  }
  if (addressError) {
    const again = document.createElement("button");
    again.textContent = t(
      "Direcciones no disponibles · Reintentar",
      "Addresses unavailable · Retry",
    );
    again.onclick = async () => {
      again.disabled = true;
      await loadAddresses();
      showMatches(el, el.parentElement.querySelector("input").value, choose);
    };
    el.prepend(again);
  } else if (!items.length)
    el.textContent = addresses
      ? t("Sin resultados", "No matches")
      : t("Cargando…", "Loading…");
}
id("search").onclick = async () => {
  automatic = false;
  pause();
  id("results").hidden = !id("results").hidden;
  panel.hidden = true;
  if (id("results").hidden) return;
  $("#results input").focus();
  results();
  await loadAddresses();
  results();
};
let addressLoad;
async function loadAddresses() {
  if (addresses) return;
  try {
    addressError = false;
    addressLoad ??= asset("addresses.json", "json");
    const [a] = await Promise.all([addressLoad, ready]);
    addresses = indexAddresses(a);
  } catch {
    addressLoad = null;
    addressError = true;
  }
}
$("#results input").oninput = results;
$("#results input").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#matches button[data-default]")?.click();
  }
};
let area = "";
function layers() {
  panel.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = t("Historias de Madrid", "Madrid stories");
  panel.append(heading);
  const togg = document.createElement("label");
  togg.innerHTML =
    '<input id="names" type="checkbox"> ' +
    t("Nombres en el mapa", "Names on map");
  panel.append(togg);
  id("names").checked = s.labels;
  id("names").onchange = (e) => {
    s.labels = e.target.checked;
    clearFocus();
  };
  const district = document.createElement("select");
  district.id = "district";
  district.ariaLabel = t("Distrito", "District");
  district.add(new Option(t("Todos los distritos", "All districts"), ""));
  for (const name of [...new Set(places.map((p) => p[6]))].sort((a, b) =>
    a.localeCompare(b, "es"),
  ))
    district.add(new Option(name, name));
  district.value = area;
  district.onchange = () => {
    area = district.value;
    layers();
    id("district").focus();
  };
  panel.append(district);
  const list = document.createElement("div");
  list.id = "directory";
  for (const p of [...places].sort((a, b) => a[0].localeCompare(b[0], "es"))) {
    const b = document.createElement("button");
    if (area && p[6] !== area) continue;
    b.innerHTML = p[0] + "<small>" + p[3] + "</small>";
    b.onclick = () => locate(p);
    list.append(b);
  }
  panel.append(list);
}
id("layers").onclick = () => {
  const show = panel.hidden;
  automatic = false;
  pause();
  id("results").hidden = true;
  panel.hidden = !show;
  if (show) {
    area = "";
    layers();
  }
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && !$("dialog[open]")) {
    id("results").hidden = panel.hidden = true;
    s.compare = false;
    clearFocus();
    request();
  }
};
// Keep keyboard order in sync with the mobile control rail on rotation.
const mobileRail = matchMedia(
  "(max-width: 680px), (pointer: coarse) and (max-height: 460px)",
);
const more = id("more");
function setMedia(open) {
  more.setAttribute("aria-expanded", String(open));
}
more.onclick = () => setMedia(more.getAttribute("aria-expanded") !== "true");
document.addEventListener("pointerdown", (e) => {
  if (
    more.getAttribute("aria-expanded") === "true" &&
    !e.target.closest("#more, #mediaActions")
  )
    setMedia(false);
});
id("mediaActions").addEventListener("click", () => setMedia(false));
document.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Escape" && more.getAttribute("aria-expanded") === "true") {
      e.stopPropagation();
      setMedia(false);
      more.focus();
    }
  },
  true,
);
function arrangeControls() {
  setMedia(false);
  if (mobileRail.matches) {
    $("nav").prepend(id("search"));
    more.before(id("tools"));
  } else {
    id("find").prepend(id("search"));
    id("journey").after(id("tools"));
  }
}
mobileRail.addEventListener("change", arrangeControls);
if (mobileRail.matches) arrangeControls();

let narrowIntro = small();
window.onresize = () => {
  resize();
  if (view === "intro" && small() !== narrowIntro) {
    anim = null;
    Object.assign(s, opening());
  }
  if (view === "story" && guidedCamera) {
    anim = null;
    Object.assign(s, storyView(chapter));
  }
  narrowIntro = small();
  s.cx = innerWidth * (view === "story" && !small() ? 0.68 : 0.5);
  s.cy = view === "story" && small() ? journeyY() : innerHeight * 0.47;
  request();
};

function help() {
  automatic = false;
  pause();
  const m = maps[Math.round(s.pos)];
  const link = (url, txt) =>
    '<a href="' + url + '" target="_blank" rel="noopener">' + txt + "</a>";
  const city = link("https://geoportal.madrid.es/", "Ayuntamiento de Madrid"),
    terms = link(
      "https://datos.madrid.es/pages/condiciones-generales-ayuntamiento-de-madrid",
      t("Condiciones de reutilización", "Reuse terms"),
    );
  const cat = link(
      "https://www.catastro.hacienda.gob.es/webinspire/index.html",
      "Dirección General del Catastro",
    ),
    ine = link(
      "https://www.ine.es/intercensal/intercensal.do?btnBuscarDenom=Consultar&cmbTipoBusq=0&search=1&textoMunicipio=Madrid",
      "INE",
    ),
    metro = link(
      "https://www.comunidad.madrid/infraestructuras/linea-1-metro-madrid",
      "Comunidad de Madrid",
    );
  const src = (y) =>
    link(
      "https://servpub.madrid.es/georaster/" +
        (y >= 1927 ? "ORTOFOTOS_COMPLETAS" : "CARTOTECA") +
        "/ows?service=WMS&version=1.3.0&request=GetCapabilities",
      y + " " + (credit[maps.indexOf(y)] || t("· vuelo", "· aerial")),
    );
  $("article").innerHTML =
    "<h2>" +
    t("Cómo leer Madrid", "Reading Madrid") +
    "</h2><p>" +
    t(
      "Arrastra para recorrer la ciudad. Usa la rueda o dos dedos para acercarte. Con Mayús y arrastre puedes girar e inclinar la vista. Pulsa la brújula para volver al norte y la Puerta de Alcalá para volver al inicio.",
      "Drag to pan. Scroll or pinch to zoom. Shift-drag to rotate and tilt. Press the compass to face north or the Puerta de Alcalá to return home.",
    ) +
    "</p><p>" +
    t(
      "El botón de pausa detiene el viaje. En exploración libre, toca un edificio en 3D para consultar su año catastral y su altura estimada. Pulsa una fecha para ver el documento. Entre fechas se funden dos imágenes. Cada tramo ocupa el mismo espacio aunque dure un número distinto de años. Madrid 3D vuelve al presente. El portal compara dos fechas. Arrástralo para comparar o elige Dividir.",
      "Use pause to stop the journey. In free exploration, tap a 3D building for its cadastral year and estimated height. Select a date to see its source. Between dates two images blend. Each interval has the same width regardless of its duration. 3D Madrid returns to the present. The portal compares two dates. Drag it to compare or choose Split.",
    ) +
    "</p><h3>" +
    t("Madrid en un minuto", "Madrid in a minute") +
    "</h3><p>" +
    t(
      "La película muda parte de la Plaza Mayor en 1622 y del jardín del Retiro en 1656. La cuadrícula del Ensanche de 1859 da paso a las manzanas de Salamanca en 1927. En 1957 aparece el Bernabéu. Las calzadas junto al Manzanares en 1999 se convierten en parque en 2025. El viaje vuelve a Sol, donde anochece en el modelo 3D o se muestra la foto aérea.",
      "The silent film opens on Plaza Mayor in 1622 and the Retiro gardens in 1656. The 1859 expansion plan becomes the blocks of Salamanca in 1927. The Bernabéu appears in 1957. Roads beside the Manzanares in 1999 give way to a park in 2025. The film returns to Sol at dusk in 3D or to an aerial view.",
    ) +
    "</p><p>" +
    t(
      "Con el mapa o el portal seleccionado, muévelo con las flechas. Usa Mayús para avanzar más rápido.",
      "Focus the map or the portal and use the arrow keys to move it. Hold Shift to move faster.",
    ) +
    "</p><h3>" +
    t("Archivo más cercano", "Nearest record") +
    " · " +
    src(m) +
    "</h3><p>" +
    t("Origen de los datos: ", "Source: ") +
    city +
    ". " +
    terms +
    ". " +
    t(
      "Planos y ortofotos recortados y tratados en color. Las zonas oscuras pueden quedar fuera de la cobertura. Los planos antiguos presentan desplazamientos y el Ensanche de 1859 es una propuesta. Los nombres y las direcciones son actuales. El plano de 1622 se ajustó en Sol y la Plaza Mayor. Su perspectiva es aproximada. Para ajustar el vuelo de 1927 se compararon calles y edificios con vuelos posteriores. El de 1957 se desplazó 109 m al oeste y 207 m al sur para ajustar su posición. Puede haber desajustes locales. La Serie B de 1956–57 es del Army Map Service. El último vuelo es de la Comunidad de Madrid (2025), con mosaico municipal.",
      "Cropped, colour-graded plans and aerial surveys. Dark areas may lack coverage. Early maps have positional errors and the 1859 expansion plan is a proposal. Labels and addresses are contemporary. The 1622 plan was aligned at Sol and Plaza Mayor. Its perspective is approximate. The 1927 flight was aligned by matching streets and buildings with later flights. The 1957 layer was shifted 109 m west and 207 m south for alignment. Local offsets remain possible. The 1956–57 Series B is by the Army Map Service. The latest flight is by Comunidad de Madrid (2025), mosaicked by the city.",
    ) +
    "</p><p>" +
    maps.map(src).join(" · ") +
    "</p><h3>" +
    t("Qué estima el modelo", "What the model estimates") +
    "</h3><p>" +
    t(
      "Autoría y titularidad de los datos catastrales © ",
      "Cadastral data author and owner © ",
    ) +
    cat +
    " (Ministerio de Hacienda), INSPIRE BU + AD · 21/08/2026. " +
    t(
      "Madrid 3D muestra solo edificios actuales. El año de construcción procede del Catastro. Al cambiar de fecha se desactiva el modelo. La luz es ilustrativa. El modo Año colorea los edificios actuales según Catastro. Se estiman 3,35 m por planta. Cubiertas, ventanas, luces y sombras son ilustrativas. Faltan edificios desaparecidos y partes sin fecha o sin plantas sobre rasante. No se reconstruye el Madrid de cada año.",
      "3D Madrid shows present buildings with their cadastral dates. Changing the year switches off the model. Lighting is illustrative. Year colours present buildings by their cadastral dates. Height assumes 3.35 m per storey. Roofs, windows, lighting and shadows are illustrative. Demolished buildings, undated parts and parts without above-ground floors are absent. This is a view of surviving fabric.",
    ) +
    "</p><p>" +
    ine +
    " · " +
    t(
      "Censo de 1920. Población de derecho del municipio. Las anexiones de mediados del siglo XX cambiaron sus límites.",
      "1920 census. Registered municipal population. Mid-century annexations changed the boundaries.",
    ) +
    "</p><p>" +
    metro +
    " · " +
    t(
      "En 1919 la primera línea de Metro enlazó Sol y Cuatro Caminos con ocho estaciones.",
      "In 1919 the first Metro line linked Sol and Cuatro Caminos with eight stations.",
    ) +
    "</p><p>" +
    t("Historias de lugares", "Place histories") +
    " · " +
    link(
      "https://www.madridcitytourism.com/mapas-folletos-y-publicaciones",
      t("Guías de Madrid", "Madrid guides"),
    ) +
    " · " +
    link(
      "https://www.madridcitytourism.com/puntos-de-interes/estacion-chamberi",
      "Chamberí",
    ) +
    "</p><p>" +
    link(
      "https://www.madridcitytourism.com/puntos-de-interes/silo-hortaleza",
      "Hortaleza",
    ) +
    " · " +
    link(
      "https://www.aena.es/es/adolfo-suarez-madrid-barajas/conocenos/historia.html",
      "Barajas T4",
    ) +
    "</p><p>" +
    t("Consulta del archivo municipal", "Municipal archive accessed") +
    " · 12/12/2026 · " +
    link("https://danielalmazan.com", "Daniel Almazán") +
    "</p>";
  dialog.showModal();
  dialog.scrollTop = 0;
}
id("attribution").onclick = id("source").onclick = id("info").onclick = help;
id("dismiss").onclick = () => dialog.close();

function studioText() {
  const mode = s.mode;
  const options = [
    ["light", "Luz", "Light"],
    ["ages", "Año", "Year"],
    ["heights", "Altura", "Height"],
  ];
  options.forEach(([key, es, eng], i) => {
    const el = id(key);
    button(key, t(es, eng), t(es, eng));
    el.setAttribute("aria-pressed", mode === i);
    el.onclick = () => {
      s.mode = i;
      if (i) s.daylight = false;
      studioText();
      request();
    };
  });
  id("hour").ariaLabel = t("Luz simulada", "Simulated light");
  updateTime();
  id("rotation").ariaLabel = t("Girar la vista", "Rotate view");
  button(
    "turnLeft",
    t(
      "Girar a la izquierda · Mantén pulsado para continuar",
      "Turn left · Hold to keep turning",
    ),
    icon("left"),
  );
  button(
    "turnRight",
    t(
      "Girar a la derecha · Mantén pulsado para continuar",
      "Turn right · Hold to keep turning",
    ),
    icon("right"),
  );
  button(
    "sunPlay",
    s.daylight
      ? t("Pausar el sol", "Pause sunlight")
      : t("Animar el sol", "Animate sunlight"),
    icon(s.daylight ? "pause" : "play"),
  );
  id("sunPlay").setAttribute("aria-pressed", s.daylight);
  id("illumination").hidden = mode !== 0;
  id("legend").hidden = !mode;
  const labels =
    mode === 1
      ? ["<1900", "1900–39", "1940–69", "1970–99", "2000+"]
      : ["<10", "10–20", "20–35", "35–60", "60+ m"];
  const colors =
    mode === 1
      ? ["ff5430", "ffb340", "5ce0bd", "338fff", "c180ff"]
      : ["366ba6", "21bdc4", "f2d46e", "ff6e33", "ff266b"];
  id("legend").innerHTML = labels
    .map(
      (l, i) =>
        '<span style="border-color:#' + colors[i] + '">' + l + "</span>",
    )
    .join("");
  const label = s.orbit ? t("Parar", "Stop") : t("Girar", "Orbit");
  button(
    "orbit",
    label,
    icon(s.orbit ? "pause" : "play") + "<span>" + label + "</span>",
  );
  id("orbit").setAttribute("aria-pressed", s.orbit);
}
function updateTime() {
  const minutes = Math.round(s.hour * 60);
  const text =
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0");
  if (id("hourText").textContent === text) return;
  id("hour").value = s.hour;
  id("hour").setAttribute("aria-valuetext", text);
  id("hourText").textContent = text;
}
let turning = null;
function rotateBy(delta) {
  s.a = (s.a + delta) % (Math.PI * 2);
}
function turn(sign) {
  if (anim?.to.a != null) delete anim.to.a;
  if (s.orbit) {
    s.orbit = false;
    studioText();
  }
  rotateBy((sign * Math.PI) / 12);
  request();
}
for (const [key, sign] of [
  ["turnLeft", -1],
  ["turnRight", 1],
]) {
  const el = id(key);
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    turning = { sign, start: performance.now() + 240 };
    turn(sign);
  };
  el.onpointerup =
    el.onlostpointercapture =
    el.onpointercancel =
      () => {
        if (turning?.sign === sign) turning = null;
      };
  el.oncontextmenu = (e) => e.preventDefault();
  el.onclick = (e) => {
    if (!e.detail) turn(sign);
  };
}
window.addEventListener("blur", () => {
  turning = null;
});
id("sunPlay").onclick = () => {
  s.daylight = !s.daylight;
  studioText();
  last = performance.now();
  request();
};
id("hour").oninput = (e) => {
  s.daylight = false;
  s.hour = +e.target.value;
  studioText();
  request();
};
id("orbit").onclick = () => {
  s.orbit = !s.orbit;
  studioText();
  last = performance.now();
  request();
};
let setupFailed = false;
function initialize() {
  setupFailed = false;
  return setup(request).then(
    () => true,
    () => {
      setupFailed = true;
      request();
      return false;
    },
  );
}
let ready = initialize();
function retry() {
  if (setupFailed) ready = initialize();
  retryAssets();
}
const film = cinema({
  t,
  icon,
  button,
  request,
  reduce,
  retry,
  failed: () => setupFailed,
  solCard,
});
id("watch").onclick = () => {
  panel.hidden = id("results").hidden = true;
  film.open();
};
const openCard = postcards({
  maps,
  t,
  button,
  icon,
  ready: () => ready,
  retry,
  showMatches,
  loadAddresses,
  language: () => (en ? "en" : "es"),
  visit,
});
let draft;
function solCard() {
  openCard({
    x: 291,
    y: 257,
    w: 1000,
    a: 0,
    past: 1656,
    title: "Puerta del Sol",
  });
}
function visit(data) {
  draft = { ...data };
  free();
  clearFocus();
  Object.assign(s, {
    x: data.x,
    y: data.y,
    w: data.w,
    a: data.a,
    t: 0,
    pos: 10,
    past: data.past,
    build: false,
    compare: true,
    split: true,
    cx: innerWidth / 2,
    cy: innerHeight / 2,
  });
  id("past").value = s.past;
  copy();
}
id("camera").onclick = () => {
  panel.hidden = id("results").hidden = true;
  if (view === "intro") return solCard();
  const camera = { ...s, ...anim?.to };
  if (view === "story") {
    const [pos, x, y] = stories[chapter];
    Object.assign(camera, { x, y, w: 1000, a: 0, pos });
    automatic = false;
    playButton();
  } else pause();
  s.orbit = s.daylight = false;
  studioText();
  const { x, y, w, a } = camera;
  const nearby = places.find((p) => Math.hypot(p[1] - x, p[2] - y) < 35);
  const central = Math.max(Math.abs(x - 1000), Math.abs(y - 1000)) < 4500;
  const past =
    s.compare && s.past !== 2025
      ? s.past
      : maps[Math.round(camera.pos)] !== 2025
        ? maps[Math.round(camera.pos)]
        : (nearby?.[3] ?? (central ? 1927 : 1978));
  const same =
    draft && x === draft.x && y === draft.y && w === draft.w && a === draft.a;
  const names = [
    "Plaza Mayor",
    "Buen Retiro",
    "El Ensanche",
    "Salamanca",
    "Santiago Bernabéu",
    "Río Manzanares",
    "Madrid Río",
  ];
  const title =
    view === "story"
      ? names[chapter]
      : same && view === "free"
        ? draft.title
        : nearby?.[0] || "Madrid";
  openCard({ x, y, w, a, past, title });
};
function readLink() {
  if (["#minuto", "#minute"].includes(location.hash)) {
    en = location.hash === "#minute";
    copy();
    film.open();
    return;
  }
  const card = sharedCard(maps);
  if (!card) return;
  if (id("cinema").open) id("cinema").close();
  en = card.en;
  visit(card);
  openCard(card);
}
function clearSharedLink() {
  if (
    !location.hash.startsWith("#postal?") &&
    !["#minuto", "#minute"].includes(location.hash)
  )
    return;
  history.replaceState(null, "", languagePath() + location.search);
}
id("postcard").addEventListener("close", clearSharedLink);
id("postcard").addEventListener("close", request);
id("skip").onclick = () => id(view === "free" ? "resume" : "tour").focus();
id("cinema").addEventListener("close", clearSharedLink);
window.addEventListener("hashchange", readLink);
resize();
copy();
readLink();

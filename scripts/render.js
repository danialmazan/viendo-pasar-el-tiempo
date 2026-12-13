import { asset, tileURL } from "./assets";
import { mobileMap } from "./mobile-map";
import scenes from "./scenes.json";
export const itinerary = [
  "mayor",
  "retiro",
  "ensanche",
  "salamanca",
  "stadium",
  "motorway",
  "river",
  "opening",
];
import * as T from "three";
const canvas = document.querySelector("canvas");
export const gpu = !!canvas.getContext("webgl2", {
  antialias: true,
  alpha: false,
});
const renderer = gpu
  ? new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  : null;
const ctx = gpu ? null : canvas.getContext("2d");
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 60000),
  ground = new T.Scene(),
  city = new T.Scene();
const sun = new T.OrthographicCamera(-1200, 1200, 1200, -1200, 10, 20000);
const shadow = new T.WebGLRenderTarget(
  innerWidth < 700 ? 1024 : 2048,
  innerWidth < 700 ? 1024 : 2048,
);
shadow.depthTexture = new T.DepthTexture(shadow.width, shadow.height);
const uniforms = {
  date: { value: 2026 },
  cut: { value: new T.Vector4() },
  light: { value: new T.Matrix4() },
  depth: { value: shadow.depthTexture },
  eye: { value: new T.Vector3() },
  widthM: { value: 1 },
  mode: { value: 0 },
  direction: { value: new T.Vector3() },
  night: { value: 0 },
};
const vs = `attribute vec3 info;
 uniform float date;
 varying vec3 P; varying float built;
 varying vec2 uv0;
 void main(){
  P=position;built=info.x;
  P.y*=smoothstep(info.x-1.,info.x,date);
  uv0=info.yz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
 }`;
const clip = `uniform vec4 cut;
 bool inside(){
 if(cut.z==0.)return false;
 if(cut.z<0.)return gl_FragCoord.x<cut.x;
 return distance(gl_FragCoord.xy,cut.xy)<cut.z;}`;
const depthMat = new T.ShaderMaterial({
  vertexShader: vs,
  uniforms: { date: uniforms.date },
  fragmentShader: "void main(){gl_FragColor=vec4(1.);}",
  side: T.DoubleSide,
});
const buildings = new T.ShaderMaterial({
  uniforms,
  vertexShader: vs,
  side: T.DoubleSide,
  fragmentShader: `
 ${clip}
 varying vec3 P; varying float built;
 varying vec2 uv0;
 uniform mat4 light;
 uniform sampler2D depth;
 uniform vec3 eye;
 uniform float widthM;
 uniform float mode,night; uniform vec3 direction;
 float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){
 if(inside()||P.y<0.05)discard;
 vec3 n=normalize(cross(dFdx(P),dFdy(P)));
 vec3 l=normalize(direction);
 vec3 q=(light*vec4(P+n*.65,1.)).xyz*.5+.5;
 float lit=0.;
 for(int i=0;i<4;i++){
 vec2 o=(vec2(i%2,i/2)-.5)/vec2(textureSize(depth,0));
 lit+=.25*step(q.z-.00004,texture2D(depth,q.xy+o).x);}
 float top=step(0.,-uv0.x);
 float seed=fract(uv0.y*.173);
 float diffuse=max(0.,dot(n,l));
 vec3 base=mix(vec3(.085,.135,.18),vec3(.29,.335,.37),smoothstep(0.,24.,P.y));
 base+=vec3(.12,.087,.07)*(top+seed-.5);
 vec3 c=base+lit*(diffuse*vec3(.92,.56,.235)+vec3(.094,.059,.03))*(.74+.45*seed);
 if(top<.5){
 vec2 a=vec2(uv0.x/3.,P.y/3.35);
 float w=step(.24,fract(a.x))*step(fract(a.x),.73)*step(.3,fract(a.y))*step(fract(a.y),.82);
 c*=1.-w*.36;
 c+=w*step(.89,noise(floor(a)+floor(P.xz/70.)))*vec3(.64,.36,.1);
 c*=.64+.36*smoothstep(0.,uv0.y,P.y);
 c+=vec3(.28,.2,.11)*step(uv0.y-.55,P.y);
 }else{c+=.035*noise(floor(P.xz*.6));}
 float haze=smoothstep(.03,.78,length(P.xz-eye.xz)/widthM);
 c=mix(c,vec3(.24,.275,.32),haze*.38);
 if(mode>0.5){
 // Colour the standing stock by cadastral vintage or estimated roof height.
 float value=mode<1.5?built:uv0.y;
 vec3 tint=mode<1.5?
 (value<1900.?vec3(1.,.33,.18):value<1940.?vec3(1.,.69,.24):value<1970.?vec3(.36,.88,.74):value<2000.?vec3(.20,.58,1.):vec3(.76,.5,1.)):
 (value<10.?vec3(.21,.42,.65):value<20.?vec3(.13,.74,.77):value<35.?vec3(.95,.83,.43):value<60.?vec3(1.,.43,.2):vec3(1.,.15,.42));
 c=tint*(.31+.46*top+.17*lit+.25*diffuse)+c*.11;
 }else if(night>0.){
 vec3 midnight=vec3(.028,.052,.12)+vec3(.09,.17,.28)*(.45*top+.35*lit+.2*seed);
 if(top<.5){
 vec2 a=vec2(uv0.x/3.,P.y/3.35);
 vec2 f=fract(a);
 float pane=step(.24,f.x)*step(f.x,.75)*step(.28,f.y)*step(f.y,.84);
 float rnd=noise(floor(a)+floor(P.xz/70.));
 midnight+=pane*step(.54,rnd)*mix(vec3(1.,.47,.12),vec3(1.,.93,.65),rnd);
 midnight+=step(uv0.y-.65,P.y)*vec3(.2,.25,.38);
 }
 c=mix(c,midnight,night);
 }
 gl_FragColor=vec4(c,1.);
 }`,
});
const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const tiles = new Map(),
  streets = new Map(),
  blocks = new Map(),
  loader = new T.TextureLoader(),
  worker = gpu
    ? new Worker(new URL("worker.js?v=" + __RELEASE__, document.baseURI))
    : null;
let maps,
  districts = [],
  extra = [],
  keys,
  redraw,
  ratio,
  frame = 0,
  dirty = true,
  lastShadow = "",
  busy = 0;
export async function setup(fn) {
  redraw = fn;
  if (!location.hash) useTile(cueTile("opening"));
  const [sources, cityKeys, outlines, patches] = await Promise.all(
    ["maps", "city", "districts", "extra"].map((name) =>
      asset(name + ".json", "json"),
    ),
  );
  keys = new Set(cityKeys);
  districts = outlines;
  extra = [];
  streets.clear();
  for (const patch of patches) {
    const [year, x, y, , key] = patch;
    if (key.includes("_street_")) streets.set(year + "_" + x + "_" + y, key);
    else extra.push(patch);
  }
  maps = sources;
  redraw();
}
export function withinFlight(x, y) {
  if (!maps) return true;
  const [west, south, east, north] = maps[2025].box;
  return (
    x + 440000 >= west &&
    x + 440000 <= east &&
    y + 4474000 >= south &&
    y + 4474000 <= north
  );
}
canvas.addEventListener("webglcontextrestored", () => {
  dirty = true;
  resize();
  redraw?.();
});
export function retryAssets() {
  for (const [k, item] of tiles) if (item.failed) tiles.delete(k);
  for (const [k, block] of blocks) if (block.failed) blocks.delete(k);
  redraw();
}
export function cancelObsolete(all = false) {
  for (const [k, item] of tiles) {
    if (!item.image && !item.failed && (all || item.used < frame)) {
      tiles.delete(k);
      item.controller.abort();
    }
  }
}
export function resize() {
  ratio = Math.min(
    devicePixelRatio,
    2,
    Math.sqrt(4200000 / (innerWidth * innerHeight)),
  );
  if (gpu) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
  } else {
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
  }
}
if (worker)
  worker.onmessage = ({ data: { key, v, f } }) => {
    busy--;
    const block = blocks.get(key);
    if (block && v) {
      const geo = new T.BufferGeometry(),
        buf = new T.InterleavedBuffer(v, 6);
      geo.setAttribute("position", new T.InterleavedBufferAttribute(buf, 3, 0));
      geo.setAttribute("info", new T.InterleavedBufferAttribute(buf, 3, 3));
      geo.setIndex(new T.BufferAttribute(f, 1));
      block.mesh = new T.Mesh(geo, buildings);
      city.add(block.mesh);
      dirty = true;
    } else if (block) block.failed = true;
    redraw();
  };
function visible(x, y, size, s) {
  const dx = x + size / 2 - s.x,
    dy = y + size / 2 - s.y,
    co = Math.cos(s.a),
    si = Math.sin(s.a);
  const margin = size * 0.5 * (Math.abs(co) + Math.abs(si));
  return (
    Math.abs(dx * co + dy * si) < s.w * 0.51 + margin &&
    Math.abs(dy * co - dx * si) <
      (s.w * (s.aspect ?? innerHeight / innerWidth) * 0.51) / Math.cos(s.t) +
        margin +
        80
  );
}
function models(s, preload = false) {
  const candidates = [],
    radius = Math.min(8, Math.ceil((s.w / 500) * 1.5) + 1);
  for (let i = Math.floor(s.x / 500) - radius; i <= s.x / 500 + radius; i++)
    for (let j = Math.floor(s.y / 500) - radius; j <= s.y / 500 + radius; j++) {
      const key = i + "_" + j;
      if (keys.has(key) && visible(i * 500, j * 500, 500, s))
        candidates.push([
          key,
          Math.hypot(i * 500 + 250 - s.x, j * 500 + 250 - s.y),
        ]);
    }
  candidates.sort((a, b) => a[1] - b[1]);
  if (!preload)
    for (const b of blocks.values()) if (b.mesh) b.mesh.visible = false;
  let pending = false,
    failed = false;
  for (const [key] of candidates.slice(0, 49)) {
    if (!blocks.has(key)) {
      if (busy >= 3) {
        pending = true;
        continue;
      }
      busy++;
      blocks.set(key, {});
      worker.postMessage(key);
    }
    const b = blocks.get(key);
    b.used = frame;
    if (!b.mesh) pending = true;
    if (b.failed) failed = true;
    if (b.mesh && !preload) b.mesh.visible = true;
  }
  for (const [key, b] of blocks)
    if (blocks.size > 55 && b.used !== frame && b.mesh) {
      city.remove(b.mesh);
      b.mesh.geometry.dispose();
      blocks.delete(key);
    }
  if (preload) return failed ? "failed" : pending ? "waiting" : "ready";
  const id = [
    s.x,
    s.y,
    s.w,
    candidates
      .slice(0, 49)
      .map((t) => t[0])
      .sort()
      .join("/"),
    s.hour,
    innerWidth,
    innerHeight,
  ].join();
  if (!dirty && lastShadow === id) return failed;
  lastShadow = id;
  dirty = false;
  const r = s.w * Math.max(0.96, (innerHeight / innerWidth) * 1.24);
  Object.assign(sun, { left: -r, right: r, top: r, bottom: -r });
  const angle = ((s.hour - 12) * Math.PI) / 12;
  const dx = -Math.sin(angle) * 9000,
    dy = Math.max(1500, Math.cos(angle) * 12600 + 2350),
    dz = -3800;
  uniforms.direction.value.set(dx, dy, dz);
  sun.position.set(s.x + dx, dy, -s.y + dz);
  sun.lookAt(s.x, 0, -s.y);
  sun.updateProjectionMatrix();
  sun.updateMatrixWorld();
  uniforms.light.value.multiplyMatrices(
    sun.projectionMatrix,
    sun.matrixWorldInverse,
  );
  renderer.setRenderTarget(shadow);
  city.overrideMaterial = depthMat;
  renderer.clear();
  renderer.render(city, sun);
  city.overrideMaterial = null;
  renderer.setRenderTarget(null);
  return failed;
}
function texture(id, x, y, size) {
  const item = { used: frame, controller: new AbortController() };
  tiles.set(id, item);
  const ready = (tex) => {
    if (tiles.get(id) !== item) {
      tex.dispose?.();
      return;
    }
    item.image = tex.image || tex;
    if (gpu)
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (gpu) {
      const mat = new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        transparent: true,
        uniforms: {
          map0: { value: tex },
          cut: uniforms.cut,
          opacity0: { value: 1 },
          kind: { value: 0 },
          style3: { value: 0 },
          night: uniforms.night,
        },
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `
 ${clip}
 varying vec2 v;
 uniform sampler2D map0;
 uniform float opacity0,kind,style3,night;
 void main(){
 if((cut.w>0.)!=inside())discard;
 vec4 pic=texture2D(map0,v);
 vec3 c=pic.rgb;
 float g=dot(c,vec3(.3,.59,.11));
 if(kind==1.)c=vec3(.06,.085,.12)+vec3(1.,.87,.67)*(g*1.23-.13);
 if(kind==2.)c=mix(c,vec3(g),.18)*1.07;
 c=mix(c,vec3(.048,.094,.144)+vec3(.68,.53,.42)*g*g,style3);
 if(style3>0.)c=mix(c,vec3(.015,.033,.08)+vec3(.8,.35,.08)*g*.54,night);
 gl_FragColor=vec4(c,pic.a*opacity0);
 }`,
      });
      const mesh = (item.mesh = new T.Mesh(plane, mat));
      mesh.scale.set(size, 1, size);
      mesh.position.set(x + size / 2, 0, -y - size / 2);
      ground.add(mesh);
    }
    redraw();
  };
  const url = tileURL(id);
  if (gpu && window.createImageBitmap) {
    asset(url, "blob", item.controller.signal)
      .then((blob) =>
        createImageBitmap(blob, {
          imageOrientation: "flipY",
          premultiplyAlpha: "none",
        }),
      )
      .then((bitmap) => {
        if (tiles.get(id) !== item) {
          bitmap.close();
          return;
        }
        const tex = new T.Texture(bitmap);
        tex.needsUpdate = true;
        ready(tex);
      })
      .catch(() => {
        if (item.controller.signal.aborted) return;
        item.failed = true;
        redraw();
      });
  } else if (gpu)
    loader.load(url, ready, undefined, () => {
      item.failed = true;
      redraw();
    });
  else {
    const im = new Image();
    im.onload = () => ready(im);
    im.onerror = () => {
      item.failed = true;
      redraw();
    };
    im.src = url;
  }
  return item;
}
export function tilePlan(year, s, opaque = true) {
  const source = maps[year];
  // The municipal Serie B mosaic is displaced relative to ETRS89.
  // Correct all of its levels equally, including previews and comparison passes.
  const dx = year === 1957 ? -109 : 0,
    dy = year === 1957 ? -207 : 0;
  const height = s.w * (s.aspect ?? innerHeight / innerWidth) / Math.cos(s.t);
  const radius = 0.51 * Math.hypot(s.w, height);
  const central =
    Math.max(Math.abs(s.x - dx - 1000), Math.abs(s.y - dy - 1000)) + radius <
    5000;
  const preview = central
    ? [-4000 + dx, -4000 + dy, 10000, year + "_preview"]
    : [-16000 + dx, -16000 + dy, 36000, year + "_-16000_-16000"];
  const wanted = [];
  function add(x, y, d, id) {
    if (visible(x + dx, y + dy, d, s)) wanted.push([x + dx, y + dy, d, id]);
  }
  if (!s.fast && s.w < 9500) {
    if (!central && [1978, 1999, 2025].includes(year))
      for (const [x, y] of districts)
        add(x, y, 4000, year + "_district_" + x + "_" + y);
    if (s.w < 5900)
      for (const [x, y, d] of source.tiles)
        if (d === 2000) add(x, y, d, year + "_" + x + "_" + y);
    if (opaque && [1927, 2025, 1656].includes(year) && s.w < 1300)
      for (let x = -1000; x < 2000; x += 1000)
        for (let y = -1000; y < 2000; y += 1000)
          add(x, y, 1000, year + "_detail_" + x + "_" + y);
    // Search only the grid cells near the viewport. Bound the long edge on
    // portrait and tilted views to keep texture memory under control.
    if (opaque && year >= 1927 && !s.moving && s.w < 1300 && height < 2200) {
      const cx = s.x - dx, cy = s.y - dy, reach = radius + 80;
      const start = (c) => Math.floor((c - reach) / 1000) * 1000;
      for (let x = start(cx); x < cx + reach; x += 1000)
        for (let y = start(cy); y < cy + reach; y += 1000) {
          const key = streets.get(year + "_" + x + "_" + y);
          if (key) add(x, y, 1000, key);
        }
    }
    for (const [k, x, y, d, id] of extra) {
      if (
        k !== year ||
        (d === 4000 && central) ||
        (d === 1000 && s.w > 2350) ||
        (d === 1800 && s.w > 2400)
      )
        continue;
      add(x, y, d, id);
    }
  }
  // Prefer the sharpest complete coverage. Preserve loaded tiles while neighbours stream in.
  const distance = ([x, y, d]) => Math.hypot(s.x - x - d / 2, s.y - y - d / 2);
  wanted.sort((a, b) => a[2] - b[2] || distance(a) - distance(b));
  return { wanted, preview, central, box: source.box, dx, dy };
}
// A quick overview already backs the image while the sharp tiles arrive.
// Avoid downloading intermediate layers when every visible cell is supplied.
function phoneLayers(wanted, s, dx, dy) {
  const available = new Set();
  for (const tile of wanted) {
    const [x, y, d, key] = tile;
    if ((d === 1000 && key.includes("_detail_") && s.w >= 600) ||
        (d >= 1800 && s.w >= d * 0.72))
      tile[3] = "phone/" + key;
    if (d === 1000 && !tiles.get(tile[3])?.failed)
      available.add(x + "," + y);
  }
  if (!available.size) return wanted;
  return wanted.filter(([x, y, d]) => {
    if (d === 1000) return true;
    const start = (v, shift) => Math.floor((v - shift) / 1000) * 1000 + shift;
    for (let u = start(x, dx); u < x + d; u += 1000)
      for (let v = start(y, dy); v < y + d; v += 1000)
        if (visible(u, v, 1000, s) && !available.has(u + "," + v)) return true;
    return false;
  });
}
function cueTile(name) {
  const [, x, y, side] = scenes[name];
  const small = innerWidth <= 680 && name !== "opening";
  return [x, y, side, "quick/" + name + (small ? "-small" : "")];
}
function useTile([x, y, side, key]) {
  const item = tiles.get(key) || texture(key, x, y, side);
  item.used = frame;
  return item;
}
// A scene needs its actual photograph and, for the closing shot, its buildings.
export function prepare(name, cityView) {
  if (!maps) return "waiting";
  const photo = useTile(cueTile(name));
  const status = cityView && gpu ? models(cityView, true) : "ready";
  if (photo.failed || status === "failed") return "failed";
  return photo.image ? status : "waiting";
}
function raster(year, opacity, s, order, style) {
  const cue = s.cues?.find((name) => scenes[name][0] === year);
  let { wanted, preview, central, dx, dy } = tilePlan(year, s, opacity >= 0.999);
  if (cue) {
    wanted = [];
    preview = cueTile(cue);
  } else if (wanted.length || s.fast) {
    preview[3] = "quick/" + preview[3];
    useTile(preview);
    if (innerWidth <= 680) {
      wanted = phoneLayers(wanted, s, dx, dy);
      if (s.moving) wanted = wanted.filter(([, , , key]) => tiles.has(key));
    }
  }
  let list = [],
    waiting = false;
  for (const item of wanted.slice(0, innerWidth < 700 ? 12 : 18)) {
    const [x, y, d, id] = item;
    if (
      list.some(
        ([u, v, size]) =>
          x >= u && x + d <= u + size && y >= v && y + d <= v + size,
      )
    )
      continue;
    const t = useTile(item);
    if (t.image) list.push(item);
    else waiting = true;
  }
  // A translucent pass needs one non-overlapping resolution to preserve the blend factor.
  if (opacity < 0.999) {
    list = list.filter((t) => t[2] === 2000);
    if (!central || waiting || !list.length) list = [preview];
  } else if (!list.length || waiting || !central || s.moving || s.w >= 5900 || list.length < wanted.length)
    list.push(preview);
  list.reverse();
  let ready = false;
  for (const [x, y, d, id] of list) {
    const t = useTile([x, y, d, id]);
    if (!t.image) continue;
    ready = true;
    if (gpu) {
      const m = t.mesh;
      m.visible = true;
      m.renderOrder =
        order * 10 +
        (d >= 10000 ? 0 : d === 4000 ? 1 : d === 2000 ? 2 : d === 1800 ? 3 : 4);
      const u = m.material.uniforms;
      u.opacity0.value = opacity;
      u.kind.value = year >= 1927 && year < 1999 ? 1 : year >= 1999 ? 2 : 0;
      u.style3.value = style;
    } else {
      ctx.globalAlpha = opacity;
      ctx.drawImage(t.image, x, -y - d, d, d);
    }
  }
  return ready;
}
function pass(s, a, b, mix, past, style) {
  if (gpu) {
    for (const t of tiles.values()) if (t.mesh) t.mesh.visible = false;
    uniforms.cut.value.w = +past;
  } else {
    ctx.save();
    if (past) {
      ctx.beginPath();
      if (s.split) ctx.rect(0, 0, s.cx * ratio, canvas.height);
      else ctx.arc(s.cx * ratio, s.cy * ratio, s.r * ratio, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#13202a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(canvas.width / s.w, (canvas.width / s.w) * Math.cos(s.t));
    ctx.rotate(s.a);
    ctx.translate(-s.x, s.y);
  }
  let ready = false;
  if (mix < 0.999) ready = raster(a, 1, s, 0, style);
  if (mix > 0.001) ready = raster(b, ready ? mix : 1, s, 2, style) || ready;
  if (gpu) renderer.render(ground, camera);
  else ctx.restore();
  return ready;
}
export function buildingLimit() {
  return Math.min(3200, (3500 * innerWidth) / innerHeight);
}
export function draw(s, pins) {
  if (!maps) return {};
  frame++;
  const h = (s.w * innerHeight) / innerWidth,
    model = gpu && s.build && s.w < buildingLimit();
  let failed = false;
  if (gpu) {
    Object.assign(camera, {
      left: -s.w / 2,
      right: s.w / 2,
      top: h / 2,
      bottom: -h / 2,
    });
    camera.position.set(
      s.x + Math.sin(s.a) * Math.sin(s.t) * 28000,
      Math.cos(s.t) * 28000,
      -s.y + Math.cos(s.a) * Math.sin(s.t) * 28000,
    );
    camera.up.set(-Math.sin(s.a), 0, -Math.cos(s.a));
    camera.lookAt(s.x, 0, -s.y);
    camera.updateProjectionMatrix();
    uniforms.cut.value.set(
      s.cx * ratio,
      (innerHeight - s.cy) * ratio,
      s.compare ? (s.split ? -1 : s.r * ratio) : 0,
      0,
    );
    uniforms.date.value = s.year;
    uniforms.mode.value = s.mode;
    uniforms.night.value =
      model && s.mode === 0
        ? Math.min(1, Math.max(0, (8 - s.hour) / 2, (s.hour - 17) / 3))
        : 0;
    uniforms.eye.value.set(s.x, 0, -s.y);
    uniforms.widthM.value = s.w;
    renderer.autoClear = false;
    renderer.setClearColor(0x13202a);
    renderer.clear();
  } else ctx.clearRect(0, 0, canvas.width, canvas.height);
  let ready = pass(
    s,
    s.a0,
    s.a1,
    s.mix,
    false,
    model ? 0.92 * Math.max(0, Math.min(1, (s.year - 1770) / 150)) : 0,
  );
  if (model) {
    failed = models(s);
    renderer.render(city, camera);
  }
  if (s.compare) {
    if (gpu) {
      // Clear the lens independently so transparent archive edges never reveal modern imagery.
      blank.uniforms.cut = uniforms.cut;
      renderer.render(blankMesh, camera);
    }
    ready = pass(s, s.past, s.past, 0, true, 0) && ready;
  }
  if (pins) mobileMap(renderer, camera, ctx, s, pins);
  for (const name of s.upcoming || []) prepare(name);
  if (s.warm) models(s.warm, true);
  cancelObsolete();
  for (const [k, t] of tiles)
    if (t.used === frame && t.failed) failed = true;
    else if (tiles.size > 14 && t.used < frame) {
      if (t.mesh) {
        ground.remove(t.mesh);
        t.image.close?.();
        t.mesh.material.uniforms.map0.value.dispose();
        t.mesh.material.dispose();
      }
      tiles.delete(k);
    }
  const [a, b, c, d] = maps[s.compare ? s.past : s.mix < 0.5 ? s.a0 : s.a1].box;
  return {
    ready,
    failed,
    model,
    out:
      s.x + 440000 < a ||
      s.x + 440000 > c ||
      s.y + 4474000 < b ||
      s.y + 4474000 > d,
  };
}
const blank = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: { cut: uniforms.cut },
  vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader:
    clip +
    "void main(){if(!inside())discard;gl_FragColor=vec4(.074,.125,.165,1.);}",
});
const blankMesh = new T.Mesh(new T.PlaneGeometry(2, 2), blank);
blankMesh.frustumCulled = false;
export function inspect(x, y) {
  if (!gpu) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(
    { x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 },
    camera,
  );
  for (const hit of ray.intersectObjects(
    city.children.filter((m) => m.visible),
    false,
  )) {
    const a = hit.object.geometry.attributes.info;
    const year = a.getX(hit.face.a);
    if (year <= uniforms.date.value)
      return [year, Math.round(a.getZ(hit.face.a) / 3.35)];
  }
}

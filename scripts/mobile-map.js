import * as T from "three";
import outline from "./boundary.json";

// A fixed world-space edge covers the different JPEG and WebP tile backgrounds.
const extent = 100000;
let outside, path;
function mask(renderer, camera, ctx, s) {
  if (renderer) {
    if (!outside) {
      const area = new T.Shape();
      area.moveTo(-extent, -extent);
      area.lineTo(extent, -extent);
      area.lineTo(extent, extent);
      area.lineTo(-extent, extent);
      area.closePath();
      area.holes.push(new T.Path(outline.map(([x, y]) => new T.Vector2(x, y))));
      outside = new T.Mesh(
        new T.ShapeGeometry(area).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0x13202a,
          depthTest: false,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
    }
    renderer.render(outside, camera);
  } else {
    if (!path) {
      path = new Path2D();
      path.rect(-extent, -extent, extent * 2, extent * 2);
      path.moveTo(...outline[0]);
      for (const [x, y] of outline) path.lineTo(x, y);
      path.closePath();
    }
    ctx.save();
    const scale = ctx.canvas.width / s.w;
    ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.scale(scale, scale * Math.cos(s.t));
    ctx.rotate(s.a);
    ctx.scale(1, -1);
    ctx.translate(-s.x, -s.y);
    ctx.fillStyle = "#13202a";
    ctx.fill(path, "evenodd");
    ctx.restore();
  }
}

const markers = new T.Scene();
const labels = new Map();
const font = "600 16px CG, serif";
function artwork(name) {
  const image = document.createElement("canvas");
  const pen = image.getContext("2d");
  pen.font = font;
  const w = name ? Math.ceil(pen.measureText(name).width) + 32 : 28;
  const h = name ? 84 : 28;
  image.width = w * 2;
  image.height = h * 2;
  pen.scale(2, 2);
  pen.translate(w / 2, h - 14);
  if (name) {
    pen.font = font;
    pen.textAlign = "center";
    pen.fillStyle = "#fff7e7";
    pen.shadowColor = "#000";
    pen.shadowBlur = 7;
    for (let i = 0; i < 3; i++) pen.fillText(name, 0, -42);
    const line = pen.createLinearGradient(0, -36, 0, 0);
    line.addColorStop(0, "#ffcf8800");
    line.addColorStop(1, "#ffcf88");
    pen.fillStyle = line;
    pen.fillRect(-0.5, -36, 1, 36);
  }
  pen.shadowColor = "#f69938";
  pen.shadowBlur = 14;
  for (const [r, color] of [
    [name ? 8 : 5, name ? "#ffc87055" : "#13151596"],
    [3.5, "#ffcf88"],
  ]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(0, 0, r, 0, 2 * Math.PI);
    pen.fill();
  }
  return image;
}

// Project each sprite with the very same camera and framebuffer as the streets.
// The DOM buttons provide touch targets and accessible names only.
export function mobileMap(renderer, camera, ctx, s, pins) {
  mask(renderer, camera, ctx, s);
  const used = new Set();
  let index = 0;
  for (const pin of pins) {
    if (pin.hidden) continue;
    const name = pin.classList.contains("dot") ? "" : pin.title;
    if (!labels.has(name)) labels.set(name, { image: artwork(name) });
    used.add(name);
    const art = labels.get(name);
    const w = art.image.width / 2,
      h = art.image.height / 2;
    if (renderer) {
      if (!art.material) {
        const map = new T.CanvasTexture(art.image);
        map.colorSpace = T.SRGBColorSpace;
        art.material = new T.SpriteMaterial({
          map,
          depthTest: false,
          depthWrite: false,
        });
      }
      if (!markers.children[index]) markers.add(new T.Sprite(art.material));
      const sprite = markers.children[index++];
      sprite.material = art.material;
      sprite.center.set(0.5, 14 / h);
      sprite.position.set(pin.p[1], 0, -pin.p[2]);
      sprite.scale.set((w * s.w) / innerWidth, (h * s.w) / innerWidth, 1);
      sprite.frustumCulled = false;
    } else {
      ctx.save();
      ctx.scale(ctx.canvas.width / innerWidth, ctx.canvas.height / innerHeight);
      ctx.drawImage(
        art.image,
        parseFloat(pin.style.left) - w / 2,
        parseFloat(pin.style.top) - h + 14,
        w,
        h,
      );
      ctx.restore();
    }
  }
  while (markers.children.length > index)
    markers.remove(markers.children[index]);
  if (index) renderer.render(markers, camera);
  for (const [name, art] of labels) {
    if (used.has(name)) continue;
    art.material?.map.dispose();
    art.material?.dispose();
    labels.delete(name);
  }
}

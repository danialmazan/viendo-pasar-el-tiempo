import { asset } from "./assets";
import earcut from "earcut";
onmessage = async ({ data: key }) => {
  try {
    const [i, j] = key.split("_").map(Number);
    const data = new Int16Array(
      await asset("city/" + key + ".bin", "arrayBuffer"),
    );
    const vertices = [],
      indices = [];
    for (let k = 0; k < data.length;) {
      const year = data[k++],
        h = data[k++] * 3.35,
        rings = data[k++],
        xy = [],
        holes = [];
      let start = 0;
      for (let r = 0; r < rings; r++) {
        const n = data[k++];
        if (r) holes.push(start);
        for (let p = 0; p < n; p++)
          xy.push(i * 500 + data[k++] / 10, -j * 500 - data[k++] / 10);
        for (let p = 0; p < n; p++) {
          let a = (start + p) * 2,
            b = (start + ((p + 1) % n)) * 2,
            v = vertices.length / 6;
          const x = xy[a],
            z = xy[a + 1],
            u = xy[b],
            w = xy[b + 1],
            l = Math.hypot(u - x, w - z);
          if (!l) continue;
          for (let [X, Z, Y, D] of [
            [x, z, 0, 0],
            [u, w, 0, l],
            [x, z, h, 0],
            [u, w, h, l],
          ])
            vertices.push(X, Y, Z, year, D, h);
          indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
        }
        start += n;
      }
      const v = vertices.length / 6;
      for (let p = 0; p < xy.length; p += 2)
        vertices.push(xy[p], h, xy[p + 1], year, -1, h);
      for (const a of earcut(xy, holes)) indices.push(v + a);
    }
    const v = new Float32Array(vertices),
      f = new Uint32Array(indices);
    postMessage({ key, v, f }, [v.buffer, f.buffer]);
  } catch {
    postMessage({ key });
  }
};

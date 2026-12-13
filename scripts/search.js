const types = {
  CALLE: "CL",
  CL: "CL",
  "C/": "CL",
  PLAZA: "PZ",
  PZ: "PZ",
  AVENIDA: "AV",
  AVDA: "AV",
  AV: "AV",
  PASEO: "PS",
  PS: "PS",
  GLORIETA: "GL",
  GL: "GL",
  RONDA: "RD",
  RD: "RD",
  CAMINO: "CM",
  CM: "CM",
  CARRETERA: "CR",
  CR: "CR",
  TRAVESIA: "TR",
  TR: "TR",
  PASAJE: "PJ",
  PJ: "PJ",
};
export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/^C\/\s*/, "C/ ")
    .replace(/[,º.]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
function street(text) {
  const tokens = text.split(" ");
  const type = types[tokens[0]];
  if (type) tokens.shift();
  const name = tokens.join(" ").replace(/^(DE (LA |LOS |LAS |EL )?|DEL )/, "");
  return { type, name };
}
export function indexAddresses(rows) {
  return Object.entries(rows).map(([label, numbers]) => ({
    label,
    numbers,
    ...street(normalize(label)),
  }));
}
export function matches(query, places, addresses = []) {
  const q = normalize(query);
  const number = q.match(/ (?:N[º°]? )?(\d+[A-Z]?)$/)?.[1];
  const { type, name } = street(q.replace(/ (?:N[º°]? )?\d+[A-Z]?$/, ""));
  const results = [];
  for (const p of places) {
    const label = normalize(p[0]);
    if (label === q) results.push({ p, score: 0 });
    else if (!number && (label.includes(q) || normalize(p[6]).includes(q)))
      results.push({ p, score: 2 });
  }
  if (name)
    for (const row of addresses) {
      if ((type && row.type !== type) || !row.name.includes(name)) continue;
      const point = number
        ? row.numbers.find((a) => a[0] === number)
        : row.numbers[Math.floor(row.numbers.length / 2)];
      if (!point) continue;
      const label = row.label + (number ? " " + number : "");
      results.push({
        p: [label, point[1], point[2]],
        score: row.name === name ? 1 : 3 + row.name.length,
      });
    }
  results.sort((a, b) => a.score - b.score);
  // A numbered address requires an exact match. Ambiguous results need a choice.
  const unambiguous =
    results.length &&
    results[0].score !== results[1]?.score &&
    (!number || results[0].score <= 1);
  return { items: results.slice(0, 9).map((r) => r.p), unambiguous };
}

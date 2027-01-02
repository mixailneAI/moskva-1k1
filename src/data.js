export const O = { lat: 55.752, lon: 37.6175 };
const K = 111320, KX = K * Math.cos(O.lat * Math.PI / 180), DY = .006, DX = .01;
export const toXY = (lat, lon) => [(lon - O.lon) * KX, (lat - O.lat) * K];
export const tileOf = (x, y) => [Math.floor((O.lat + y / K) / DY), Math.floor((O.lon + x / KX) / DX)];
export function outlineSignature(rings) {
  return rings.map(r => {
    const points = r.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let hash = 2166136261, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of points) {
      hash = Math.imul(hash ^ x, 16777619);
      hash = Math.imul(hash ^ y, 16777619);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return `${points.length}:${points[0]?.[0]},${minY},${points.at(-1)?.[0]},${maxY}:${hash >>> 0}`;
  }).sort().join('|');
}
export function uniqueBuildingOutlines(items) {
  const winners = new Map(), keys = new Map();
  const score = tags => Object.keys(tags).length + (tags.height ? 4 : 0) + (tags['building:levels'] ? 2 : 0) + (tags['roof:shape'] ? 2 : 0);
  for (const f of items) {
    if (!f.t.building || f.t['building:part'] || !f.outer?.[0]?.length) continue;
    const key = outlineSignature([...f.outer, ...f.inner]);
    keys.set(f, key);
    const current = winners.get(key);
    if (!current || score(f.t) > score(current.t)) winners.set(key, f);
  }
  return items.filter(f => !keys.has(f) || winners.get(keys.get(f)) === f);
}
export async function loadTile(name) {
  const r = await fetch(`./tiles/${name}.json`);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

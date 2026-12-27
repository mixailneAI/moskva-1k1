export const O = { lat: 55.752, lon: 37.6175 };
const K = 111320, KX = K * Math.cos(O.lat * Math.PI / 180), DY = .006, DX = .01;
export const toXY = (lat, lon) => [(lon - O.lon) * KX, (lat - O.lat) * K];
export const tileOf = (x, y) => [Math.floor((O.lat + y / K) / DY), Math.floor((O.lon + x / KX) / DX)];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
function rings(parts) {
  const out = [], q = parts.map(p => p.slice());
  while (q.length) {
    let r = q.pop();
    for (let i = 0; i < q.length && !same(r[0], r.at(-1)); i++) {
      let s = q[i];
      if (same(r.at(-1), s.at(-1))) s = s.slice().reverse();
      if (same(r.at(-1), s[0])) { r = r.concat(s.slice(1)); q.splice(i, 1); i = -1; }
    }
    if (r.length > 3 && same(r[0], r.at(-1))) out.push(r.slice(0, -1));
  }
  return out;
}
export async function loadTile(i, j) {
  const b = [i * DY, j * DX, (i + 1) * DY, (j + 1) * DX].map(v => v.toFixed(3)).join();
  const q = `[out:json][timeout:60];(nwr[building](${b});nwr["building:part"](${b});way[highway](${b});way[barrier=city_wall](${b});nwr[natural=water](${b});nwr[leisure~"park|garden"](${b}););out geom;`;
  const url = 'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q);
  const cache = await globalThis.caches?.open('moskva-v1');
  let res = await cache?.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error('Overpass ' + res.status);
    await cache?.put(url, res.clone());
  }
  const xy = p => toXY(p.lat, p.lon);
  return (await res.json()).elements.map(e => {
    const id = e.type + e.id, t = e.tags || {};
    if (e.type === 'way' && e.geometry) { const line = e.geometry.map(xy); return { id, t, line, outer: rings([line]), inner: [] }; }
    const role = r => rings((e.members || []).filter(m => m.role === r && m.geometry).map(m => m.geometry.map(xy)));
    return { id, t, outer: role('outer'), inner: role('inner') };
  });
}

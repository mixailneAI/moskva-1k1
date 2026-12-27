export const O = { lat: 55.752, lon: 37.6175 };
const K = 111320, KX = K * Math.cos(O.lat * Math.PI / 180), DY = .006, DX = .01;
export const toXY = (lat, lon) => [(lon - O.lon) * KX, (lat - O.lat) * K];
export const tileOf = (x, y) => [Math.floor((O.lat + y / K) / DY), Math.floor((O.lon + x / KX) / DX)];
export async function loadTile(name) {
  const r = await fetch(`./tiles/${name}.json`);
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

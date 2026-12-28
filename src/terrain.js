let d, m;
export async function loadDem() {
  try {
    m = await (await fetch('./tiles/dem.json')).json();
    d = new Int16Array(await (await fetch('./tiles/dem.bin')).arrayBuffer());
  } catch { d = null; }
}
export function H(x, y) {
  if (!d) return 0;
  const fx = Math.max(0, Math.min(m.nx - 1.001, (x - m.x0) / 50)), fy = Math.max(0, Math.min(m.ny - 1.001, (y - m.y0) / 50));
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, g = (p, q) => d[q * m.nx + p];
  return ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b) / 10;
}

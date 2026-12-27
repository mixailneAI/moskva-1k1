import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const night = { value: 0 }, snow = { value: 0 };
export function inside([x, y], r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
const grid = new Map(), cell = v => Math.floor(v / 50);
export const blocked = (x, y) => (grid.get(cell(x) + ',' + cell(y)) || []).some(r => inside([x, y], r));
function solid(r) {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  for (let i = cell(Math.min(...xs)); i <= cell(Math.max(...xs)); i++)
    for (let j = cell(Math.min(...ys)); j <= cell(Math.max(...ys)); j++) {
      const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r);
    }
}
function paint(g, color) {
  const c = new THREE.Color(), n = g.attributes.position.count;
  try { c.setStyle(color); } catch { c.set('#c9b8a0'); }
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const vec = r => r.map(p => new THREE.Vector2(...p));
function slab(outer, holes, from, to, color) {
  const s = new THREE.Shape(vec(outer));
  s.holes = holes.filter(h => inside(h[0], outer)).map(h => new THREE.Path(vec(h)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(to - from, .01), bevelEnabled: false });
  return paint(g.rotateX(-Math.PI / 2).translate(0, from, 0), color);
}
// купола, шатры и пирамидальные крыши
function roof(r, shape, base, h, color) {
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length;
  const R = r.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / r.length;
  const profile = shape === 'onion' ? [[.8, 0], [1.15, .25], [.95, .5], [.4, .72], [.08, .9], [0, 1]]
    : shape === 'dome' ? [[1, 0], [.92, .4], [.7, .7], [.38, .92], [0, 1]] : [[1, 0], [0, 1]];
  const g = new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a * R, b * (h || R * 1.4))), shape === 'pyramidal' ? Math.max(4, Math.min(r.length, 8)) : 16);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  return paint(flat.translate(cx, base, -cy), color);
}
function ribbon(line, w, y, color) {
  const p = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2;
    const q = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
    for (const k of [0, 1, 2, 0, 2, 3]) p.push(q[k][0], y, -q[k][1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  return paint(g, color);
}

export function build(items) {
  const group = new THREE.Group(), roads = group.userData.roads = [];
  const houses = [], flat = [], palette = ['#d9c7a3', '#c98f6b', '#e4ded0', '#b9a58c', '#d6b15e', '#a8b5a0'];
  const parts = items.filter(f => f.t['building:part'] && f.outer[0]).map(f => f.outer[0][0]);
  items.forEach((f, n) => {
    const t = f.t;
    if (t.tunnel || +t.layer < 0 || t.location === 'underground') return;
    if (t.barrier === 'city_wall' && f.line) return houses.push(ribbonWall(f.line));
    if (t.highway && f.line && t.area !== 'yes') return roads.push({ line: f.line, walk: /foot|path|steps|pedestrian/.test(t.highway) }), flat.push(ribbon(f.line, /primary|secondary|trunk/.test(t.highway) ? 14 : /foot|path|steps/.test(t.highway) ? 2.5 : 7, .6, '#55565a'));
    for (const r of f.outer) {
      if (t.natural === 'water') flat.push(slab(r, f.inner, 0, .4, '#3d6478'));
      else if (t.leisure) flat.push(slab(r, f.inner, 0, .2, '#5f7f4a'));
      else if (t.building || t['building:part']) {
        // контур с детальными частями не рисуем, чтобы они не тонули в коробке
        if (!t['building:part'] && parts.some(p => inside(p, r))) { solid(r); continue; }
        const h = parseFloat(t.height) || (parseFloat(t['building:levels']) || 3 + n % 3) * 3.2;
        const min = parseFloat(t.min_height) || (parseFloat(t['building:min_level']) || 0) * 3.2;
        const shaped = /onion|dome|pyramidal|cone/.test(t['roof:shape']);
        const rh = shaped ? Math.min(parseFloat(t['roof:height']) || (h - min) * .5, h - min) : 0;
        const color = t['building:colour'] || palette[n % palette.length];
        houses.push(slab(r, f.inner, min, h - rh, color));
        if (shaped) houses.push(roof(r, t['roof:shape'], h - rh, rh, t['roof:colour'] || color));
        if (min < 2) solid(r);
      }
    }
  });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // окна считаются в шейдере, без текстур
  mat.onBeforeCompile = s => {
    s.uniforms.night = night; s.uniforms.snow = snow;
    s.vertexShader = 'varying vec3 wp; varying vec3 wn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position; wn=normal;');
    s.fragmentShader = 'uniform float night; uniform float snow; varying vec3 wp; varying vec3 wn;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.85,.88,.93)*(1.-night*.7),snow*step(.7,abs(wn.y)));
      if(abs(wn.y)<.3){ vec2 u=vec2(dot(wp.xz,vec2(-wn.z,wn.x))/3., wp.y/3.2); vec2 f=fract(u);
      if(f.x>.3&&f.x<.75&&f.y>.3&&f.y<.8){ float lit=step(.65,fract(sin(dot(floor(u),vec2(12.9,78.2)))*43758.5));
      gl_FragColor.rgb=mix(gl_FragColor.rgb*.6, vec3(1.,.78,.4), lit*night); }}`);
  };
  for (const list of [houses, flat]) if (list.length) group.add(new THREE.Mesh(mergeGeometries(list), mat));
  return group;

  function ribbonWall(line) {
    const walls = line.slice(1).map((b, i) => {
      const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / l * 2, ny = (b[0] - a[0]) / l * 2;
      const r = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
      solid(r);
      return slab(r, [], 0, 12, '#9b3b2e');
    });
    return mergeGeometries(walls);
  }
}

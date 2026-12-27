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

const tree = mergeGeometries([paint(new THREE.CylinderGeometry(.3, .4, 3, 5).translate(0, 1.5, 0).toNonIndexed(), '#5b4634'), paint(new THREE.IcosahedronGeometry(3, 1).translate(0, 5, 0), '#4f7a3a')]);
export function build(items) {
  const group = new THREE.Group(), roads = group.userData.roads = [];
  const houses = [], flat = [], palette = ['#d8b878', '#c9a58a', '#d9d2c4', '#b7b3ad', '#a9584a', '#c7c9c2', '#e0c9a0', '#9fb0a6'], trees = [];
  items.forEach((f, n) => {
    const t = f.t;
    if (t.tunnel || +t.layer < 0 || t.location === 'underground') return;
    if (t.barrier === 'city_wall' && f.line) return houses.push(ribbonWall(f.line));
    if (t.highway && f.line && t.area !== 'yes') {
      if (!/foot|path|steps|pedestrian|service/.test(t.highway)) flat.push(ribbon(f.line, /primary|secondary|trunk/.test(t.highway) ? 20 : 12, .45, '#a5a198'));
      if (/primary|secondary|trunk/.test(t.highway)) dashes(f.line);
      return roads.push({ line: f.line, walk: /foot|path|steps|pedestrian/.test(t.highway) }), flat.push(ribbon(f.line, /primary|secondary|trunk/.test(t.highway) ? 14 : /foot|path|steps/.test(t.highway) ? 2.5 : 7, .6, '#45474d'));
    }
    for (const r of f.outer) {
      if (t.natural === 'water') flat.push(slab(r, f.inner, 0, .4, '#3d6478'));
      else if (t.leisure) {
        flat.push(slab(r, f.inner, 0, .2, '#5f7f4a'));
        const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
        for (let x = Math.min(...xs); x < Math.max(...xs) && trees.length < 5000; x += 13)
          for (let y = Math.min(...ys); y < Math.max(...ys); y += 13) {
            const q = [x + (x * 7 + y * 3) % 6, y + (x * 3 + y * 11) % 6];
            if (inside(q, r) && !f.inner.some(h => inside(q, h))) trees.push(q);
          }
      }
      else if (t.building || t['building:part']) {
        // контур с детальными частями не рисуем, чтобы они не тонули в коробке
        if (t.hasparts) { solid(r); continue; }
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
    Object.assign(s.uniforms, { night, snow });
    s.vertexShader = 'varying vec3 wp, wn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position; wn=normal;');
    s.fragmentShader = 'uniform float night, snow; varying vec3 wp, wn;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float glow=0.;
      if(abs(wn.y)<.3){
        vec2 u=vec2(dot(wp.xz,vec2(-wn.z,wn.x))/3.2, wp.y/3.1), f=fract(u), d=fwidth(u);
        vec2 m=smoothstep(vec2(.28,.25)-d,vec2(.28,.25)+d,f)-smoothstep(vec2(.72,.78)-d,vec2(.72,.78)+d,f);
        float far=clamp((max(d.x,d.y)-.15)*4.,0.,1.), h=fract(sin(dot(floor(u),vec2(12.9,78.2)))*43758.5);
        float win=mix(m.x*m.y,.25,far)*step(1.,u.y);
        diffuseColor.rgb*=1.-.15*step(.93,f.y)*(1.-far);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.08,.14)+h*.05,win);
        diffuseColor.rgb*=mix(.55,1.,smoothstep(.9,1.05,u.y))*(.75+.25*smoothstep(0.,15.,wp.y));
        glow=win*mix(step(.62,h),.38,far)*night;
      } else if(wn.y>.99 && wp.y>2.) diffuseColor.rgb*=.55;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),snow*step(.7,abs(wn.y)));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.6,.25)*glow;');
  };
  for (const list of [houses, flat]) if (list.length) group.add(new THREE.Mesh(mergeGeometries(list), mat));
  group.children.forEach((m, i) => { m.receiveShadow = true; m.castShadow = i === 0; });
  if (trees.length) {
    const m = new THREE.InstancedMesh(tree, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), trees.length), d = new THREE.Object3D();
    trees.forEach(([x, y], i) => { d.position.set(x, 0, -y); d.scale.setScalar(.7 + (i * 37 % 10) / 14); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.castShadow = true; m.computeBoundingSphere(); group.add(m);
  }
  return group;

  function dashes(line) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = d => [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l];
      for (let d = 2; d < l - 3; d += 9) flat.push(ribbon([at(d), at(d + 3)], .3, .65, '#e8e6da'));
    }
  }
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

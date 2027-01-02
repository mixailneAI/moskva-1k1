import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uniqueBuildingOutlines } from './data.js?v=1108';
import { facades } from './textures.js?v=1108';
import { H } from './terrain.js?v=1108';

const autumnU = { value: 0 };
export const night = { value: 0 }, snow = { value: 0 }, tick = { value: 0 };
// материалы: 0 штукатурка, 1 старый дом, 2 панель, 3 стекло, 4 кирпич, 6 асфальт, 7 плитка, 8 вода, 9 трава, 10 земля, 11 купол
const HEAD = `uniform sampler2D t0, t1, t2, t3, t4; uniform float night, snow, tick; varying vec3 wp, wn; varying float vk;
float h21(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.)),f.x), f.y); }
float band(float x,float a,float b,float d){ return smoothstep(a-d,a+d,x)-smoothstep(b-d,b+d,x); }
`;
const BODY = `#include <color_fragment>
float glow=0.;
{
  float fres=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);
  int k=int(vk+.5);
  vec3 col=diffuseColor.rgb;
  float px=length(fwidth(wp))+.001;
  vec3 ddx=dFdx(wp), ddy=dFdy(wp);
  float near=1.-smoothstep(.15,.9,px);
  if(abs(wn.y)<.3){
    float along=dot(wp.xz,vec2(-wn.z,wn.x));
    col*=1.+(vnoise(vec2(along,wp.y)*1.7)-.5)*.25*near+(vnoise(vec2(along,wp.y)*.13)-.5)*.2;
    if(k==4){
      vec2 b=vec2(along/.9, wp.y/.4); b.x+=.5*mod(floor(b.y),2.);
      vec2 f=fract(b);
      float joint=1.-band(f.x,.04,.96,.02)*band(f.y,.08,.92,.04);
      col*=1.+(h21(floor(b))-.5)*.5*near;
      col=mix(col,vec3(.45,.36,.3),joint*.6*near);
    } else if((k>=1 && k<=3) || k==5 || k==12){
      int st=k==5?3:k==12?4:k-1;
      vec2 size=st==0?vec2(2.8,3.4):st==2?vec2(1.8,3.6):vec2(3.,2.8);
      vec4 o=st==0?vec4(.26,.74,.18,.82):st==1?vec4(.14,.86,.26,.78):st==2?vec4(.03,.97,.04,.96):st==3?vec4(.24,.76,.28,.76):vec4(.18,.82,.24,.8);
      vec2 uv=vec2(along,wp.y)/size/4., f=fract(uv*4.), side=vec2(-wn.z,wn.x), dx=vec2(dot(ddx.xz,side),ddx.y)/size/4., dy=vec2(dot(ddy.xz,side),ddy.y)/size/4.;
      vec3 tx=(st==0?textureGrad(t0,uv,dx,dy):st==1?textureGrad(t1,uv,dx,dy):st==2?textureGrad(t2,uv,dx,dy):st==3?textureGrad(t3,uv,dx,dy):textureGrad(t4,uv,dx,dy)).rgb;
      float win=step(o.x,f.x)*step(f.x,o.y)*step(o.z,f.y)*step(f.y,o.w);
      win=mix(win,(o.y-o.x)*(o.w-o.z),clamp(max(length(dx),length(dy))*16.-.6,0.,1.));
      col=mix(col*tx*1.5,tx,win);
      if(st==2){
        col=mix(vec3(.03,.08,.18),vec3(.28,.48,.74),clamp(vnoise(vec2(along*.03,wp.y*.012))*1.4-.2,0.,1.));
        col*=1.-.4*step(.92,fract(wp.y/3.6))*near;
      }
      glow=win*step(.6,h21(floor(uv*4.)))*night;
      col=mix(col,vec3(.4,.58,.82),fres*win*.8*(1.-night));
      if(wp.y<3.8 && st==0){
        float shop=band(fract(along/4.5),.12,.88,.02)*band(wp.y,.5,3.1,.05);
        col=mix(diffuseColor.rgb*.45,vec3(.03,.05,.07),shop); glow=shop*.7*night;
      }
    } else if(k==0) col=mix(col,col*1.3,band(fract(wp.y/6.),.9,1.,.02)*near);
    col*=.7+.3*smoothstep(0.,9.,wp.y);
  } else if(k==6){
    col*=.8+.4*vnoise(wp.xz*.07)+(vnoise(wp.xz*3.)-.5)*.5*near;
  } else if(k==7){
    vec2 f=fract(wp.xz/1.2);
    col*=1.+(h21(floor(wp.xz/1.2))-.5)*.3*near;
    col*=1.-.3*(1.-band(f.x,.04,.96,.02)*band(f.y,.04,.96,.02))*near;
  } else if(k==8){
    float a=vnoise(wp.xz*.12+vec2(tick*.35,tick*.2)), b=vnoise(wp.xz*.4-vec2(tick*.25,0.));
    col=mix(col*(.85+.2*a+.1*b),vec3(.16,.3,.48),.4*(1.-night));
    col=mix(col,vec3(.55,.7,.9),fres*.7*(1.-night));
    col+=vec3(.12)*smoothstep(.75,.95,a*b+.3)*near*(1.-night);
  } else if(k==9 || k==10){
    col*=k==10 ? .95+.1*vnoise(wp.xz/6.)+(vnoise(wp.xz*2.5)-.5)*.15*near : .85+.3*vnoise(wp.xz/3.)+(vnoise(wp.xz*2.5)-.5)*.4*near;
  } else if((k<=3||k==5||k==12) && wp.y>2.){
    col*=1.-.3*band(fract((wp.x+wp.z)/1.4),.85,1.,.04)*near;
    col*=.85+.3*vnoise(wp.xz*.25);
  }
  if(k==13) glow=night*1.6;
  diffuseColor.rgb=mix(col,vec3(.8,.84,.9),snow*step(.7,abs(wn.y)));
}`;
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
mat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { night, snow, tick });
  facades.forEach((t, i) => s.uniforms['t' + i] = { value: t });
  s.vertexShader = 'attribute float kind, lift; varying vec3 wp, wn; varying float vk;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz; wp.y-=lift; wn=normal; vk=kind;');
  s.fragmentShader = HEAD + s.fragmentShader.replace('#include <color_fragment>', BODY)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.6,.25)*glow;');
};

export function inside([x, y], r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
const ringSign = r => Math.sign(r.reduce((sum, a, i) => {
  const b = r[(i + 1) % r.length];
  return sum + a[0] * b[1] - b[0] * a[1];
}, 0)) || 1;
const grid = new Map(), cell = v => Math.floor(v / 50);
export const blocked = (x, y) => (grid.get(cell(x) + ',' + cell(y)) || []).some(r => inside([x, y], r));
function solid(r) {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  for (let i = cell(Math.min(...xs)); i <= cell(Math.max(...xs)); i++)
    for (let j = cell(Math.min(...ys)); j <= cell(Math.max(...ys)); j++) {
      const k = i + ',' + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r);
    }
}
// приглушаем кислотные цвета из разметки
function tone(color, sat = .65) {
  const c = new THREE.Color('#c9b8a0'), h = {};
  try { c.setStyle(color); } catch {}
  c.getHSL(h, THREE.SRGBColorSpace);
  return c.setHSL(h.h, h.s * sat * .7, Math.min(.72, Math.max(.28, h.l)), THREE.SRGBColorSpace);
}
function paint(g, color, kind = 0) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
  g.setAttribute('lift', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}
const vec = r => r.map(p => new THREE.Vector2(...p));
function slab(outer, holes, from, to, color, kind, top) {
  const s = new THREE.Shape(vec(outer));
  s.holes = holes.filter(h => inside(h[0], outer)).map(h => new THREE.Path(vec(h)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(to - from, .01), bevelEnabled: false });
  paint(g.rotateX(-Math.PI / 2).translate(0, from, 0), color, kind);
  if (top) {
    const c = tone(top), { normal, color: col } = g.attributes;
    for (let i = 0; i < normal.count; i++) if (normal.getY(i) > .9) col.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}
function roof(r, shape, base, h, color) {
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length;
  const R = r.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / r.length;
  const profile = shape === 'onion' ? [[.8, 0], [1.15, .25], [.95, .5], [.4, .72], [.08, .9], [0, 1]]
    : shape === 'dome' ? [[1, 0], [.92, .4], [.7, .7], [.38, .92], [0, 1]] : [[1, 0], [0, 1]];
  const g = new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a * R, b * (h || R * 1.4))), shape === 'pyramidal' ? Math.max(4, Math.min(r.length, 8)) : 16).toNonIndexed();
  g.computeVertexNormals();
  return paint(g.translate(cx, base + .04, -cy), color, 11);
}
function lift(g, base) { g.translate(0, base, 0); g.attributes.lift.array.fill(base); return g; }
const deck = new Map(), water = [];
export const floor = (x, y) => deck.get(Math.round(x / 6) + ',' + Math.round(y / 6)) ?? H(x, y);
const shift = (line, s) => line.map((p, i) => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] - (b[1] - a[1]) / l * s, p[1] + (b[0] - a[0]) / l * s];
});
const dense = line => line.slice(1).reduce((o, b, i) => {
  const a = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25) || 1;
  for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  return o;
}, [line[0]]);
const level = (x, y) => Math.min(...[-60, 0, 60].flatMap(a => [-60, 0, 60].map(b => H(x + a, y + b)))) - .1;
// клетки 15 м, занятые водой
const wet = new Set();
const isWet = (x, y) => wet.has(Math.round(x / 15) + ',' + Math.round(y / 15));
function flood(outer, inner) {
  const rows = new Map();
  for (const r of [outer, ...inner]) r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
    for (let j = Math.ceil(lo / 15); j * 15 < hi; j++) {
      if (!rows.has(j)) rows.set(j, []);
      rows.get(j).push(a[0] + (b[0] - a[0]) * (j * 15 - a[1]) / (b[1] - a[1]));
    }
  });
  rows.forEach((xs, j) => { xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.ceil(xs[k] / 15); i * 15 <= xs[k + 1]; i++) wet.add(i + ',' + j); });
}
function ribbon(line, w, y, color, kind, zf = H) {
  line = dense(line);
  const p = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, e = w > 2 ? w / 4 : 0;
    const s = [a[0] - ux * e, a[1] - uy * e], t = [b[0] + ux * e, b[1] + uy * e], nx = -uy * w / 2, ny = ux * w / 2;
    const q = [[s[0] + nx, s[1] + ny], [s[0] - nx, s[1] - ny], [t[0] - nx, t[1] - ny], [t[0] + nx, t[1] + ny]];
    for (const k of [0, 1, 2, 0, 2, 3]) p.push(q[k][0], y + zf(q[k][0], q[k][1]), -q[k][1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  return paint(g, color, kind);
}
// земля по рельефу: сетка 4×4 км вокруг игрока, парки красятся в зелёный
export function ground() {
  const m = new THREE.Mesh(paint(new THREE.PlaneGeometry(4000, 4000, 128, 128).rotateX(-Math.PI / 2), '#77736a', 10), mat);
  m.receiveShadow = true; m.frustumCulled = false;
  const pos = m.geometry.attributes.position, col = m.geometry.attributes.color, base = Float32Array.from(pos.array), step = 4000 / 128;
  const green = new THREE.Color('#4d7337'), grey = new THREE.Color('#77736a');
  let last = '';
  m.userData.update = (x, y, parks) => {
    const cx = Math.round(x / step / 12) * step * 12, cy = Math.round(y / step / 12) * step * 12, key = cx + ',' + cy + ',' + parks.length + ',' + wet.size;
    if (key === last) return; last = key;
    const near = parks.filter(p => p.x1 > cx - 2000 && p.x0 < cx + 2000 && p.y1 > cy - 2000 && p.y0 < cy + 2000);
    for (let i = 0; i < pos.count; i++) {
      const px = base[i * 3] + cx, py = cy - base[i * 3 + 2];
      pos.setXYZ(i, px, isWet(px, py) ? level(px, py) - 3 : H(px, py) - .6, -py);
      const c = near.some(p => px > p.x0 && px < p.x1 && py > p.y0 && py < p.y1 && inside([px, py], p.r)) ? green : grey;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = col.needsUpdate = true; m.geometry.computeVertexNormals();
  };
  return m;
}
const tree = mergeGeometries([paint(new THREE.CylinderGeometry(.3, .4, 3, 5).translate(0, 1.5, 0).toNonIndexed(), '#5b4634'), paint(new THREE.IcosahedronGeometry(3, 1).translate(0, 5, 0), '#4f7a3a')]);
const leaves = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
leaves.onBeforeCompile = s => {
  s.uniforms.autumn = autumnU;
  s.vertexShader = 'varying float seed;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nseed=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);');
  s.fragmentShader = 'uniform float autumn; varying float seed;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(autumn>.5 && diffuseColor.g>diffuseColor.r) diffuseColor.rgb=mix(vec3(.42,.05,.01),vec3(.85,.4,.02),seed);');
};
const walls = ['#c9a45c', '#c08a6a', '#c8bfae', '#9fae9c', '#b9766a', '#d3c08f', '#a9b4bc'];
const roofs = ['#7d3b32', '#56675c', '#6d7075', '#4c5058', '#8a5a40'];

function hip(r, z, color) {
  z += .04;
  let turn = 0, area = 0, longest = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], c = r[(i + 2) % r.length], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(k) > 2) { if (turn && Math.sign(k) !== turn) return null; turn = Math.sign(k); }
    area += a[0] * b[1] - b[0] * a[1]; longest = Math.max(longest, Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const h = Math.min(4.5, Math.abs(area) / 2 / (longest || 1) * .28);
  const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length;
  const top = r.map(p => [p[0] + (cx - p[0]) * .45, p[1] + (cy - p[1]) * .45]), v = [];
  const add = (p, y) => v.push(p[0], y, -p[1]);
  r.forEach((a, i) => {
    const j = (i + 1) % r.length, b = r[j];
    add(a, z); add(b, z); add(top[j], z + h); add(a, z); add(top[j], z + h); add(top[i], z + h);
    if (i > 0 && i < r.length - 1) { add(top[0], z + h); add(top[i], z + h); add(top[j], z + h); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
  return paint(g, color, 1);
}
export async function build(items) {
  const group = new THREE.Group(), parks = group.userData.parks = [], roads = group.userData.roads = [], houses = [], flat = [], trees = [], rings = [], signs = group.userData.signs = [];
  for (const f of items) if (f.t.natural === 'water') for (const r of f.outer) flood(r, f.inner);
  const solidFirst = f => f.t.building || f.t['building:part'] ? 0 : 1;
  const deduplicated = uniqueBuildingOutlines(items);
  const sorted = deduplicated.sort((a, b) => solidFirst(a) - solidFirst(b));
  const one = (f, n) => {
    const t = f.t;
    const startYear = parseInt(t.start_date) || 0;
    const seed = (Math.abs(Math.round((f.outer[0]?.[0]?.[0] || n) * 7)) + startYear % 31) % 31;
    if (t.tunnel || +t.layer < 0 || t.location === 'underground') return;
    if (t.barrier === 'city_wall' && f.line) return void wall(f.line);
    const track = /^(tram|rail|light_rail)$/.test(t.railway) && (t.railway === 'tram' ? 'tram' : 'rail');
    if (f.line && t.bridge && t.bridge !== 'no' && (t.highway || track) && dense(f.line).some(p => isWet(...p))) return void bridge(f.line, t, track);
    if (f.line && track) {
      let run = [];
      for (const p of [...dense(f.line), null]) {
        if (p && !blocked(...p)) { run.push(p); continue; }
        if (run.length > 1) { rails(run, track); roads.push({ line: run, type: track }); }
        run = [];
      }
      return;
    }
    if (t.highway && f.line && t.area !== 'yes') {
      if (/primary|secondary|tertiary|residential/.test(t.highway)) lamps(f.line, /primary|secondary/.test(t.highway) ? 8.5 : 5);
      const big = /primary|secondary|trunk/.test(t.highway), walk = /foot|path|steps|pedestrian/.test(t.highway);
      if (!walk && t.highway !== 'service') flat.push(ribbon(f.line, big ? 20 : 12, .45, '#8f8a82', 7));
      flat.push(walk ? ribbon(f.line, 2.5, .55, '#9a8d7c', 7) : ribbon(f.line, big ? 14 : 7, .6, '#3b3d42', 6));
      if (big) dashes(f.line);
      return void roads.push({ line: f.line, walk, name: t.name, type: walk ? 'walk' : 'car' });
    }
    for (const r of f.outer) {
      if (t.natural === 'water') {
        water.push(r);
        const g = slab(r, f.inner, 0, .01, '#2d5a73', 8), v = g.attributes.position;
        for (let i = 0; i < v.count; i++) v.setY(i, level(v.getX(i), -v.getZ(i)));
        flat.push(g);
        // гранитные набережные в центре
        r.forEach((a, i) => {
          const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 1 || l > 150 || Math.hypot(...a) > 6000) return;
          const y = level(...a), top = Math.max(H(...a), y + 1.5);
          houses.push(lift(paint(new THREE.BoxGeometry(l + .6, top - y + 2, 1.2).toNonIndexed().rotateY(Math.atan2(b[1] - a[1], b[0] - a[0]))
            .translate((a[0] + b[0]) / 2, (top - y - 2) / 2, -(a[1] + b[1]) / 2), '#8b8580', 4), y));
        });
      }
      else if (t.leisure) {
        
        const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
        parks.push({ r, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
        for (let x = Math.min(...xs); x < Math.max(...xs) && trees.length < 5000; x += 13)
          for (let y = Math.min(...ys); y < Math.max(...ys); y += 13) {
            const q = [x + Math.abs(x * 7 + y * 3) % 6, y + Math.abs(x * 3 + y * 11) % 6];
            if (inside(q, r) && !f.inner.some(h => inside(q, h))) trees.push(q);
          }
      } else if (t.building || t['building:part']) {
        const mx = r.reduce((a, p) => a + p[0], 0) / r.length, my = r.reduce((a, p) => a + p[1], 0) / r.length;
        if (isWet(mx, my)) continue;
        if (own.some(([c, d]) => Math.hypot(mx - c[0], my - c[1]) < d)) continue;
        const tw = /(Спасская|Никольская|Троицкая|Боровицкая|Водовзводная) башня/.exec(t.name);
        if (tw) {
          const top = { Спасская: 71, Никольская: 70, Троицкая: 80, Боровицкая: 54, Водовзводная: 61 }[tw[1]];
          const sh = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin(i * Math.PI / 5) * (i % 2 ? 1 : 2.4), Math.cos(i * Math.PI / 5) * (i % 2 ? 1 : 2.4))));
          houses.push(paint(new THREE.ExtrudeGeometry(sh, { depth: .6, bevelEnabled: false }).rotateY(.81).translate(mx, H(mx, my) + top, -my), '#d5121f', 13));
        }
        if (t.name && (t.historic || /museum|attraction/.test(t.tourism) || t.amenity === 'place_of_worship'))
          signs.push({ x: r.reduce((a, p) => a + p[0], 0) / r.length, y: r.reduce((a, p) => a + p[1], 0) / r.length, h: (parseFloat(t.height) || 20) + 8, text: t.name, type: 'mon', far: 450 });
        if (t.hasparts) { solid(r); continue; }
        // типовые серии: по design:ref, иначе по этажности жилого дома
        const lv = +t['building:levels'], ref = t['design:ref'] || '', flats = /apartments|residential/.test(t.building);
        const series = /[ПP]-?44/i.test(ref) || flats && !ref && lv >= 14 && lv <= 22 ? 12 : /1-?(510|515|447|511|464)|К-?7/i.test(ref) || flats && lv === 5 ? 5 : 0;
        const area = Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
        const small = !t.height && !lv && !t['building:part'] && (area < 70 || /kiosk|garage|shed|roof|service|gazebo|toilets/.test(t.building));
        const h = small ? 3.2 : parseFloat(t.height) || (series && lv ? lv * 2.8 + 1 : (lv || 3 + seed % 3) * 3.2);
        const lifted = parseFloat(t.min_height) || (parseFloat(t['building:min_level']) || 0) * 3.2, min = lifted < 25 ? 0 : lifted;
        const shaped = /onion|dome|pyramidal|cone/.test(t['roof:shape']);
        const rh = shaped ? Math.min(parseFloat(t['roof:height']) || (h - min) * .5, h - min) : 0;
        const color = tone(t['building:colour'] || (series === 12 ? '#d6c4a4' : series === 5 ? ['#d5cfc0', '#cfb27c', '#c7c4bb'][seed % 3] : walls[seed % walls.length]), t['building:colour'] ? 1 : .65);
        const mt = t['building:material'];
        if (!(parseFloat(t.min_height) > 0)) rings.push(r);
        if (t['addr:housenumber']) signs.push({ ...snap([(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2], [r]), text: t['addr:housenumber'], type: 'num' });
        if (t.name && (t.shop || t.amenity)) signs.push({ ...snap(r[0], [r]), text: t.name, type: 'shop' });
        const holy = /church|cathedral|chapel|tower/.test(t.building) || t['building:part'] || shaped;
        const glass = h > 130 || (h > 40 && /office|commercial/.test(t.building));
        const tall = h > 60 && Math.hypot(mx - city[0], my - city[1]) < 700;
        if (tall && !t['building:colour']) color.set('#4a79b5');
        const kind = tall ? 3 : small ? 0 : series || (mt === 'brick' ? 4 : mt === 'glass' ? 3 : holy ? (color.r > color.g * 1.8 ? (area > 150 ? 1 : 4) : (t['building:part'] && !shaped && area > 120 && h - min > 7 ? 1 : 0)) : glass ? 3 : h >= 25 ? 2 : 1);
        const from = houses.length, base = Math.min(...r.map(p => H(...p)));
        houses.push(slab(r, f.inner, min || -6, h - rh, color, kind, t['roof:colour'] || (holy ? (color.r > color.g * 1.8 && area > 150 ? '#9aa3a8' : null) : roofs[seed % roofs.length])));
        if (shaped) houses.push(roof(r, t['roof:shape'], h - rh, rh, tone(t['roof:colour'] || '#' + color.getHexString())));
        if (kind === 1 && !shaped && !t['building:part'] && h < 22 && r.length <= 8 && area < 3000 && !f.inner.length) {
          const g = hip(r, h, t['roof:colour'] ? tone(t['roof:colour']) : roofs[seed % roofs.length]);
          if (g) houses.push(g);
        }
        if (series) details(r, h, series, color);
        architecturalDetails(r, h, holy, area, series, t);
        for (let i = from; i < houses.length; i++) lift(houses[i], base);
        if (min < 2) solid(r);
      }
    }
  };
  for (let n = 0, t0 = performance.now(); n < sorted.length; n++) {
    one(sorted[n], n);
    if (performance.now() - t0 > 7) { await new Promise(r => setTimeout(r)); t0 = performance.now(); }
  }
  for (const f of items) if (f.pt) {
    if (f.t.historic && ![own[1], own[2], [cosmos, 40]].some(([c, d]) => Math.hypot(f.pt[0] - c[0], f.pt[1] - c[1]) < d + 30)) statue(f.pt, f.t.name);
    else if (f.t.highway === 'bus_stop') shelter(f.pt, f.t.name);
    else if (f.t.railway) {
      const [x, y] = f.pt;
      houses.push(paint(new THREE.CylinderGeometry(.08, .08, 4.2, 8).toNonIndexed().translate(x, H(x, y) + 2.1, -y), '#55595f'));
      signs.push({ x, y, text: 'М метро', type: 'metro' });
    }
    else { const s = snap(f.pt, rings); if (s.x !== undefined) signs.push({ ...s, text: f.t.name, type: 'shop' }); }
  }
  group.userData.signs = signs.filter(s => s.x !== undefined);
  for (const list of [houses, flat]) if (list.length) group.add(new THREE.Mesh(mergeGeometries(list), mat));
  group.children.forEach((m, i) => {
    m.castShadow = i === 0 && houses.length > 0;
    m.receiveShadow = i !== 0;
  });
  for (let i = trees.length; i--;) if (blocked(...trees[i])) trees.splice(i, 1);
  if (trees.length) {
    const m = new THREE.InstancedMesh(tree, leaves, trees.length), d = new THREE.Object3D();
    trees.forEach(([x, y], i) => { d.position.set(x, H(x, y), -y); d.scale.setScalar(.7 + (i * 37 % 10) / 14); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.castShadow = true; m.computeBoundingSphere(); group.add(m);
  }
  return group;

  // прижимаем вывеску к ближайшей стене, лицом наружу
  function snap(p, list) {
    let best = 8, out = {};
    for (const r of list) r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l < 6) return;
      const k = Math.max(2.5 / l, Math.min(1 - 2.5 / l, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l / l)), x = a[0] + dx * k, y = a[1] + dy * k, d = Math.hypot(p[0] - x, p[1] - y);
      if (d >= best) return;
      const sign = ringSign(r), nx = dy / l * sign, ny = -dx / l * sign;
      best = d; out = { x: x + nx * .2, y: y + ny * .2, angle: Math.atan2(nx, -ny) };
    });
    return out;
  }
  // подъезды с козырьками, балконы и эркеры на двух длинных сторонах
  function details(r, h, series, color) {
    const sign = ringSign(r);
    const sides = r.map((a, i) => [a, r[(i + 1) % r.length]]).map(([a, b]) => ({ a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]) }))
      .filter(e => e.l > 20).sort((p, q) => q.l - p.l).slice(0, 2);
    sides.forEach(({ a, b, l }, side) => {
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      const nx = uy * sign, ny = -ux * sign;
      const add = (d, out, y, w, ht, dp, col, kind = 0) => {
        if (houses.length < 4000) {
          const offset = Math.max(out, Math.abs(dp) / 2 + .015);
          houses.push(paint(new THREE.BoxGeometry(w, ht, dp).toNonIndexed().rotateY(Math.atan2(uy, ux))
            .translate(a[0] + ux * d + nx * offset, y, -(a[1] + uy * d + ny * offset)), col, kind));
        }
      };
      for (let d = 7; d < l - 4; d += side ? 9.6 : 15) {
        if (!side) { add(d, .1, 1.2, 1.6, 2.4, .2, '#3a2a22'); add(d, .8, 2.8, 3, .2, 1.6, '#6d6d6d'); }
        else if (series === 12) add(d, .5, (h + 3) / 2, 3.2, h - 3, 1, color, 12);
        else for (let y = 3.5; y < h - 2; y += 2.8) add(d, .4, y, 2.8, 1, .8, '#d8d4c8');
      }
    });
  }
  // архитектурные элементы по контуру: цоколь, карниз, пилястры, парапет и вход
  function architecturalDetails(r, h, holy, area, series, tags) {
    if (area < 25 || h < 5.5 || houses.length >= 9000) return;
    const edges = r.map((a, i) => {
      const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return { a, b, l, ux: dx / l, uy: dy / l };
    }).filter(e => e.l > 4).sort((p, q) => q.l - p.l);
    const sign = ringSign(r);
    const historic = !!tags.historic || holy || /palace|cathedral|church|mosque|synagogue/.test(tags['building:architecture'] || '');
    const entrance = /entrance|office|commercial|apartments|residential|hotel|retail/.test((tags.building || '') + ' ' + (tags['building:use'] || ''));

    for (const { a, b, l, ux, uy } of edges) {
      const nx = uy * sign, ny = -ux * sign;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const add = (d, y, w, ht, dp, col, kind = 0) => {
        if (houses.length >= 9000) return;
        const offset = Math.max(.22, Math.abs(dp) / 2 + .015);
        houses.push(paint(new THREE.BoxGeometry(w, ht, dp).toNonIndexed().rotateY(Math.atan2(uy, ux))
          .translate(mx + ux * d + nx * offset, y, -(my + uy * d + ny * offset)), col, kind));
      };
      if (h >= 8 && area >= 80) add(0, h - .28, l - .35, .56, .38, historic ? '#d9d1bd' : '#7d7e7a', 4);
      if (holy || historic || h >= 16) add(0, 0.65, l - .25, 1.2, .42, '#aaa79f', 4);

      if ((historic || holy) && h >= 12 && l >= 14) {
        for (let d = -l / 2 + 4; d < l / 2 - 3; d += 7) add(d, h * .43, .42, h * .72, .48, '#d8d1c1', 4);
      } else if (h >= 20 && l >= 18) {
        for (let d = -l / 2 + 5; d < l / 2 - 4; d += 10) add(d, h * .52, .28, h * .86, .32, '#8f918d', 4);
      }
      if (!holy && h >= 10 && area >= 300) add(0, h - .05, l - .3, .42, .42, '#62686a', 4);
      if (/apartments|residential/.test((tags.building || '') + ' ' + (tags['building:use'] || '')) && h >= 12 && l >= 10) {
        for (let d = -l / 2 + 5; d < l / 2 - 4; d += 8)
          for (let y = 4.2; y < h - 3; y += 3.2) {
            add(d, y, 2.2, .12, 1.1, '#b8b8b2', 7);
            add(d, y + .58, 2.2, .08, .08, '#737a7c', 4);
          }
      }
    }

    if (entrance && edges[0] && houses.length < 9000) {
      const { a, b, l, ux, uy } = edges[0];
      const nx = uy * sign, ny = -ux * sign, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const entranceWidth = Math.min(3.2, l * .35);
      houses.push(paint(new THREE.BoxGeometry(entranceWidth, Math.min(3.2, h * .28), .32).toNonIndexed().rotateY(Math.atan2(uy, ux))
        .translate(mx + nx * .38, Math.min(1.6, h * .14), -(my + ny * .38)), '#302f2d', 0));
      houses.push(paint(new THREE.BoxGeometry(entranceWidth + 1.2, .35, .55).toNonIndexed().rotateY(Math.atan2(uy, ux))
        .translate(mx + nx * .48, Math.min(3.3, h * .28), -(my + ny * .48)), historic ? '#d0c8b6' : '#777c7e', 4));
    }
  }
  function shelter([x, y], name) {
    let best = 30, u;
    for (const { line, walk } of roads) if (!walk) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l / l)), px = a[0] + dx * k - x, py = a[1] + dy * k - y, d = Math.hypot(px, py);
      if (d < best) { best = d; u = [dx / l, dy / l, px, py]; }
    }
    if (!u) return;
    const [ux, uy, px, py] = u;
    let nx = -uy, ny = ux;
    if (nx * px + ny * py < 0) { nx = -nx; ny = -ny; }
    const add = (s, out, up, w, h, d, col, kind = 0) => houses.push(paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().rotateY(Math.atan2(uy, ux))
      .translate(x + ux * s + nx * out, up + H(x, y), -(y + uy * s + ny * out)), col, kind));
    add(0, -.8, 1.6, 4, 2, .1, '#7fa6b8', 3); add(0, 0, 2.95, 4.4, .15, 1.9, '#3a3f46');
    for (const s of [-2, 2]) add(s, -.8, 1.5, .14, 2.9, .14, '#2b2f36');
    add(0, -.45, 1, 3, .1, .5, '#8a6a45');
    if (name) signs.push({ x: x - nx * .68, y: y - ny * .68, h: 2.55, angle: Math.atan2(nx, -ny), text: name, type: 'shop' });
  }
  function statue([x, y], name = '') {
    const z = H(x, y), bronze = '#4f6e58';
    const put = (g, dx, up, col = bronze, kind = 11, dz = 0) => houses.push(paint((g.index ? g.toNonIndexed() : g).translate(x + dx, z + up, -y + dz), col, kind));
    const man = (dx, up, arm) => {
      put(new THREE.CylinderGeometry(.4, .8, 2.6, 12), dx, up + 1.3);
      put(new THREE.SphereGeometry(.38, 14, 10), dx, up + 3);
      put(new THREE.BoxGeometry(.28, 1.6, .28).rotateZ(arm), dx + (arm > 2 ? .7 : .55), up + (arm > 2 ? 2.8 : 1.8));
    };
    put(new THREE.BoxGeometry(5, .6, 4), 0, .3, '#77706a', 4);
    put(new THREE.BoxGeometry(3.6, 3.4, 2.6), 0, 2.3, '#8d5f55', 4);
    if (/Минин/.test(name)) { man(-.8, 4, 2.4); man(.9, 3.2, .5); }
    else if (/Жуков|Долгорук/.test(name)) {
      put(new THREE.CapsuleGeometry(.7, 2, 6, 12).rotateZ(Math.PI / 2), 0, 5.6);
      for (const a of [-1, 1]) for (const b of [-.4, .4]) put(new THREE.CylinderGeometry(.16, .16, 1.7, 8), a, 4.7, bronze, 11, b);
      put(new THREE.CylinderGeometry(.25, .45, 1.6, 10).rotateZ(-.6), 1.6, 6.5);
      put(new THREE.BoxGeometry(1, .45, .45), 2.3, 7.2); man(-.2, 5.6, .6);
    } else man(0, 4, .4);
    if (name) signs.push({ x, y, h: 10, text: name, type: 'mon', far: 250 });
  }
  function rails(line, type, zf = H) {
    flat.push(ribbon(line, type === 'tram' ? 3 : 4.5, .7, '#55504a', 7, zf));
    for (const s of [-.75, .75]) flat.push(ribbon(shift(line, s), .18, .8, '#c3c7ce', 0, zf));
  }
  function box(w, h, d, x, z, y, angle, col, kind = 0) {
    houses.push(paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().rotateY(angle).translate(x, z, -y), col, kind));
  }
  function lamps(line, off) {
    let next = 20, gone = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next < gone + l && houses.length < 6000; next += 40) {
        const k = (next - gone) / l, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        const x = a[0] + (b[0] - a[0]) * k - uy * off, y = a[1] + (b[1] - a[1]) * k + ux * off, z = H(x, y);
        box(.18, 7, .18, x, z + 3.5, y, 0, '#3a3f44');
        box(.8, .3, .45, x, z + 7, y, Math.atan2(uy, ux), '#ffe2a0', 13);
      }
      gone += l;
    }
  }
  // мост: настил между берегами с подъёмом, перила и опоры
  function bridge(line, t, track) {
    const pts = [line[0]];
    line.slice(1).forEach((b, i) => {
      const a = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1;
      for (let k = 1; k <= n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    });
    const s = [0]; pts.slice(1).forEach((p, i) => s.push(s[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])));
    const L = s.at(-1), end = p => H(...p) + (isWet(...p) ? 8 : 0), za = end(pts[0]), zb = end(pts.at(-1));
    const z = pts.map((p, i) => za + (zb - za) * s[i] / (L || 1) + Math.min(6, Math.min(s[i], L - s[i]) * .1));
    const zf = (x, y) => { let best = 1e9, out = z[0]; pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; out = z[i]; } }); return out; };
    const walk = /foot|path|steps|pedestrian|cycle/.test(t.highway), big = /motorway|trunk|primary|secondary/.test(t.highway);
    const w = track ? 6 : walk ? 4 : big ? 16 : 9;
    if (track) rails(pts, track, zf); else flat.push(ribbon(pts, w, .6, walk ? '#9a8d7c' : '#3b3d42', walk ? 7 : 6, zf));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = s[i] - s[i - 1] + .4, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, h = (z[i] + z[i - 1]) / 2, nx = -Math.sin(ang) * w / 2, ny = Math.cos(ang) * w / 2;
      box(l, .9, w, x, h, y, ang, '#8d8880', 4);
      for (const q of [-1, 1]) box(l, .9, .2, x + nx * q, h + 1.3, y + ny * q, ang, '#4a5058');
      if (i % 4 === 0 && h - H(x, y) > 3) box(1.5, h - H(x, y) + 2, w * .7, x, (h + H(x, y)) / 2 - 1, y, ang, '#8d8880', 4);
    }
    pts.forEach((p, i) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) deck.set(Math.round(p[0] / 6 + a) + ',' + Math.round(p[1] / 6 + b), z[i]); });
    roads.push({ line: pts.map((p, i) => [p[0], p[1], z[i]]), walk, name: t.name, type: track || (walk ? 'walk' : 'car') });
  }
  function dashes(line) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = d => [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l];
      for (let d = 2; d < l - 3; d += 9) flat.push(ribbon([at(d), at(d + 3)], .3, .65, '#d8d6ca', 0));
    }
  }
  // стена с зубцами
  function wall(line) {
    line = dense(line);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, nx = -uy * 2, ny = ux * 2;
      const ex = ux * 1.5, ey = uy * 1.5, r = [[a[0] - ex + nx, a[1] - ey + ny], [a[0] - ex - nx, a[1] - ey - ny], [b[0] + ex - nx, b[1] + ey - ny], [b[0] + ex + nx, b[1] + ey + ny]];
      solid(r);
      const base = H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      houses.push(lift(slab(r, [], -8, 12, '#9b3b2e', 4), base));
      for (let d = 1.5; d < l; d += 3)
        for (const side of [-.75, .75])
          houses.push(lift(paint(new THREE.BoxGeometry(1.6, 2, .6).toNonIndexed().rotateY(Math.atan2(uy, ux)).translate(a[0] + ux * d + nx * side, 13, -(a[1] + uy * d + ny * side)), '#9b3b2e', 4), base));
    }
  }
}

// достопримечательности по фотографиям, ставятся вместо контуров из карты
const at = (lat, lon) => [(lon - 37.6175) * 111320 * Math.cos(55.752 * Math.PI / 180), (lat - 55.752) * 111320];
const tomb = at(55.75376, 37.61984), cosmos = at(55.82265, 37.63985), ostankino = at(55.81970, 37.61170), museum = at(55.75533, 37.61780), basil = at(55.75252, 37.62309), worker = at(55.82837, 37.64645), arch = at(55.82623, 37.63759), gum = at(55.75470, 37.62140), bolshoi = at(55.76010, 37.61860), city = at(55.7495, 37.5395);
const own = [[basil, 32], [worker, 25], [arch, 35], [museum, 58], [ostankino, 45], [cosmos, 40], [gum, 55], [bolshoi, 48], [tomb, 24]];
export { autumnU as autumn };
export function landmarks() {
  const out = [];
  const put = (g, c, x, y, z, kind = 0, ry = 0) => out.push(paint((g.index ? g.toNonIndexed() : g).rotateY(ry).translate(x, z, -y), c, kind));
  const cyl = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const dome = (x, y, z, r, h, a, b, style) => {
    const g = new THREE.LatheGeometry([[.75, 0], [1.1, .15], [1.15, .3], [.98, .48], [.7, .62], [.42, .74], [.18, .86], [.04, 1]].map(([p, q]) => new THREE.Vector2(p * r, q * h)), 48).toNonIndexed();
    const v = g.attributes.position, col = new Float32Array(v.count * 3), ca = new THREE.Color(a), cb = new THREE.Color(b);
    for (let i = 0; i < v.count; i += 3) {
      let px = 0, pz = 0, py = 0;
      for (let k = i; k < i + 3; k++) { px += v.getX(k) / 3; pz += v.getZ(k) / 3; py += v.getY(k) / 3; }
      const u = Math.atan2(px, pz) / (2 * Math.PI) + 1, t = py / h;
      const odd = style ? Math.floor(u * 14 + t * 7) + Math.floor(u * 14 - t * 7) : Math.floor(u * 16 + t * 8);
      for (let k = i; k < i + 3; k++) (odd & 1 ? ca : cb).toArray(col, k * 3);
    }
    paint(g, '#fff', 11).setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.push(g.translate(x, z, -y));
    put(cyl(.15, .15, 2.5, 6), '#e0b23c', x, y, z + h + 1, 11); put(box(1.2, .2, .2), '#e0b23c', x, y, z + h + 1.6, 11);
  };
  const tower = (x, y, z, r, h) => {
    put(cyl(r, r, h, 8), '#a8392b', x, y, z + h / 2, 4);
    for (const q of [.45, .72, .98]) put(cyl(r * 1.12, r * 1.12, .6, 8), q === .72 ? '#2f7d62' : '#eee6d8', x, y, z + h * q);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; put(new THREE.ConeGeometry(r * .36, r * .7, 8), '#eee6d8', x + Math.sin(a) * r, y + Math.cos(a) * r, z + h + r * .3); }
  };
  {
    const [x, y] = basil, z = H(x, y);
    put(cyl(17, 18, 8, 8), '#a8392b', x, y, z + 4, 4); put(cyl(12, 18, 2.5, 8), '#2f7d62', x, y, z + 9.2);
    tower(x, y, z + 8, 6.5, 24); put(cyl(.8, 5.8, 20, 8), '#a8392b', x, y, z + 43, 4);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; put(box(.3, 20.5, .3).rotateX(-.245).translate(0, 0, 3.3), '#2f7d62', x, y, z + 43, 0, a); }
    dome(x, y, z + 53, 2.2, 5, '#e8b93a', '#c99622', 0);
    [[0, 13, '#2f7d4f', '#e6d9a0', 0, 22], [-13, 0, '#2760b0', '#f2f2ee', 0, 20], [13, 0, '#a83232', '#2f7d4f', 1, 21], [0, -13, '#c98a2a', '#2f7d4f', 1, 18]]
      .forEach(([a, b, c1, c2, st, h]) => { tower(x + a, y + b, z + 6, 4, h); dome(x + a, y + b, z + h + 7, 4.6, 9, c1, c2, st); });
    [[-9, 9], [9, 9], [-9, -9], [9, -9]].forEach(([a, b], i) => { tower(x + a, y + b, z + 6, 2.5, 13); dome(x + a, y + b, z + 20, 3, 5.5, i & 1 ? '#2f7d4f' : '#b5452f', '#dcc77a', i & 1); });
    tower(x + 19, y - 9, z, 3.5, 20); put(new THREE.ConeGeometry(3.6, 14, 8), '#2b5a48', x + 19, y - 9, z + 29);
  }
  { // ГУМ: длинные торговые ряды, стеклянные кровли и краснокирпичные фасады
    const [x, y] = gum, z = H(x, y), brick = '#d0a68c', cream = '#eee9dc';
    put(box(90, 17, 22), brick, x, y, z + 8.5, 1);
    put(box(78, 2, 24), cream, x, y, z + 18, 4);
    for (const s of [-35, -18, 0, 18, 35]) {
      put(box(.9, 15, 1.2), cream, x + s, y - 11.5, z + 8, 4);
      put(box(7, 1.2, 1.8), cream, x + s, y - 12, z + 16, 4);
    }
    for (let u = -42; u <= 42; u += 7) {
      put(box(.55, 11, .55), '#7f3f32', x + u, y - 11.7, z + 7, 4);
      put(box(5.5, .35, .35), '#bdb4a4', x + u, y - 12.1, z + 12.5, 4);
    }
    for (let u = -38; u <= 38; u += 19) put(cyl(7, 7, 1.2, 16), '#8eb1c8', x + u, y - 11.8, z + 19, 3);
  }
  { // Большой театр: колоннада, портик и квадрига Аполлона
    const [x, y] = bolshoi, z = H(x, y), stone = '#eee5d5';
    put(box(78, 20, 32), stone, x, y, z + 10, 1);
    put(box(66, 7, 36), '#d8cbb5', x, y, z + 23.5, 1);
    for (let u = -29; u <= 29; u += 7.25) {
      put(cyl(1.05, 1.05, 14, 16), stone, x + u, y - 17.5, z + 14, 4);
      put(cyl(1.45, 1.45, 1.1, 16), '#f7f1df', x + u, y - 17.5, z + 21.5, 4);
    }
    put(box(62, 1.4, 3), stone, x, y - 18, z + 24.2, 4);
    const pediment = new THREE.Shape([[-31, 0], [31, 0], [0, 9]].map(p => new THREE.Vector2(...p)));
    put(new THREE.ExtrudeGeometry(pediment, { depth: 2.5, bevelEnabled: false }), stone, x, y - 19.3, z + 24.8);
    put(box(20, 1.2, 6), '#d6b15d', x, y - 19.8, z + 36, 11);
  }
  // конечность или складка от точки a к точке b; точки: [на восток, на юг, вверх]
  const limb = (o, a, b, r1, r2, col, flat = 1) => {
    const A = new THREE.Vector3(a[0], a[2], a[1]), B = new THREE.Vector3(b[0], b[2], b[1]), d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r2, r1, d.length(), 14).scale(1, 1, flat);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const M = A.clone().add(B).multiplyScalar(.5);
    put(g.translate(M.x, M.y, M.z), col, o[0], o[1], o[2], 11);
    if (flat === 1) put(new THREE.SphereGeometry(r2, 14, 10).translate(B.x, B.y, B.z), col, o[0], o[1], o[2], 11);
  };
  {
    const [x, y] = worker, z = H(x, y), stone = '#c9c2b4', dark = '#7a5a4c', steel = '#c5ced8';
    put(box(34, 3, 22), dark, x, y, z + 1.5); put(box(28, 5, 17), dark, x, y, z + 5.5);
    [[15, 10, 12, 14], [12, 8.5, 9, 24.5], [10, 7.5, 5, 31.5]].forEach(([w, d, h, c]) => {
      put(box(w, h, d), stone, x, y, z + c); put(box(w + .8, .6, d + .8), '#a89f90', x, y, z + c + h / 2);
      for (let q = -w / 2 + 1; q < w / 2; q += 1.6) put(box(.5, h, .4), '#ddd7ca', x + q, y - d / 2, z + c);
    });
    const o = [x, y, z + 34];
    for (const s of [-1, 1]) {
      const hip = [s * 2.6, 0, 11], chest = [s * 2.3, 1.2, 17], hand = [s * .5, 2.6, 25.5];
      limb(o, hip, [s * 2.3, 2.6, 6], 1.2, .85, steel); limb(o, [s * 2.3, 2.6, 6], [s * 2.3, 3.4, .4], .8, .55, steel);
      limb(o, hip, [s * 3.1, -1.8, 5.8], 1.2, .85, steel); limb(o, [s * 3.1, -1.8, 5.8], [s * 3.6, -4.8, .4], .8, .55, steel);
      limb(o, hip, chest, 1.3, 1.8, steel); limb(o, chest, [s * 2.2, 1.6, 19], .7, .6, steel);
      put(new THREE.SphereGeometry(1.15, 20, 16), steel, x + s * 2.2, y - 1.7, o[2] + 20.2, 11);
      limb(o, [s * 1.6, 1.3, 17.6], [s * .9, 2.1, 21.4], .75, .55, steel); limb(o, [s * .9, 2.1, 21.4], hand, .55, .38, steel);
      limb(o, [s * 3.6, 1, 17.6], [s * 5.8, -.8, 15.2], .75, .55, steel); limb(o, [s * 5.8, -.8, 15.2], [s * 7.8, -2.8, 13.6], .55, .35, steel);
      limb(o, hand, [s * .2, 2.8, 28], .22, .22, steel);
    }
    limb(o, [2.6, .2, 12], [2.9, -1, 4.5], 3, 1.4, steel); // юбка
    for (const [a, b, r] of [[[0, 0, 16], [-2, -9, 15], 1.8], [[0, -1, 14], [3, -11, 12], 2.2], [[2, -1, 9], [5, -8, 6], 1.6]]) limb(o, a, b, .4, r, '#b4bec9', .2);
    put(box(3.4, 1.3, 1.3), steel, x - .2, y - 2.8, o[2] + 28.4, 11);
    put(new THREE.TorusGeometry(1.9, .3, 10, 28, Math.PI * 1.45).rotateZ(-.3), steel, x + .9, y - 2.8, o[2] + 29.6, 11);
  }
  {
    const [x, y] = arch, z = H(x, y), c = '#d8d1c0', light = '#ece7da', gold = '#e3b33a';
    const face = new THREE.Shape(); face.moveTo(-23, 0);
    for (const [a, b, h] of [[-19.5, -15.5, 17], [-12, -8, 17], [-5, 5, 12.5], [8, 12, 17], [15.5, 19.5, 17]]) {
      face.lineTo(a, 0); face.lineTo(a, h);
      if (b - a > 6) face.absarc(0, h, 5, Math.PI, 0, true); else face.lineTo(b, h);
      face.lineTo(b, 0);
    }
    face.lineTo(23, 0); face.lineTo(23, 22); face.lineTo(-23, 22);
    put(new THREE.ExtrudeGeometry(face, { depth: 9, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -4.5), c, x, y, z);
    for (const d of [-4.8, 4.8]) {
      for (const q of [-21.3, -13.8, -6.6, 6.6, 13.8, 21.3]) {
        put(box(2, 19, .8), light, x + q, y + d, z + 10.5); put(box(2.6, 1, 1.2), light, x + q, y + d, z + .5); put(box(2.6, 1.2, 1.2), light, x + q, y + d, z + 20.6);
        for (const h of [6, 14]) put(box(1.3, 3, .3), '#c2b9a4', x + q, y + d * 1.09, z + h);
      }
      put(new THREE.TorusGeometry(5.7, .65, 12, 48, Math.PI), light, x, y + d, z + 12.5);
      for (let q = -22; q <= 22; q += 1.4) put(box(.7, .7, .6), light, x + q, y + d * 1.12, z + 23.3);
    }
    put(box(47, 1, 11), light, x, y, z + 22.4); put(box(46, 2.2, 10), c, x, y, z + 24.6); put(box(49, .8, 12), light, x, y, z + 26.1);
    put(box(20, 3, 8), c, x, y, z + 28); put(box(12, 1.6, 6), light, x, y, z + 30.3);
    for (const q of [-22, -15, 15, 22]) { put(cyl(1.3, .7, 2.2, 12), light, x + q, y, z + 27.6); put(new THREE.SphereGeometry(1, 14, 10), light, x + q, y, z + 29.4); }
    const o = [x, y, z + 31];
    for (const s of [-1, 1]) {
      limb(o, [s * 2.4, 0, 0], [s * 1.9, 0, 4.2], .7, .9, gold); limb(o, [s * 1.9, 0, 4.2], [s * 1.7, 0, 7], .9, 1, gold);
      put(new THREE.SphereGeometry(.75, 16, 12), gold, x + s * 1.6, y, z + 39.4, 11);
      limb(o, [s * 2.4, 0, 6.6], [s * 1.8, 0, 10], .38, .3, gold); limb(o, [s * 1, 0, 6.6], [s * .4, 0, 10], .38, .3, gold);
    }
    limb(o, [-3.4, 0, 10.6], [3.4, 0, 10.6], 1.1, 1.1, gold);
    for (let q = -3.5; q <= 3.5; q += .7) limb(o, [q * .4, 0, 10.6], [q * 1.25, 0, 12.6 - Math.abs(q) * .2], .2, .45, gold);
  }
  { // Государственный исторический музей: u вдоль фасада, v к площади, h вверх
    const [x, y] = museum, z = H(x, y), red = '#a3362f', white = '#e9e4dc', silver = '#b9c2c9', gold = '#e3b33a';
    const add = (g, u, h, v, c, kind = 0) => put(g.translate(u, h, v), c, x, y, z, kind, .81);
    const tent = (u, v, base, r, h) => { add(new THREE.ConeGeometry(r, h, 8), u, base + h / 2, v, silver, 11); add(cyl(.12, .12, 3, 6), u, base + h + 1, v, gold, 11); add(new THREE.OctahedronGeometry(.8), u, base + h + 2.8, v, gold, 11); };
    const roof = (u, w, d, base) => add(cyl(.3, .707, 6, 4).rotateY(Math.PI / 4).scale(w, 1, d), u, base + 3, 0, silver, 11);
    add(box(56, 20, 30), 0, 10, 0, red, 1); roof(0, 56, 30, 20);
    for (const s of [-1, 1]) { add(box(18, 17, 38), s * 37, 8.5, 0, red, 1); roof(s * 37, 18, 38, 17); }
    add(box(20, 28, 8), 0, 14, 15, red, 1);
    const gable = new THREE.Shape([[-10, 0], [10, 0], [0, 11]].map(p => new THREE.Vector2(...p)));
    add(new THREE.ExtrudeGeometry(gable, { depth: 2, bevelEnabled: false }), 0, 28, 17, red, 4);
    for (const s of [-1, 1]) add(box(15, .7, 2.4).rotateZ(-s * .833), s * 5, 33.7, 18, white);
    for (const s of [-1, 1]) {
      add(box(9, 40, 9), s * 14, 20, 14, red, 1);
      for (const h of [27, 34, 40]) add(box(10, .8, 10), s * 14, h, 14, white);
      add(cyl(3.6, 4, 9, 8), s * 14, 44.5, 14, red, 4); tent(s * 14, 14, 49, 4, 13);
      for (const [u, v, h] of [[27, 16, 27], [45, 18, 20]]) { add(cyl(3, 3, h, 8), s * u, h / 2, v, red, 4); add(cyl(3.4, 3.4, .8, 8), s * u, h, v, white); tent(s * u, v, h, 3.3, 8); }
    }
    for (let u = -44; u <= 44; u += 4) { add(new THREE.ConeGeometry(1.5, 2.6, 4), u, 18.4, Math.abs(u) > 28 ? 19.3 : 15.3, white); add(box(3.6, .7, .7), u, 7, Math.abs(u) > 28 ? 19.3 : 19.2, white); }
    add(box(6, 6, .6), 0, 3, 19.2, '#8a6a20', 11);
  }
  { // Останкинская башня
    const [x, y] = ostankino, z = H(x, y), c = '#cfccc4';
    put(cyl(9, 30, 60, 12), c, x, y, z + 30); put(cyl(5.5, 9, 270, 16), c, x, y, z + 195);
    put(cyl(11, 11, 14, 24), '#6f8296', x, y, z + 337, 3); put(cyl(12.5, 12.5, 1.5, 24), '#eee', x, y, z + 345);
    put(cyl(3.5, 5, 40, 10), c, x, y, z + 365);
    for (let i = 0; i < 8; i++) put(cyl(2 - i * .2, 2.2 - i * .2, 19.4, 8), i % 2 ? '#eee' : '#c8232c', x, y, z + 394.7 + i * 19.4);
  }
  { // «Покорителям космоса»: изогнутый титановый шлейф и ракета на вершине
    const [x, y] = cosmos, z = H(x, y), o = [x, y, z], ti = '#d3d8e2';
    put(box(44, 3, 30), '#7d6a62', x, y, z + 1.5); put(box(32, 4, 20), '#9a948a', x, y, z + 5);
    const at_ = k => [k * k * 36 - 12, 0, 7 + k * 86], rad = k => 10 * (1 - k) ** 1.8 + 1.1;
    for (let i = 0; i < 28; i++) limb(o, at_(i / 28), at_((i + 1) / 28), rad(i / 28), rad((i + 1) / 28), i % 2 ? ti : '#c2c8d4', .55);
    limb(o, [24, 0, 93], [31, 0, 102.5], 1.9, 1.9, '#eef0f4'); limb(o, [31, 0, 102.5], [35.5, 0, 108.5], 1.9, .15, '#eef0f4');
    for (const s of [-1, 1]) { limb(o, [23, s * 3.4, 90.5], [28, s * 1.2, 98], .2, 1, ti, .3); limb(o, [23 + s * 3, 0, 93 - s * 2.3], [27.5, 0, 97.5], .2, 1, ti, .3); }
  }
  { // Мавзолей: гранитные ступени
    const [x, y] = tomb, z = H(x, y);
    for (const [s, h, up, c] of [[24, 3, 1.5, '#6b231f'], [19, 2.6, 4.3, '#6b231f'], [15, .8, 6, '#1d1b1b'], [13, 1.8, 7.3, '#6b231f'], [9, 2.4, 9.4, '#1d1b1b'], [11, 1, 11.1, '#6b231f']]) put(box(s, h, s), c, x, y, z + up, 0, .81);
    put(box(4, 3, .4), '#1d1b1b', x + 9, y + 8, z + 1.5, 0, 2.38);
  }
  for (const [[x, y], r] of [[basil, 19], [museum, 38], [arch, 25], [worker, 18], [ostankino, 30], [cosmos, 22], [gum, 45], [bolshoi, 38], [tomb, 13]])
    put(cyl(r, r + 1, 12, 24), '#77716a', x, y, H(x, y) - 5.95);
  const m = new THREE.Mesh(mergeGeometries(out), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

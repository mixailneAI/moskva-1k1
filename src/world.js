import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H } from './terrain.js';

export const night = { value: 0 }, snow = { value: 0 }, tick = { value: 0 };
// материалы: 0 штукатурка, 1 старый дом, 2 панель, 3 стекло, 4 кирпич, 6 асфальт, 7 плитка, 8 вода, 9 трава, 10 земля, 11 купол
const HEAD = `uniform float night, snow, tick; varying vec3 wp, wn; varying float vk;
float h21(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.)),f.x), f.y); }
float band(float x,float a,float b,float d){ return smoothstep(a-d,a+d,x)-smoothstep(b-d,b+d,x); }
`;
const BODY = `#include <color_fragment>
float glow=0.;
{
  int k=int(vk+.5);
  vec3 col=diffuseColor.rgb;
  float px=length(fwidth(wp))+.001;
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
      int s=(k==5||k==12)?2:k;
      vec2 size=s==2?vec2(3.2,2.8):k==3?vec2(1.8,3.6):vec2(2.8,3.4);
      vec2 c=vec2(along,wp.y)/size, f=fract(c), d=fwidth(c)+.001;
      float far=clamp(max(d.x,d.y)*3.-.6,0.,1.), r=h21(floor(c));
      vec4 o=s==2?vec4(.18,.82,.3,.76):k==3?vec4(.04,.96,.05,.95):vec4(.3,.7,.22,.78);
      float win=band(f.x,o.x,o.y,d.x)*band(f.y,o.z,o.w,d.y);
      float frame=band(f.x,o.x-.07,o.y+.07,d.x)*band(f.y,o.z-.06,o.w+.07,d.y)-win;
      if(k==1){ col=mix(col,vec3(.72,.68,.6),clamp(frame,0.,1.)*(1.-far)); col=mix(col,vec3(.7,.66,.58),band(f.y,.93,1.01,d.y)*(1.-far)); }
      if(k==12) col=mix(col,vec3(.22,.09,.05),max(step(mod(floor(c.x),4.),.5),step(f.y,.12))*(1.-far*.5));
      if(k==5) col=mix(col,col*.6,step(mod(floor(c.x),6.),.5));
      if(s==2){ col*=1.-.35*(1.-band(f.x,.025,.975,d.x)*band(f.y,.035,.965,d.y))*(1.-far);
        if(mod(floor(c.x),3.)<1.) col=mix(col,col*1.35,band(f.y,.06,.42,d.y)*(1.-far)); }
      vec3 glass=mix(vec3(.02,.045,.08),vec3(.22,.36,.52),clamp(f.y*.5+vnoise(c*.23)*.8-.3,0.,1.));
      glass=mix(glass,vec3(.35,.3,.22),step(.85,r));
      float area=(o.y-o.x)*(o.w-o.z), w=mix(win,area,far);
      col=mix(col,glass,w);
      col*=1.-.45*win*(1.-far)*step(o.w-.09,f.y);
      col=mix(col,vec3(.72),band(f.x,o.x-.05,o.y+.05,d.x)*band(f.y,o.z-.06,o.z,d.y)*(1.-far));
      col=mix(col,vec3(.6),band(f.x,.485,.515,d.x)*win*(1.-far)*(k==3?0.:.7));
      glow=w*mix(step(.6,r),.4,far)*night;
      if(wp.y<3.8 && k!=3 && s!=2){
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
    col*=.75+.35*a+.2*b;
    col+=vec3(.25,.35,.45)*smoothstep(.62,.9,a*b+.25)*(1.-night*.8);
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
  return paint(g.translate(cx, base, -cy), color, 11);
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
const level = (x, y) => Math.min(...[-50, 0, 50].flatMap(a => [-50, 0, 50].map(b => H(x + a, y + b)))) + .6;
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
    const cx = Math.round(x / step / 6) * step * 6, cy = Math.round(y / step / 6) * step * 6, key = cx + ',' + cy + ',' + parks.length;
    if (key === last) return; last = key;
    const near = parks.filter(p => p.x1 > cx - 2000 && p.x0 < cx + 2000 && p.y1 > cy - 2000 && p.y0 < cy + 2000);
    for (let i = 0; i < pos.count; i++) {
      const px = base[i * 3] + cx, py = cy - base[i * 3 + 2];
      pos.setXYZ(i, px, H(px, py) - .35, -py);
      const c = near.some(p => px > p.x0 && px < p.x1 && py > p.y0 && py < p.y1 && inside([px, py], p.r)) ? green : grey;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = col.needsUpdate = true; m.geometry.computeVertexNormals();
  };
  return m;
}
const tree = mergeGeometries([paint(new THREE.CylinderGeometry(.3, .4, 3, 5).translate(0, 1.5, 0).toNonIndexed(), '#5b4634'), paint(new THREE.IcosahedronGeometry(3, 1).translate(0, 5, 0), '#4f7a3a')]);
const leaves = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const walls = ['#c9a45c', '#c08a6a', '#c8bfae', '#9fae9c', '#b9766a', '#d3c08f', '#a9b4bc'];
const roofs = ['#7d3b32', '#56675c', '#6d7075', '#4c5058', '#8a5a40'];

export function build(items) {
  const group = new THREE.Group(), parks = group.userData.parks = [], roads = group.userData.roads = [], houses = [], flat = [], trees = [], rings = [], signs = group.userData.signs = [];
  items.forEach((f, n) => {
    const t = f.t, seed = Math.abs(Math.round((f.outer[0]?.[0]?.[0] || n) * 7));
    if (t.tunnel || +t.layer < 0 || t.location === 'underground') return;
    if (t.barrier === 'city_wall' && f.line) return void wall(f.line);
    const track = /^(tram|rail|light_rail)$/.test(t.railway) && (t.railway === 'tram' ? 'tram' : 'rail');
    if (f.line && t.bridge && t.bridge !== 'no' && (t.highway || track)) return void bridge(f.line, t, track);
    if (f.line && track) { rails(f.line, track); return void roads.push({ line: f.line, type: track }); }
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
        if (t.name && (t.historic || /museum|attraction/.test(t.tourism) || t.amenity === 'place_of_worship'))
          signs.push({ x: r.reduce((a, p) => a + p[0], 0) / r.length, y: r.reduce((a, p) => a + p[1], 0) / r.length, h: (parseFloat(t.height) || 20) + 8, text: t.name, type: 'mon', far: 450 });
        if (t.hasparts) { solid(r); continue; }
        // типовые серии: по design:ref, иначе по этажности жилого дома
        const lv = +t['building:levels'], ref = t['design:ref'] || '', flats = /apartments|residential/.test(t.building);
        const series = /[ПP]-?44/i.test(ref) || flats && !ref && lv >= 14 && lv <= 22 ? 12 : /1-?(510|515|447|511|464)|К-?7/i.test(ref) || flats && lv === 5 ? 5 : 0;
        const area = Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
        const small = !t.height && !lv && !t['building:part'] && (area < 70 || /kiosk|garage|shed|roof|service|gazebo|toilets/.test(t.building));
        const h = small ? 3.2 : parseFloat(t.height) || (series && lv ? lv * 2.8 + 1 : (lv || 3 + seed % 3) * 3.2);
        const min = parseFloat(t.min_height) || (parseFloat(t['building:min_level']) || 0) * 3.2;
        const shaped = /onion|dome|pyramidal|cone/.test(t['roof:shape']);
        const rh = shaped ? Math.min(parseFloat(t['roof:height']) || (h - min) * .5, h - min) : 0;
        const color = tone(t['building:colour'] || (series === 12 ? '#d6c4a4' : series === 5 ? ['#d5cfc0', '#cfb27c', '#c7c4bb'][seed % 3] : walls[seed % walls.length]), t['building:colour'] ? 1 : .65);
        const mt = t['building:material'];
        if (!(parseFloat(t.min_height) > 0)) rings.push(r);
        if (t['addr:housenumber']) signs.push({ ...snap([(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2], [r]), text: t['addr:housenumber'], type: 'num' });
        if (t.name && (t.shop || t.amenity)) signs.push({ ...snap(r[0], [r]), text: t.name, type: 'shop' });
        const holy = /church|cathedral|chapel|tower/.test(t.building) || t['building:part'] || shaped;
        const glass = h > 130 || (h > 40 && /office|commercial/.test(t.building));
        const kind = small ? 0 : series || (mt === 'brick' ? 4 : mt === 'glass' ? 3 : holy ? (color.r > color.g * 1.8 ? (area > 150 ? 1 : 4) : 0) : glass ? 3 : h >= 25 ? 2 : 1);
        const from = houses.length, base = Math.min(...r.map(p => H(...p)));
        houses.push(slab(r, f.inner, min, h - rh, color, kind, t['roof:colour'] || (holy ? (color.r > color.g * 1.8 && area > 150 ? '#9aa3a8' : null) : roofs[seed % roofs.length])));
        if (shaped) houses.push(roof(r, t['roof:shape'], h - rh, rh, tone(t['roof:colour'] || '#' + color.getHexString())));
        if (series) details(r, h, series, color);
        for (let i = from; i < houses.length; i++) lift(houses[i], base);
        if (min < 2) solid(r);
      }
    }
  });
  for (const f of items) if (f.pt) {
    if (f.t.historic) statue(f.pt, f.t.name);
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
  group.children.forEach((m, i) => { m.receiveShadow = true; m.castShadow = i === 0 && houses.length > 0; });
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
      let nx = dy / l, ny = -dx / l;
      if (inside([x + nx * .5, y + ny * .5], r)) { nx = -nx; ny = -ny; }
      best = d; out = { x: x + nx * .2, y: y + ny * .2, angle: Math.atan2(nx, -ny) };
    });
    return out;
  }
  // подъезды с козырьками, балконы и эркеры на двух длинных сторонах
  function details(r, h, series, color) {
    const sides = r.map((a, i) => [a, r[(i + 1) % r.length]]).map(([a, b]) => ({ a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]) }))
      .filter(e => e.l > 20).sort((p, q) => q.l - p.l).slice(0, 2);
    sides.forEach(({ a, b, l }, side) => {
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      let nx = uy, ny = -ux;
      if (inside([(a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + ny], r)) { nx = -nx; ny = -ny; }
      const add = (d, out, y, w, ht, dp, col, kind = 0) => {
        if (houses.length < 4000) houses.push(paint(new THREE.BoxGeometry(w, ht, dp).toNonIndexed().rotateY(Math.atan2(uy, ux))
          .translate(a[0] + ux * d + nx * out, y, -(a[1] + uy * d + ny * out)), col, kind));
      };
      for (let d = 7; d < l - 4; d += side ? 9.6 : 15) {
        if (!side) { add(d, .1, 1.2, 1.6, 2.4, .2, '#3a2a22'); add(d, .8, 2.8, 3, .2, 1.6, '#6d6d6d'); }
        else if (series === 12) add(d, .5, (h + 3) / 2, 3.2, h - 3, 1, color, 12);
        else for (let y = 3.5; y < h - 2; y += 2.8) add(d, .4, y, 2.8, 1, .8, '#d8d4c8');
      }
    });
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
    const L = s.at(-1), end = p => H(...p) + (water.some(r => inside(p, r)) ? 8 : 0), za = end(pts[0]), zb = end(pts.at(-1));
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
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, nx = -uy * 2, ny = ux * 2;
      const r = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
      solid(r);
      const base = H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      houses.push(lift(slab(r, [], 0, 12, '#9b3b2e', 4), base));
      for (let d = 1.5; d < l; d += 3)
        for (const side of [-.75, .75])
          houses.push(lift(paint(new THREE.BoxGeometry(1.6, 2, .6).toNonIndexed().rotateY(Math.atan2(uy, ux)).translate(a[0] + ux * d + nx * side, 13, -(a[1] + uy * d + ny * side)), '#9b3b2e', 4), base));
    }
  }
}

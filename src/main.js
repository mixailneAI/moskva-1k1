import * as THREE from 'three';
import { loadTile, tileOf, toXY } from './data.js';
import { build, blocked, night, snow, tick, ground as makeGround } from './world.js';
import { signs } from './signs.js';
import { traffic, weather, sound, eggs } from './life.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .5, 4000);
const hemi = new THREE.HemisphereLight('#dfeaff', '#6b5f50', 2), sun = new THREE.DirectionalLight('#fff', 1.5);
sun.position.set(1, 2, 1);
const ground = makeGround();
scene.add(hemi, sun, sun.target, ground);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, far: 1500 });
sun.shadow.bias = -.0005; sun.shadow.normalBias = .6;
const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
  vertexShader: 'varying float h; void main(){h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 a,b; varying float h; void main(){gl_FragColor=vec4(mix(a,b,pow(clamp(h,0.,1.),.6)),1.);\n#include <colorspace_fragment>\n}'
}));
dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
const resize = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const move = traffic(scene), fall = weather(scene), showSigns = signs(scene);
let street = '';
const marks = eggs.map(e => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); m.position.set(e.p[0], 6, -e.p[1]); scene.add(m); return m; });

let mode = 2, time = 0, sky = 0, speed = 0, yaw = .53, pitch = -.25, audio, egg = -1, note = '', nextChime = 0;
function paint() {
  const [c, h, s, n] = [['#a9c8e8', 2, 1.5, 0], ['#e8976a', 1.1, 1.2, .5], ['#0d1430', .5, .15, 1]][time];
  const col = sky ? new THREE.Color(c).lerp(new THREE.Color('#777f88'), .6 * (1 - n)) : new THREE.Color(c);
  dome.material.uniforms.a.value.copy(col); dome.material.uniforms.b.value.set(sky ? '#59616c' : ['#3f7cc4', '#4b5a8c', '#050a1c'][time]); scene.fog = new THREE.Fog(col, 300, sky ? 900 : 1800);
  hemi.intensity = h; sun.intensity = sky ? s * .3 : s; night.value = n; snow.value = sky === 2 ? 1 : 0;
  ground.position.y = -.1;
}
paint(); cam.position.set(500, 90, 200); cam.rotation.order = 'YXZ';
function setMode() {
  mode = (mode + 1) % 3; speed = 0; const p = cam.position;
  if (mode === 2) return p.y = 90;
  const { x, z } = p;
  for (let r = 0; r < 200 && blocked(p.x, -p.z); r += 3) p.set(x + r * Math.cos(r), 0, z + r * Math.sin(r));
  p.y = mode ? 1.5 : 1.7; pitch = 0;
}
const actions = {
  KeyF: setMode, KeyT: () => { time = (time + 1) % 3; paint(); }, KeyR: () => { sky = (sky + 1) % 3; paint(); },
  KeyE: () => { egg = (egg + 1) % eggs.length; const [x, y] = eggs[egg].p; mode = 2; cam.position.set(x, 30, -y + 45); yaw = 0; pitch = -.5; }
};
const keys = {}, touches = new Map();
const wake = () => audio ||= sound();
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; wake(); keys[e.code] = 1; if (!e.repeat) actions[e.code]?.(); });
addEventListener('keyup', e => keys[e.code] = 0);
for (const b of document.querySelectorAll('button')) b.onclick = () => { wake(); actions[b.id]?.(); b.blur(); };
for (const id of ['Space', 'KeyC']) {
  const b = $(id);
  b.onpointerdown = () => keys[id] = 1;
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => keys[id] = 0;
}
const map = $('map'), mc = map.getContext('2d'), Z = .15;
map.onpointerdown = e => {
  const r = map.getBoundingClientRect(), k = map.width / r.width;
  cam.position.x += ((e.clientX - r.left) * k - 75) / Z; cam.position.z += ((e.clientY - r.top) * k - 75) / Z;
  mode = 2; cam.position.y = Math.max(cam.position.y, 90);
};
function drawMap() {
  const p = cam.position;
  mc.fillStyle = '#26231f'; mc.fillRect(0, 0, 150, 150); mc.strokeStyle = '#cfc8bb'; mc.beginPath();
  for (const t of tiles.values()) for (const r of t.g.userData.roads) if (!r.walk) r.line.forEach(([x, y], i) => mc[i ? 'lineTo' : 'moveTo'](75 + (x - p.x) * Z, 75 - (y + p.z) * Z));
  mc.stroke(); mc.fillStyle = '#ffd23f';
  for (const e of eggs) mc.fillRect(73 + (e.p[0] - p.x) * Z, 73 - (e.p[1] + p.z) * Z, 5, 5);
  mc.save(); mc.translate(75, 75); mc.rotate(-yaw); mc.fillStyle = '#ff5a4a';
  mc.beginPath(); mc.moveTo(0, -9); mc.lineTo(6, 7); mc.lineTo(-6, 7); mc.fill(); mc.restore();
}
setInterval(drawMap, 200);
setInterval(() => {
  const p = cam.position, all = [...tiles.values()].map(t => t.g.userData);
  showSigns(all.flatMap(u => u.signs), p);
  let best = 40; street = '';
  for (const u of all) for (const r of u.roads) if (r.name) for (const [x, y] of r.line) {
    const d = Math.hypot(x - p.x, y + p.z); if (d < best) { best = d; street = r.name; }
  }
  $('q').placeholder = street || 'Адрес в Москве';
}, 500);
$('q').onchange = async e => {
  try {
    const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&bounded=1&viewbox=37.3,55.95,37.9,55.55&q=' + encodeURIComponent(e.target.value))).json();
    if (!r[0]) note = 'Адрес не найден';
    else { const [x, y] = toXY(+r[0].lat, +r[0].lon); mode = 2; cam.position.set(x, 80, -y + 100); yaw = 0; pitch = -.6; note = ''; }
  } catch { note = 'Поиск сейчас недоступен'; }
  e.target.blur(); if (note) setTimeout(() => note = '', 4000);
};
const el = renderer.domElement;
el.onpointerdown = e => { wake(); $('q').blur(); el.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, stick: e.pointerType === 'touch' && e.clientX < innerWidth / 2 }); };
el.onpointermove = e => {
  const p = touches.get(e.pointerId); if (!p) return;
  if (!p.stick) { yaw -= (e.clientX - p.x) * .004; pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - p.y) * .004)); }
  p.x = e.clientX; p.y = e.clientY;
};
el.onpointerup = el.onpointercancel = e => touches.delete(e.pointerId);

const tiles = new Map(), seen = new Set(), loading = new Set();
let status = '';
function load(key, i, j) {
  loading.add(key);
  loadTile(key).then(all => {
    const items = all.filter(f => !seen.has(f.id)); items.forEach(f => seen.add(f.id));
    const g = build(items); scene.add(g); tiles.set(key, { i, j, g, ids: items.map(f => f.id) }); status = '';
  }).catch(e => status = 'Квартал не загрузился, повторяю (' + e.message + ')').finally(() => loading.delete(key));
}
const around = [];
for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) around.push([a, b]);
around.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
function stream() {
  const [ci, cj] = tileOf(cam.position.x, -cam.position.z);
  for (const [k, t] of tiles) if (k !== 'big' && Math.max(Math.abs(t.i - ci), Math.abs(t.j - cj)) > 3) {
    scene.remove(t.g); t.g.children.forEach(x => { if (!x.isInstancedMesh) x.geometry.dispose(); else x.dispose(); }); t.ids.forEach(id => seen.delete(id)); tiles.delete(k);
  }
  if (!tiles.has('big') && !loading.has('big')) load('big');
  for (const [a, b] of around) {
    const i = ci + a, j = cj + b, key = i + '_' + j;
    if (loading.size < 4 && !tiles.has(key) && !loading.has(key)) load(key, i, j);
  }
}
setInterval(stream, 300);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), p = cam.position;
  let f = (keys.KeyW || 0) - (keys.KeyS || 0), s = (keys.KeyD || 0) - (keys.KeyA || 0);
  for (const t of touches.values()) if (t.stick) { f += Math.max(-1, Math.min(1, (t.sy - t.y) / 60)); s += Math.max(-1, Math.min(1, (t.x - t.sx) / 60)); }
  let dx, dz;
  if (mode === 1) {
    speed = Math.max(-8, Math.min(35, (speed + f * 14 * dt) * (1 - .5 * dt)));
    yaw -= s * dt * 1.6 * Math.max(-1, Math.min(1, speed / 5));
    dx = -Math.sin(yaw) * speed * dt; dz = -Math.cos(yaw) * speed * dt;
    if (blocked(p.x + dx, -(p.z + dz))) speed = dx = dz = 0;
  } else {
    const v = (mode ? 60 : 4) * (keys.ShiftLeft ? 3 : 1) * dt;
    dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v; dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v;
    if (mode === 2) p.y = Math.max(3, p.y + ((keys.Space || 0) - (keys.KeyC || 0)) * v);
  }
  if (mode === 2 || !blocked(p.x + dx, -p.z)) p.x += dx;
  if (mode === 2 || !blocked(p.x, -(p.z + dz))) p.z += dz;
  tick.value = clock.elapsedTime; cam.rotation.set(pitch, yaw, 0); dome.position.copy(p); sun.position.set(p.x + 200, 350, p.z + 150); sun.target.position.set(p.x, 0, p.z); ground.position.x = p.x; ground.position.z = p.z;
  move(dt, [...tiles.values()].flatMap(t => t.g.userData.roads), p); fall(dt, sky, p);
  marks.forEach(m => m.rotation.y += dt);
  audio?.set(speed, mode === 1, sky === 1);
  if (audio && Math.hypot(p.x, p.z) < 600 && clock.elapsedTime > nextChime) { audio.chime(); nextChime = clock.elapsedTime + 60; }
  const near = eggs.find(e => Math.hypot(p.x - e.p[0], -p.z - e.p[1]) < 70);
  const text = near?.text || note, hud = $('hud');
  hud.hidden = !text; if (hud.textContent !== text) hud.textContent = text;
  renderer.render(scene, cam);
});

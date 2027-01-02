import * as THREE from 'three';
import { loadTile, tileOf, toXY } from './data.js?v=1108';
import { build, blocked, night, snow, tick, ground as makeGround, floor, landmarks, autumn } from './world.js?v=1108';
import { loadDem, H } from './terrain.js?v=1108';
import places from './places.js?v=1108';
import { menu } from './ui.js?v=1108';
import { signs } from './signs.js?v=1108';
import { traffic, weather, sound } from './life.js?v=1108';

const $ = id => document.getElementById(id);
addEventListener('contextmenu', e => e.preventDefault());
let shadowKey = '';
$('osm').textContent = '© участники OpenStreetMap · 1.0.0';
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
const phone = matchMedia('(pointer: coarse)').matches, best = Math.min(devicePixelRatio, phone ? 1.6 : 2);
let roads = [];
let ratio = Math.min(best, 1.5), frames = 0, mark = 0, last = 0, loaded = false, glide = null, vf = 0, vs = 0;
let quality = 1;
let qualityFar = phone ? 1400 : 1800;
const applyQuality = () => {
  const preset = [
    { ratio: 1, shadow: 1024, far: 1400, traffic: .55, weather: 1200 },
    { ratio: phone ? 1.3 : 1.5, shadow: phone ? 1024 : 2048, far: phone ? 1400 : 1800, traffic: 1, weather: 2500 },
    { ratio: Math.min(2, devicePixelRatio), shadow: 4096, far: 2200, traffic: 1.35, weather: 4000 }
  ][quality];
  ratio = Math.min(preset.ratio, phone ? 1.6 : 2);
  renderer.setPixelRatio(ratio);
  sun.shadow.mapSize.setScalar(preset.shadow);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  qualityFar = preset.far;
  cam.far = preset.far;
  cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
  shadowKey = '';
};
renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; document.body.append(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .5, 4000);
cam.position.set(500, 90, 200); cam.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight('#dfeaff', '#6b5f50', 2), sun = new THREE.DirectionalLight('#fff', 1.5);
sun.position.set(1, 2, 1);
const ground = makeGround();
scene.add(hemi, sun, sun.target, ground);
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, far: 1500 });
sun.shadow.bias = -.00025; sun.shadow.normalBias = .04;
applyQuality();
const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, t: tick, cover: { value: .5 } },
  vertexShader: 'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 a,b; uniform float t,cover; varying vec3 v;
    float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1.,0.)),f.x),mix(r(i+vec2(0.,1.)),r(i+vec2(1.)),f.x),f.y);}
    void main(){
      vec3 d=normalize(v); float y=clamp(d.y,0.,1.);
      vec3 col=mix(a,b,pow(y,.6));
      vec2 p=d.xz/(y+.2)*2.+vec2(t*.008,0.);
      float c=n(p)*.55+n(p*2.3)*.3+n(p*5.1)*.15;
      c=smoothstep(1.-cover,1.25-cover,c)*smoothstep(.02,.2,y);
      col=mix(col,mix(a,vec3(1.),.7)*(.3+.7*min(1.,b.b*3.)),c*.85);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
}));
dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
const resize = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const move = traffic(scene, quality), fall = weather(scene, quality), showSigns = signs(scene);
let street = '';

let mode = 2, time = 0, sky = 0, speed = 0, yaw = .53, pitch = -.25, audio, egg = -1, note = '', nextChime = 0;
try {
  const saved = JSON.parse(localStorage.getItem('moskva-camera-v1') || 'null');
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) {
    cam.position.set(saved.x, saved.y || 90, saved.z);
    yaw = Number.isFinite(saved.yaw) ? saved.yaw : yaw;
    pitch = Number.isFinite(saved.pitch) ? saved.pitch : pitch;
    mode = [0, 1, 2].includes(saved.mode) ? saved.mode : mode;
    time = [0, 1, 2].includes(saved.time) ? saved.time : time;
    sky = [0, 1, 2].includes(saved.sky) ? saved.sky : sky;
    quality = [0, 1, 2].includes(saved.quality) ? saved.quality : quality;
  }
} catch {}
applyQuality();
move.setQuality(quality); fall.setQuality(quality);
paint();
const saveCamera = () => {
  try {
    localStorage.setItem('moskva-camera-v1', JSON.stringify({
      x: cam.position.x, y: cam.position.y, z: cam.position.z,
      yaw, pitch, mode, time, sky, quality
    }));
  } catch {}
};
setInterval(saveCamera, 4000);
addEventListener('pagehide', saveCamera);
function paint() {
  const [c, h, s, n] = [['#a9c8e8', 1.6, 2.4, 0], ['#f27d3c', 1.1, 1.2, .5], ['#0d1430', .5, .15, 1]][time];
  const col = sky ? new THREE.Color(c).lerp(new THREE.Color('#777f88'), .6 * (1 - n)) : new THREE.Color(c);
  dome.material.uniforms.a.value.copy(col); dome.material.uniforms.b.value.set(sky ? '#59616c' : ['#3f7cc4', '#4b5a8c', '#050a1c'][time]); scene.fog = new THREE.Fog(col, 300, sky ? Math.min(900, qualityFar) : qualityFar);
  dome.material.uniforms.cover.value = sky ? .75 : .5; hemi.intensity = h; sun.intensity = sky ? s * .3 : s; night.value = n; snow.value = sky === 2 ? 1 : 0;
  
}
function setMode() {
  mode = (mode + 1) % 3; speed = 0; const p = cam.position;
  if (mode === 2) return p.y = 90;
  const { x, z } = p;
  for (let r = 0; r < 200 && blocked(p.x, -p.z); r += 3) p.set(x + r * Math.cos(r), 0, z + r * Math.sin(r));
  p.y = mode ? 1.5 : 1.7; pitch = 0;
}
const actions = {
  KeyG: () => autumn.value = 1 - autumn.value,
  KeyE: () => { // облёт мест: камера в нужной стороне смотрит на объект
    const [[x, y], d, h, look, ry] = places[egg = (egg + 1) % places.length];
    mode = 2; speed = 0; yaw = ry; pitch = -Math.atan2(h - look, d || 400);
    cam.position.set(x + Math.sin(ry) * d, H(x, y) + h, -y + Math.cos(ry) * d);
    glide = cam.position.clone(); cam.position.y += 120; // плавный спуск к объекту
  },
  menu: () => {
    $('nav').classList.toggle('open');
  },
  KeyF: setMode, KeyT: () => { time = (time + 1) % 3; paint(); }, KeyR: () => { sky = (sky + 1) % 3; paint(); },
};
const keys = {}, touches = new Map();
const nav = $('nav'), menuButton = $('menu');
const syncMenuState = () => menuButton.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
new MutationObserver(syncMenuState).observe(nav, { attributes: true, attributeFilter: ['class'] });
syncMenuState();
addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) nav.classList.remove('open');
});
const wake = () => { try { audio ||= sound(); } catch {} };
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
  for (const t of tiles.values()) for (const r of t.g.userData.roads) if (!r.walk && Math.hypot(r.line[0][0] - p.x, r.line[0][1] + p.z) < 700) r.line.forEach(([x, y], i) => mc[i ? 'lineTo' : 'moveTo'](75 + (x - p.x) * Z, 75 - (y + p.z) * Z));
  mc.stroke(); mc.fillStyle = '#ffd23f';
  mc.save(); mc.translate(75, 75); mc.rotate(-yaw); mc.fillStyle = '#ff5a4a';
  mc.beginPath(); mc.moveTo(0, -9); mc.lineTo(6, 7); mc.lineTo(-6, 7); mc.fill(); mc.restore();
}
setInterval(drawMap, 200);
setInterval(() => {
  const p = cam.position, all = [...tiles.values()].map(t => t.g.userData);
  ground.userData.update(p.x, -p.z, all.flatMap(u => u.parks || []));
  showSigns(all.flatMap(u => u.signs), p);
  let best = 40; street = '';
  for (const u of all) for (const r of u.roads) if (r.name) for (const [x, y] of r.line) {
    const d = Math.hypot(x - p.x, y + p.z); if (d < best) { best = d; street = r.name; }
  }
  $('q').placeholder = street || 'Адрес в Москве';
}, 500);
let factTimer, place = -1;
const soft = () => renderer.domElement.animate?.([{ filter: 'brightness(.4)' }, { filter: 'none' }], 700);
const redraw = menu($('nav'), [
  { icon: '🚶', title: 'Режим', options: ['Пешком', 'Машина', 'Полёт'], get: () => mode, set: i => { while (mode !== i) setMode(); } },
  { icon: '🕒', title: 'Время', options: ['День', 'Закат', 'Ночь'], get: () => time, set: i => { time = i; paint(); soft(); } },
  { icon: '⛅', title: 'Погода', options: ['Ясно', 'Дождь', 'Снег'], get: () => sky, set: i => { sky = i; paint(); soft(); } },
  { icon: '🍃', title: 'Сезон', options: ['Лето', 'Осень'], get: () => autumn.value, set: i => { autumn.value = i; soft(); } },
  { icon: '🎯', title: 'Качество', options: ['Экономия', 'Стандарт', 'Максимум'], get: () => quality, set: i => { quality = i; applyQuality(); move.setQuality(i); fall.setQuality(i); paint(); soft(); saveCamera(); } },
  { icon: '📍', title: 'Места', options: places.map(p => p[5]), get: () => place, set: i => {
    egg = i - 1; actions.KeyE(); soft(); place = i;
    note = places[i][5] + '. ' + places[i][6]; clearTimeout(factTimer); factTimer = setTimeout(() => note = '', 8000);
  } }
], wake);
for (const k of ['KeyF', 'KeyT', 'KeyR']) { const fn = actions[k]; actions[k] = () => { fn(); redraw(); }; }
// факты на заставке
const tip = () => { const p = places[Math.random() * places.length | 0]; if (!loaded) { $('note').textContent = p[5] + '. ' + p[6]; setTimeout(tip, 3000); } };
setTimeout(tip, 100);
// видимый джойстик под левым пальцем
const joy = $('joy'), knob = $('knob'), view = renderer.domElement;
let jid = null, jx = 0, jy = 0;
view.addEventListener('pointerdown', e => {
  $('nav').classList.remove('open');
  if (jid !== null || e.pointerType !== 'touch' || e.clientX >= innerWidth / 2) return;
  jid = e.pointerId; jx = e.clientX; jy = e.clientY;
  joy.style.left = jx - 55 + 'px'; joy.style.top = jy - 55 + 'px'; joy.classList.add('on');
});
view.addEventListener('pointermove', e => {
  if (e.pointerId !== jid) return;
  const dx = e.clientX - jx, dy = e.clientY - jy, k = Math.min(1, 45 / (Math.hypot(dx, dy) || 1));
  knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
});
const release = e => { if (e.pointerId !== jid) return; jid = null; joy.classList.remove('on'); knob.style.transform = ''; };
view.addEventListener('pointerup', release); view.addEventListener('pointercancel', release);
let addressSearchRequest = 0, addressSearchController = null;
$('q').onchange = async e => {
  const query = e.target.value.trim();
  if (!query) { addressSearchController?.abort(); addressSearchRequest++; note = ''; e.target.blur(); return; }
  addressSearchController?.abort();
  const request = ++addressSearchRequest;
  let search;
  e.target.setAttribute('aria-busy', 'true');
  e.target.classList.add('searching');
  note = 'Ищем адрес…';
  const controller = new AbortController();
  addressSearchController = controller;
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    search = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
      format: 'json',
      limit: '1',
      bounded: '1',
      addressdetails: '1',
      'accept-language': 'ru',
      viewbox: '37.36,55.92,37.85,55.57',
      q: query
    }), { signal: controller.signal });
    if (!search.ok) throw new Error(search.status);
    const r = await search.json();
    if (request !== addressSearchRequest) return;
    if (!r[0]) {
      note = 'Адрес не найден';
    } else {
      const lat = +r[0].lat, lon = +r[0].lon;
      if (lat < 55.57 || lat > 55.92 || lon < 37.36 || lon > 37.85) { note = 'Адрес находится за пределами Москвы'; }
      else {
        const [x, y] = toXY(lat, lon);
        mode = 2; speed = 0; cam.position.set(x, 80, -y + 100); yaw = 0; pitch = -.6;
        e.target.value = r[0].display_name.replace(/, Россия.*$/, '');
        note = '';
      }
    }
  } catch (error) {
    if (request === addressSearchRequest) note = error.name === 'AbortError' ? 'Поиск занял слишком много времени' : 'Поиск сейчас недоступен';
  } finally {
    clearTimeout(timeout);
    if (request === addressSearchRequest) {
      addressSearchController = null;
      e.target.removeAttribute('aria-busy');
      e.target.classList.remove('searching');
    }
  }
  e.target.blur(); if (request === addressSearchRequest && note) setTimeout(() => { if (note === 'Адрес не найден' || note === 'Адрес находится за пределами Москвы' || note === 'Поиск сейчас недоступен' || note === 'Поиск занял слишком много времени') note = ''; }, 4000);
};
$('q').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
  if (e.key === 'Escape') { addressSearchController?.abort(); addressSearchRequest++; addressSearchController = null; e.currentTarget.value = ''; note = ''; e.currentTarget.removeAttribute('aria-busy'); e.currentTarget.classList.remove('searching'); e.currentTarget.blur(); }
});
const el = renderer.domElement;
el.onpointerdown = e => { wake(); $('q').blur(); el.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, stick: e.pointerType === 'touch' && e.clientX < innerWidth / 2 }); };
el.onpointermove = e => {
  const p = touches.get(e.pointerId); if (!p) return;
  if (!p.stick) { yaw -= (e.clientX - p.x) * .004; pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - p.y) * .004)); }
  p.x = e.clientX; p.y = e.clientY;
};
el.onpointerup = el.onpointercancel = e => touches.delete(e.pointerId);

const tiles = new Map(), seen = new Set(), loading = new Set(), tileFailures = new Map();
let status = '';
function load(key, i, j) {
  loading.add(key);
  loadTile(key).then(async all => {
    const items = all.filter(f => !seen.has(f.id)); items.forEach(f => seen.add(f.id));
    const g = await build(items); scene.add(g); tiles.set(key, { i, j, g, ids: items.map(f => f.id) }); roads = [...tiles.values()].flatMap(t => t.g.userData.roads); tileFailures.delete(key); status = '';
  }).catch(e => {
    tileFailures.set(key, performance.now() + 5000);
    status = 'Квартал не загрузился, повторяю (' + e.message + ')';
  }).finally(() => loading.delete(key));
}
const around = [];
for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) around.push([a, b]);
around.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
function stream() {
  const [ci, cj] = tileOf(cam.position.x, -cam.position.z);
  for (const [k, t] of tiles) if (k !== 'big' && Math.max(Math.abs(t.i - ci), Math.abs(t.j - cj)) > (phone ? 2 : 3)) {
    scene.remove(t.g); t.g.children.forEach(x => { if (!x.isInstancedMesh) x.geometry.dispose(); else x.dispose(); }); t.ids.forEach(id => seen.delete(id)); tiles.delete(k); roads = [...tiles.values()].flatMap(t => t.g.userData.roads);
  }
  if (!tiles.has('big') && !loading.has('big') && (tileFailures.get('big') || 0) < performance.now()) load('big');
  for (const [a, b] of around) {
    const i = ci + a, j = cj + b, key = i + '_' + j;
    if (tiles.has('big') && loading.size < (loaded ? 1 : 4) && (!phone || Math.hypot(a, b) <= 2) && !tiles.has(key) && !loading.has(key) && (tileFailures.get(key) || 0) < performance.now()) load(key, i, j);
  }
}
loadDem().then(() => { scene.add(landmarks()); setInterval(stream, 300); });

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  if (document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(clock.getDelta(), .05), p = cam.position;
  let f = (keys.KeyW || 0) - (keys.KeyS || 0), s = (keys.KeyD || 0) - (keys.KeyA || 0);
  for (const t of touches.values()) if (t.stick) { f += Math.max(-1, Math.min(1, (t.sy - t.y) / 60)); s += Math.max(-1, Math.min(1, (t.x - t.sx) / 60)); }
  f = vf += (f - vf) * Math.min(1, dt * 7); s = vs += (s - vs) * Math.min(1, dt * 7);
  if (glide) { p.lerp(glide, Math.min(1, dt * 2.5)); if (f || s || p.distanceTo(glide) < 1) glide = null; }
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
  tick.value = clock.elapsedTime; cam.rotation.set(pitch, yaw, 0); dome.position.copy(p); 
  const sx = Math.round(p.x / 80) * 80, sz = Math.round(p.z / 80) * 80, sk = sx + ',' + sz + ',' + time + ',' + tiles.size;
  if (sk !== shadowKey) {
    shadowKey = sk; const sy = H(sx, -sz);
    sun.position.set(sx + 280, sy + 240, sz + 150); sun.target.position.set(sx, sy, sz); renderer.shadowMap.needsUpdate = true;
  } const gh = mode === 2 ? H(p.x, -p.z) : floor(p.x, -p.z);
  p.y = mode === 2 ? Math.max(gh + 3, p.y) : gh + (mode ? 1.5 : 1.7);
  const near = mode === 2 ? Math.max(1, Math.min(6, (p.y - gh) / 25)) : .5;
  if (Math.abs(cam.near - near) > near * .2) { cam.near = near; cam.updateProjectionMatrix(); }
  move(dt, roads, p); fall(dt, sky, p);
  audio?.set(speed, mode === 1, sky === 1);
  if (audio && Math.hypot(p.x, p.z) < 600 && clock.elapsedTime > nextChime) { audio.chime(); nextChime = clock.elapsedTime + 60; }
  const text = note || status, hud = $('hud');
  hud.hidden = !text; if (hud.textContent !== text) hud.textContent = text;
  frames++; if (!loaded) renderer.shadowMap.needsUpdate = true;
  if (!loaded) loader();
  const now = clock.elapsedTime;
  if (loaded && now - mark > 6) { // под слабый телефон снижаем разрешение
    const fps = (frames - last) / (now - mark), next = fps < 28 ? Math.max(1, ratio - .25) : ratio;
    if (next !== ratio) { renderer.setPixelRatio(ratio = next); resize(); }
    mark = now; last = frames;
  }
  renderer.render(scene, cam);
});

function loader() {
  const [ci, cj] = tileOf(cam.position.x, -cam.position.z);
  let n = tiles.has('big') ? 1 : 0;
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (tiles.has((ci + a) + '_' + (cj + b))) n++;
  const progress = Math.min(100, n * 10);
  $('bar').style.width = progress + '%';
  $('pct').textContent = progress + '%';
  $('track').setAttribute('aria-valuenow', progress);
  $('loadstate').textContent = n < 1 ? 'Подключаем карту города' : n < 4 ? 'Собираем центральные кварталы' : n < 10 ? 'Подгружаем соседние улицы' : 'Город готов к прогулке';
  if (n === 10 || clock.elapsedTime > 30) {
    loaded = true;
    $('load').setAttribute('aria-busy', 'false');
    $('load').classList.add('done');
  }
}

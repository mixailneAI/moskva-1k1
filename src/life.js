import * as THREE from 'three';
import { H } from './terrain.js?v=1106';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function model(parts) {
  return mergeGeometries(parts.map(([g, color, x, y, z]) => {
    g = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g.translate(x, y, z);
  }));
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const car = () => model([
  [box(1.9, .55, 4.4), '#fff', 0, 0, 0], [box(1.75, .55, 2.3), '#223', 0, .52, -.2], [box(1.7, .1, 1.7), '#fff', 0, .84, -.25],
  ...[[-.9, 1.4], [.9, 1.4], [-.9, -1.4], [.9, -1.4]].flatMap(([x, z]) => [
    [new THREE.CylinderGeometry(.36, .36, .28, 20).rotateZ(Math.PI / 2), '#111', x, -.28, z],
    [new THREE.CylinderGeometry(.18, .18, .3, 12).rotateZ(Math.PI / 2), '#aaa', x, -.28, z]]),
  ...[-.6, .6].flatMap(x => [[box(.4, .16, .05), '#ffe9a0', x, .08, 2.21], [box(.4, .16, .05), '#c00', x, .08, -2.21]])]);
const person = () => model([
  [box(.18, .75, .22), '#333', -.13, -.5, 0], [box(.18, .75, .22), '#333', .13, -.5, 0],
  [new THREE.CapsuleGeometry(.26, .35, 4, 10), '#fff', 0, .2, 0], [new THREE.SphereGeometry(.18, 12, 10), '#e0b090', 0, .8, 0]]);
const bus = () => model([[box(2.6, 2.5, 11), '#fff', 0, 0, 0], [box(2.66, 1, 10), '#223', 0, .45, 0], [box(2.4, .25, 9), '#ddd', 0, 1.35, 0],
  ...[[-1.25, 3.8], [1.25, 3.8], [-1.25, -3.8], [1.25, -3.8]].map(([x, z]) => [new THREE.CylinderGeometry(.55, .55, .35, 18).rotateZ(Math.PI / 2), '#111', x, -1.2, z])]);
const train = len => model([[box(2.6, 2.8, len), '#fff', 0, 0, 0], [box(2.66, .9, len - 1.5), '#223', 0, .5, 0], [box(2.65, .3, len), '#ddd', 0, -.5, 0]]);
export function traffic(scene, quality = 1) {
  const d = new THREE.Object3D();
  const make = (geo, n, walk, colors) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
    m.frustumCulled = false; scene.add(m);
    return { m, walk, a: Array.from({ length: n }, (_, i) => (m.setColorAt(i, new THREE.Color(colors[i % colors.length])), { v: walk ? 1 + Math.random() : 7 + Math.random() * 8 })) };
  };
  const baseCounts = [14, 90, 180, 10, 12], capacities = baseCounts.map(n => Math.ceil(n * 1.35));
  const groups = [make(bus(), capacities[0], false, ['#2b7bd6', '#c9433a', '#2f7d62']), make(car(), capacities[1], false, ['#f2c200', '#eee', '#222', '#a33', '#31537d', '#dfe2dc']), make(person(), capacities[2], true, ['#345', '#a44', '#575', '#c96', '#bca', '#777'])];
  groups.push({ ...make(train(14), capacities[3], false, ['#d7262b']), type: 'tram' }, { ...make(train(22), capacities[4], false, ['#c9433a']), type: 'rail' });
  const setQuality = q => groups.forEach((g, i) => { g.m.count = Math.round(baseCounts[i] * [0.55, 1, 1.35][q]); });
  setQuality(quality);
  const update = (dt, roads, p) => {
    for (const g of groups) {
      if (g.src !== roads) { g.src = roads; g.list = roads.filter(r => r.type === (g.type || (g.walk ? 'walk' : 'car'))); }
      const list = g.list;
      g.m.visible = !!list.length;
      if (!list.length) continue;
      g.a.forEach((c, i) => {
        if (i >= g.m.count) return;
        const far = q => Math.hypot(q[0] - p.x, q[1] + p.z) > 500;
        if (!c.l || c.k >= c.l.length - 1 || far(c.l[c.k])) {
          for (let n = 0; n < 30; n++) { c.l = list[Math.random() * list.length | 0].line; c.k = Math.random() * (c.l.length - 1) | 0; if (!far(c.l[c.k])) break; }
          c.t = 0;
        }
        const a = c.l[c.k], b = c.l[c.k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        c.t += c.v * dt / len;
        const o = g.walk || g.type ? 0 : 1.9 / len; // правая полоса
        d.position.set(a[0] + (b[0] - a[0]) * c.t + (b[1] - a[1]) * o, g.walk ? 1.4 : g.a.length < 20 ? 2.35 : 1.3, -(a[1] + (b[1] - a[1]) * c.t - (b[0] - a[0]) * o));
        d.position.y += a[2] === undefined ? H(d.position.x, -d.position.z) : a[2] + (b[2] - a[2]) * c.t;
        d.rotation.y = Math.atan2(b[0] - a[0], a[1] - b[1]);
        d.updateMatrix(); g.m.setMatrixAt(i, d.matrix);
        if (c.t >= 1) { c.k++; c.t = 0; }
      });
      g.m.instanceMatrix.needsUpdate = true;
    }
  };
  update.setQuality = setQuality;
  return update;
}
export function weather(scene, quality = 1) {
  const max = 4000, a = Float32Array.from({ length: max * 3 }, (_, i) => Math.random() * (i % 3 === 1 ? 40 : 80));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .15 }));
  pts.frustumCulled = false; scene.add(pts);
  let count = [1200, 2500, 4000][quality];
  g.setDrawRange(0, count);
  const update = (dt, kind, p) => {
    pts.visible = kind > 0; pts.material.color.set(kind === 1 ? '#9bc' : '#fff');
    for (let i = 1; i < count * 3; i += 3) a[i] = (a[i] - dt * (kind === 1 ? 25 : 3) + 40) % 40;
    g.attributes.position.needsUpdate = true;
    pts.position.set(p.x - 40, p.y - 20, p.z - 40);
  };
  update.setQuality = q => { count = [1200, 2500, 4000][q]; g.setDrawRange(0, count); };
  return update;
}
export function sound() {
  const c = new AudioContext(), buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  buf.getChannelData(0).forEach((_, i, a) => a[i] = Math.random() * 2 - 1);
  const noise = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain(), osc = c.createOscillator(), eg = c.createGain();
  noise.buffer = buf; noise.loop = true; osc.type = 'sawtooth'; eg.gain.value = 0;
  noise.connect(lp).connect(ng).connect(c.destination); osc.connect(eg).connect(c.destination); noise.start(); osc.start();
  const chime = () => [659, 523, 587, 392].forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .7;
    o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + 2);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 2);
  });
  return { chime, set(speed, car, rain) { lp.frequency.value = rain ? 3000 : 300; ng.gain.value = rain ? .12 : .05; osc.frequency.value = 45 + Math.abs(speed) * 5; eg.gain.value = car ? .04 : 0; } };
}

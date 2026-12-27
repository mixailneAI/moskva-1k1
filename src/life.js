import * as THREE from 'three';
import { toXY } from './data.js';
export function traffic(scene) {
  const d = new THREE.Object3D();
  const make = (geo, n, walk, colors) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), n);
    m.frustumCulled = false; scene.add(m);
    return { m, walk, a: Array.from({ length: n }, (_, i) => (m.setColorAt(i, new THREE.Color(colors[i % colors.length])), { v: walk ? 1 + Math.random() : 7 + Math.random() * 8 })) };
  };
  const groups = [make(new THREE.BoxGeometry(1.9, 1.4, 4.4), 60, false, ['#f2c200', '#eee', '#222', '#a33']), make(new THREE.CapsuleGeometry(.3, 1.1), 120, true, ['#345', '#a44', '#575', '#c96'])];
  return (dt, roads, p) => {
    for (const g of groups) {
      const list = roads.filter(r => r.walk === g.walk);
      g.m.visible = !!list.length;
      if (!list.length) continue;
      g.a.forEach((c, i) => {
        const far = q => Math.hypot(q[0] - p.x, q[1] + p.z) > 500;
        if (!c.l || c.k >= c.l.length - 1 || far(c.l[c.k])) {
          for (let n = 0; n < 30; n++) { c.l = list[Math.random() * list.length | 0].line; c.k = Math.random() * (c.l.length - 1) | 0; if (!far(c.l[c.k])) break; }
          c.t = 0;
        }
        const a = c.l[c.k], b = c.l[c.k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        c.t += c.v * dt / len;
        d.position.set(a[0] + (b[0] - a[0]) * c.t, g.walk ? 1 : 1.3, -(a[1] + (b[1] - a[1]) * c.t));
        d.rotation.y = Math.atan2(b[0] - a[0], a[1] - b[1]);
        d.updateMatrix(); g.m.setMatrixAt(i, d.matrix);
        if (c.t >= 1) { c.k++; c.t = 0; }
      });
      g.m.instanceMatrix.needsUpdate = true;
    }
  };
}
export function weather(scene) {
  const n = 2500, a = Float32Array.from({ length: n * 3 }, (_, i) => Math.random() * (i % 3 === 1 ? 40 : 80));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .15 }));
  pts.frustumCulled = false; scene.add(pts);
  return (dt, kind, p) => {
    pts.visible = kind > 0; pts.material.color.set(kind === 1 ? '#9bc' : '#fff');
    for (let i = 1; i < n * 3; i += 3) a[i] = (a[i] - dt * (kind === 1 ? 25 : 3) + 40) % 40;
    g.attributes.position.needsUpdate = true;
    pts.position.set(p.x - 40, p.y - 20, p.z - 40);
  };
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
export const eggs = [
  [55.7638, 37.592, 'Патриаршие: гражданин в берете и очень большой кот ищут трамвай.'],
  [55.7566, 37.6225, 'Очередь потереть нос бронзовой собаке. Экзамен сам себя не сдаст.'],
  [55.7156, 37.8176, 'Выхино, час пик. Вы уже в вагоне, хотя не собирались.'],
  [55.74, 37.533, 'Кутузовский перекрыт. Кортеж будет «через пять минут» уже сорок.'],
  [55.761, 37.642, 'Чистые пруды: трамвай ждут все, приходят три сразу.'],
  [55.764, 37.606, 'Плитку уложили отлично. Поэтому сейчас переложат.'],
  [55.7101, 37.542, 'Воробьёвы горы: салют виден всем, кроме того, кто отошёл за шаурмой.'],
  [55.7494, 37.5912, 'Арбат: художник рисует вас за пять минут и похожего человека.'],
  [55.751, 37.6278, 'Парящий мост. Парит в основном фотограф.'],
  [55.7312, 37.601, 'Парк Горького: самокатчик уступил дорогу. Свидетели не верят.']
].map(([lat, lon, text]) => ({ p: toXY(lat, lon), text }));

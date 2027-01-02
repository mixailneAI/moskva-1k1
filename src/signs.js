import * as THREE from 'three';
import { H } from './terrain.js?v=1105';
export function signs(scene) {
  const cache = new Map(), colors = ['#7a1f1f', '#14532d', '#1f2a44', '#3b2f2f', '#5b2a86'];
  const geo = new THREE.PlaneGeometry(1, 1);
  const pool = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.visible = false; scene.add(m); return m; });
  function tex({ text, type }) {
    const key = type + text;
    if (!cache.has(key)) {
      const c = document.createElement('canvas'); c.width = type === 'num' ? 128 : type === 'metro' ? 256 : 384; c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = type === 'num' ? '#1d4f91' : type === 'metro' ? '#c8102e' : colors[text.length % 5];
      g.fillRect(0, 0, c.width, 64);
      g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, c.width / 2, 34, c.width - 12);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t);
    }
    return cache.get(key);
  }
  return (list, p) => {
    if (cache.size > 500) { cache.forEach(t => t.dispose()); cache.clear(); }
    const d = s => Math.hypot(s.x - p.x, s.y + p.z);
    const near = list.filter(s => d(s) < (s.far || 180)).sort((a, b) => d(a) - d(b));
    pool.forEach((m, i) => {
      const s = near[i]; m.visible = !!s; if (!s) return;
      m.material.map = tex(s); m.material.needsUpdate = true;
      if (s.type === 'metro' || s.type === 'mon') { m.scale.set(s.type === 'mon' ? 10 : 2.4, s.type === 'mon' ? 1.6 : .6, 1); m.position.set(s.x, H(s.x, s.y) + (s.h || 4.5), -s.y); m.rotation.y = Math.atan2(p.x - s.x, p.z + s.y); }
      else { m.scale.set(s.type === 'num' ? 1.4 : 4.5, s.type === 'num' ? .7 : .75, 1); m.position.set(s.x, H(s.x, s.y) + (s.h || (s.type === 'num' ? 4.6 : 3.5)), -s.y); m.rotation.y = s.angle; }
    });
  };
}

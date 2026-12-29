import * as THREE from 'three';
// пять фасадов 1024×1024, по 4 окна и 4 этажа; рисуются в браузере
const rects = [[.26, .74, .18, .82], [.14, .86, .26, .78], [.03, .97, .04, .96], [.24, .76, .28, .76], [.18, .82, .24, .8]];
export const facades = rects.map(([x0, x1, y0, y1], style) => {
  const c = document.createElement('canvas'); c.width = c.height = matchMedia('(pointer: coarse)').matches ? 512 : 1024;
  const g = c.getContext('2d'); g.scale(c.width / 1024, c.width / 1024);
  const box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  let seed = style + 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  box('#d4d4d4', 0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) box(rnd() > .5 ? '#ffffff22' : '#00000018', rnd() * 1024, rnd() * 1024, 2 + rnd() * 5, 2 + rnd() * 5);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const X = i * 256, Y = j * 256, x = X + x0 * 256, y = Y + (1 - y1) * 256, w = (x1 - x0) * 256, h = (y1 - y0) * 256;
    if (style === 0) { box('#eee', X, Y, 256, 14); box('#0004', X, Y + 14, 256, 6); box('#bbb', X, Y, 10, 256); }
    if (style === 1 || style === 3 || style === 4) { box('#0006', X, Y, 256, 4); box('#0006', X, Y, 4, 256); }
    if (style === 3) for (let r = 0; r < 256; r += 16) box('#0001', X, Y + r, 256, 2);
    if (style === 4) { if (i === 0) box('#8a5a48', X, Y, 256, 256); box('#8a5a48', X, Y + 236, 256, 20); }
    box(style === 2 ? '#41597a' : '#f2f0ea', x, y, w, h);
    const sky = g.createLinearGradient(x, y, x + w * .4, y + h); const lit = rnd() > .5 ? '#7fa0c4' : '#4d6584';
    (style === 2 ? ['#b4d2f0', '#5b89bb', '#31537d'] : [lit, '#223246', '#121a27']).forEach((v, k) => sky.addColorStop(k / 2, v));
    g.fillStyle = sky; g.fillRect(x + 9, y + 9, w - 18, h - 18);
    if (style !== 2 && rnd() > .55) box(['#d9cdb0', '#e8e4da', '#9a6a5a', '#8ea0a8'][rnd() * 4 | 0], x + 9, y + 9, (w - 18) * (.25 + rnd() * .3), h - 18);
    box(style === 2 ? '#41597a' : '#f2f0ea', x + w / 2 - 2, y, style === 2 ? 4 : 8, h); if (style !== 2) box('#f2f0ea', x, y + h * .32, w, 7);
    box('#0007', x + 9, y + 9, w - 18, 12);
    if (style !== 2) { box('#fafafa', x - 8, y + h, w + 16, 9); box('#0005', x - 8, y + h + 9, w + 16, 7); }
    if (style && style !== 2 && i % 2) { box('#b9bcc0', x - 14, y + h * .62, w + 28, h * .42); for (let b = 0; b < w + 28; b += 18) box('#0004', x - 14 + b, y + h * .66, 5, h * .34); box('#eee', x - 16, y + h * .6, w + 32, 9); }
    if (style !== 2) { const d = g.createLinearGradient(0, y + h, 0, y + h + 40); d.addColorStop(0, '#0004'); d.addColorStop(1, '#0000'); g.fillStyle = d; g.fillRect(x + rnd() * w * .5, y + h + 16, w * .4, 40); if (i === 0) { box('#5d6066', X + 14, Y, 9, 256); box('#0005', X + 23, Y, 4, 256); } }
    if (rnd() > .85 && style !== 2) { box('#e4e6e8', x + w - 20, y + h - 10, 54, 34); box('#0006', x + w - 12, y + h - 3, 28, 20); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
});

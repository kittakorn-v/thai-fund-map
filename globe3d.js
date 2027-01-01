// ลูกโลก 3D: แผ่นดินเป็นแผ่นนูน แท่งสูงตามจำนวน ป้ายธงเป็นปุ่มจริงวางทับภาพ
import { Mesh, View } from './gl3d.js?v=myclz4m5';
import { LAND, COORD } from './worldmap.js?v=myclz4m5';
const R = 2, rad = Math.PI / 180, dir = (lon, lat) => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)];
function globeMesh(items, sel) {
  const m = new Mesh(), green = [.09, .42, .2, 0]; m.s(0, 0, 0, R, '#1c5fa8', 1, 72);
  const sea = Array.from({ length: 49 }, (_, i) => { const a = -Math.PI / 2 + i / 48 * Math.PI; return [i % 48 ? R * 1.001 * Math.cos(a) : 0, R * 1.001 * Math.sin(a)]; }); m.v.length = 0; m.l(0, 0, 0, sea, '#1c5fa8', 96, true);
  LAND.forEach((row, i) => [...row].forEach((c, j) => {
    if (c !== '#') return; const lon = -167 + j * 2, lat = 78 - i * 2, k = .98, H = R * 1.022, P = (a, b, r) => dir(lon + a * k, lat + b * k).map(v => v * r), n = dir(lon, lat), on = (y, x) => LAND[y]?.[x] === '#';
    const col = green.map((v, q) => q < 3 ? v * (.86 + ((i * 7 + j * 13) % 5) * .07) : v), q = [P(-1, -1, H), P(1, -1, H), P(1, 1, H), P(-1, 1, H)]; m.q(...q, n, n, n, n, col);
    [[0, 1, i + 1, j, 0, -1], [1, 2, i, j + 1, 1, 0], [2, 3, i - 1, j, 0, 1], [3, 0, i, j - 1, -1, 0]].forEach(([a, b, y, x, u, w]) => { if (on(y, x)) return; const o = P(u, w, 1), s = o.map((v, z) => v - n[z]), g = t => q[t].map(v => v * R / H); m.q(q[a], q[b], g(b), g(a), s, s, s, s, col.map((v, z) => z < 3 ? v * .7 : v)); });
  }));
  const top = Math.max(...items.map(x => x.n), 1);
  for (const x of items) { x.h = .1 + .75 * Math.sqrt(x.n / top); x.d = dir(...COORD[x.k]); x.p = x.d.map(v => v * (R + x.h + .04)); m.r(x.d.map(v => v * R), x.d.map(v => v * (R + x.h)), .035, x.k === sel ? '#ffd23f*' : '#f07f2e', .035, 12).s(...x.d.map(v => v * (R + x.h)), .05, x.k === sel ? '#ffd23f*' : '#ffa45c', 1, 12); }
  return m;
}
// items: [{k, n, icon, name}] คืนตัวควบคุม { go(places), all() }
export function openGlobe(box, items, sel, pick, unit) {
  items = items.filter(x => COORD[x.k]).sort((a, b) => b.n - a.n);
  const canvas = document.createElement('canvas'), pins = document.createElement('div'); canvas.setAttribute('aria-label', 'ลูกโลก 3 มิติ ลากเพื่อหมุน'); pins.className = 'gp'; box.replaceChildren(canvas, pins);
  for (const x of items) { const b = x.b = document.createElement('button'); b.textContent = `${x.icon} ${x.n}`; b.title = `${x.name} ${x.n} ${unit}`; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', x.k === sel); b.onclick = () => pick(x.k); pins.append(b); }
  const mesh = globeMesh(items, sel), first = items.find(x => x.k === sel) || items[0], start = first ? COORD[first.k] : [100, 15];
  let view; const frame = (at, e) => {
    const w = canvas.clientWidth, h = canvas.clientHeight, used = [];
    for (const x of [...items].sort((a, b) => (b.k === sel) - (a.k === sel))) { // ป้ายหลังลูกโลกหรือทับป้ายที่ใหญ่กว่าจะซ่อน ซูมเข้าแล้วจะเห็น
      const L = Math.hypot(...e), facing = (x.d[0] * e[0] + x.d[1] * e[1] + x.d[2] * e[2]) / L, [u, v] = at(x.p), X = u * w, Y = v * h - 16, W = x.w ??= x.b.offsetWidth || 60;
      const hit = facing < R / L + .04 || X < W / 2 || X > w - W / 2 || Y < 12 || Y > h - 12 || used.some(([a, b, c]) => Math.abs(a - X) < (W + c) / 2 + 2 && Math.abs(b - Y) < 27);
      x.b.style.visibility = hit ? 'hidden' : 'visible'; if (!hit) { used.push([X, Y, W]); x.b.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%)`; }
    }
  };
  view = new View(canvas, mesh, { globe: true, target: [0, 0, 0], range: 3, yaw: start[0] * rad, pitch: Math.max(-1.2, Math.min(1.2, start[1] * rad)), dist: 11, near: 5.5, far: 13, low: -1.45, high: 1.45, wide: 1, wheel: true, slow: true, spin: .08, once: true, onframe: frame });
  pins.onpointerenter = () => { view.o.spin = 0; }; pins.onfocusin = () => { view.o.spin = 0; };
  return {
    go(places) { const l = items.filter(x => places.includes(x.k)); if (!l.length) return; const s = [0, 1, 2].map(i => l.reduce((t, x) => t + x.d[i], 0)), L = Math.hypot(...s), far = Math.max(...l.map(x => Math.acos(Math.min(1, x.d.reduce((t, v, i) => t + v * s[i] / L, 0))))); view.o.spin = 0; view.fly(Math.atan2(s[0], s[2]), Math.asin(s[1] / L), Math.min(10, 6 + far * 4)); },
    all() { view.fly(view.yaw, .25, 11); }, zoom: k => view.zoom(k), view,
  };
}

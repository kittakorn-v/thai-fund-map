import { position, xirr, indexAt, chartShard, emaDays } from './metrics.js?v=mydvyrhy';
import { CRITERIA, score } from './scoring.js?v=mydvyrhy';
import { MISC, PLACES, placeOf, taxOf, special, baseName, splitOf, ZONES, zoneShare } from './classify.js?v=mydvyrhy';
import { pickPlan } from './plan.js?v=mydvyrhy';
import { landPath, layout, viewOf, nearest, COORD, W as MW, H as MH } from './worldmap.js?v=mydvyrhy';
import { GROUPS, TECH, SECTORS, MARKETS, defaultWeights, scoreStocks, totalOf } from './stocks.js?v=mydvyrhy';
import { WAR, WAR_TYPE, WAR_STOCK, WAR_FUND, warIn, warStock, warFund as warFundOf, warPass, spreadPick } from './war.js?v=mydvyrhy';
import { FACTORS, grahamOf, smoothAt } from './value.js?v=mydvyrhy';
import { BUSINESS } from './business.js?v=mydvyrhy';
import { View } from './gl3d.js?v=mydvyrhy';
import { sceneMesh } from './scene3d.js?v=mydvyrhy';
import { openGlobe } from './globe3d.js?v=mydvyrhy';
import { simItems, simList, simYield } from './sim.js?v=mydvyrhy';
const warFund = f => warFundOf(f, cat.categories[f.cat]?.name);

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const main = $('#main'), dlg = $('#dlg'), tip = $('#tip');
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const NF = {}; // เก็บตัวจัดรูปแบบไว้ใช้ซ้ำ เร็วกว่า toLocaleString มากเมื่อมีหลายพันแถว
const nf = (x, n = 2) => x == null || !Number.isFinite(x) ? '–' : (NF[n] ??= new Intl.NumberFormat('th-TH', { minimumFractionDigits: n, maximumFractionDigits: n })).format(x);
const pc = (x, n = 2) => x == null || !Number.isFinite(x) ? '–' : nf(x * 100, n) + '%';
const sg = (x, f) => x == null || !Number.isFinite(x) ? '–' : `<span class="${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${x > 0 ? '+' : ''}${f(x)}</span>`;
const th = d => new Date(d + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });

// โหมดเผยแพร่ (สร้างด้วย build-share.js): อ่านข้อมูลจากไฟล์ที่แนบมา ไม่มีเซิร์ฟเวอร์ พอร์ตดูได้อย่างเดียว
const SNAP = document.documentElement.dataset.snapshot === '1';
const ACCT = '024145'; // เลขบัญชีสมมติ ใช้แสดงผลเท่านั้น
const REAL = SNAP ? 'พอร์ตของฉัน' : 'พอร์ตจริง'; // หน้าเผยแพร่เป็นพอร์ตจำลอง จึงไม่เรียกว่าพอร์ตจริง
const files = new Map();
const file = n => { if (!files.has(n)) files.set(n, fetch(n + '?v=mydvyrhy').then(r => { if (!r.ok) throw new Error('โหลดข้อมูลไม่สำเร็จ'); return r.json(); }).catch(e => { files.delete(n); throw e; })); return files.get(n); };
async function snapApi(path, opt) {
  const u = new URL(path, 'http://x/'), p = u.pathname.slice(1), y = u.searchParams.get('years') || 3;
  if (p === 'catalog') { const [m, funds] = await Promise.all([file('meta.json'), file('funds.json')]); return { ...m, funds }; }
  if (p === 'portfolio') {
    if (opt) { try { localStorage.setItem('fund-settings-2', JSON.stringify(JSON.parse(opt.body).settings)); } catch {} return { ok: true }; }
    const { txs, settings } = await file('portfolio.json'); let own = {}; try { own = JSON.parse(localStorage.getItem('fund-settings-2')) || {}; } catch {}
    return { txs, settings: { ...settings, ...own } };
  }
  if (p === 'dups' || p === 'war-funds') return file(p + '.json');
  if (p.startsWith('series/')) { const s = (await file('portfolio.json')).series[p.slice(7)]; if (!s) throw new Error('ไม่มีข้อมูลกองนี้ในหน้านี้'); return s; }
  if (p === 'mix') { const b = JSON.parse(opt.body), r = (await file('portfolio.json')).mix[b.years][b.bench]; if (!r) throw new Error('ไม่มีผลเทียบกับดัชนีนี้'); return r; }
  if (p === 'mylist') return [];
  if (p === 'stocks') {
    const [m, base, by] = await Promise.all([file('meta.json'), file('stocks.json'), file(`stocks-${y}y.json`)]), ks = GROUPS.flatMap(g => g.items.map(i => i[0]));
    return { running: false, at: m.stocksAt, fx: m.stocksFx, missing: [], error: '', n: base.length, rows: base.map((x, i) => ({ ...x, m: by[i][0], sp: Object.fromEntries(ks.map((k, j) => [k, by[i][1][j]]).filter(e => e[1] != null)) })) };
  }
  if (p === 'stock-value' || p === 'stock-price') {
    const id = u.searchParams.get('id'), f = await file(`stock-charts-${chartShard(id, 64)}.json`), x = f.s[id], line = l => l ? f.d[l[0]].map((d, i) => ({ d, v: l[1][i] })) : null;
    return p === 'stock-price' ? { s: line(x?.s) } : { p: line(x?.p), fair: (x?.f || []).map(([d, v]) => ({ d, v })), gr: (x?.g || []).map(([d, v]) => ({ d, v })) };
  }
  const [meta, rows] = await Promise.all([file('meta.json'), file(`scores-${y}y.json`)]);
  if (p === 'scan') return { running: false, done: rows.length, total: rows.length, at: meta.at[y], partial: '', rows };
  const x = p.startsWith('metrics/') && rows.find(r => r.id === p.slice(8));
  if (!x) throw new Error('ไม่มีข้อมูลกองนี้ในหน้านี้');
  return x;
}

// กราฟหน้าเผยแพร่: ค่ารายสัปดาห์ของกองและดัชนี ตัดเฉพาะช่วงที่เลือกแล้วเริ่มนับที่ 100
async function snapChart(id, bench, years) {
  const [g, c] = await Promise.all([file('charts-base.json'), file(`charts-${chartShard(id)}.json`)]), v = c[id], b = bench && g.bench[bench]; if (!v) return null;
  const end = new Date(g.dates.at(-1)); end.setFullYear(end.getFullYear() - years); const from = end.toISOString().slice(0, 10);
  const l = g.dates.map((d, i) => ({ d, v: v[i], b: b?.[i] ?? null })).filter(x => x.d >= from && x.v != null); if (l.length < 2) return null;
  let top = 0; const b0 = l[0].b;
  return { growth: l.map(x => ({ d: x.d, a: x.v / l[0].v * 100, b: b0 && x.b ? x.b / b0 * 100 : null })), dd: l.map(x => { top = Math.max(top, x.v); return { d: x.d, a: (x.v / top - 1) * 100 }; }) };
}

async function api(path, opt) {
  if (SNAP) return snapApi(path, opt);
  const r = await fetch('/api/' + path, opt), j = await r.json();
  if (!r.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด');
  return j;
}
const post = (path, body, method = 'POST') => api(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

let cat, byId, S, run = 0;
const DEF = { years: 3, rf: 0.015, betaTarget: 1, mixBench: 'ACWI', bench: {}, criteria: null };
const criteria = () => CRITERIA.map(c => ({ ...c, ...(S.settings.criteria?.[c.k]) }));
const rate = m => score(m, criteria(), S.settings.betaTarget);
const save = () => post('portfolio', S, 'PUT').catch(e => alertBar('บันทึกไม่สำเร็จ: ' + e.message));
const alertBar = msg => { $('#ab')?.remove(); main.insertAdjacentHTML('afterbegin', `<p class="note" id="ab" role="alert">${esc(msg)}</p>`); };
const q = o => new URLSearchParams({ years: S.settings.years, rf: S.settings.rf, ...o });
const metricsOf = async (id, extra) => { const r = await api(`metrics/${id}?${q({ bench: S.settings.bench[id] || 'auto', ...extra })}`); if (r.reg) regs.set(id, r.reg); return r; };
const benchName = k => !k ? 'ไม่มีดัชนีเทียบ' : cat.benchmarks[k.split('~')[0]] + (k.endsWith('~L') ? ' สกุลเงินเดิม' : ' เป็นเงินบาท');
const catName = c => cat.categories[c]?.name || 'อื่น ๆ';
/* ---------- ดาว Morningstar ---------- */
let stars = {};
const starNote = s => `Morningstar Overall Rating ${s.n} ดาว${s.cat ? ` กลุ่ม ${s.cat}` : ''} ${s.at ? `ณ ${s.at}` : '(ต้นทางไม่ระบุวันที่)'} ประกาศโดย ${s.src}`;
const starTag = id => { const s = stars[id]; return s ? `<span class="ms" role="img" aria-label="${esc(starNote(s))}" title="${esc(starNote(s))}">${'★'.repeat(s.n)}<i>${'★'.repeat(5 - s.n)}</i></span>` : ''; };
/* ---------- กองที่ลงทุนซ้ำกัน ---------- */
let dups = {};
const dupKey = f => dups[f.id]?.g || 'b:' + (baseName(f) || f.id);
const dupIds = id => dups[id] ? cat.funds.filter(f => dups[f.id]?.g === dups[id].g).map(f => f.id) : [id];
const dupName = id => dups[id]?.m || baseName(byId.get(id)) || byId.get(id).code;
const dupNote = ids => {
  if (!Object.keys(dups).length || ids.length < 2) return '';
  const g = Map.groupBy(ids.filter(i => byId.has(i)), i => dupKey(byId.get(i))), l = [...g.values()].filter(x => x.length > 1);
  return l.length ? l.map(x => `<p class="note">⚠ ลงทุนซ้ำกัน: ${x.map(i => esc(byId.get(i).code)).join(', ')} ลงทุนใน ${esc(dupName(x[0]))} เหมือนกัน <button class="link" data-same="${x[0]}">เทียบทั้งกลุ่ม</button></p>`).join('') : '<p class="small muted">✓ ไม่พบกองที่ลงทุนในกองทุนหลักหรือดัชนีเดียวกัน แต่หุ้นข้างในอาจยังทับกันบางส่วน</p>';
};
async function dupDialog(id) {
  const ids = dupIds(id), mine = new Set(S.txs.map(t => t.fund));
  dlg.className = ''; dlg.innerHTML = `<div class="bar"><h2>กองที่ลงทุนเหมือนกัน ${ids.length} กอง</h2><button id="cl">ปิด</button></div><p>ลงทุนใน: <b>${esc(dupName(id))}</b></p><div id="dl"><p class="muted">กำลังโหลด…</p></div>`;
  if (!dlg.open) dlg.showModal(); $('#cl').onclick = () => dlg.close();
  const el = $('#dl');
  try {
    const m = new Map((await api('scan?' + q({ rows: 1 }))).rows.map(x => [x.id, x.m])); if (!el.isConnected) return;
    const l = ids.map(i => ({ f: byId.get(i), m: m.get(i), r: m.has(i) ? rate(m.get(i)) : { total: null } })).sort((a, b) => (a.r.total == null) - (b.r.total == null) || b.r.total - a.r.total);
    const fee = l.map(x => x.m?.ter).filter(x => x > 0), low = Math.min(...fee);
    el.innerHTML = `<p class="small muted">ถือหลายกองในกลุ่มนี้แทบไม่ช่วยกระจายความเสี่ยง ผลต่างมาจากค่าใช้จ่าย การป้องกันค่าเงิน (H = ป้องกัน, UH = ไม่ป้องกัน) การจ่ายปันผล และสิทธิภาษี</p>
      <div class="scroll" style="max-height:60vh;overflow:auto"><table><thead><tr><th>กองทุน</th><th class="l">ประเภท</th><th>คะแนน</th><th>CAGR 3Y</th><th>Max DD</th><th>ค่าใช้จ่าย</th></tr></thead><tbody>${l.map(({ f, m, r }) => `<tr class="${mine.has(f.id) ? 'mine' : ''}"><td><button class="link" data-f="${f.id}">${esc(f.code)}</button> ${starTag(f.id)}${mine.has(f.id) ? ' <span class="small muted">อยู่ในพอร์ต</span>' : ''}</td><td class="l">${TAX[taxOf(f)] || ''}</td><td>${scoreCell(r)}</td><td>${pc(m?.cagr3)}</td><td>${pc(m?.mdd)}</td><td>${pc(m?.ter)}${m?.ter > 0 && m.ter === low && fee.length > 1 ? '<div class="small up">ต่ำสุด</div>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { el.textContent = 'โหลดไม่สำเร็จ: ' + e.message; }
}
/* ---------- ธงประเทศ ---------- */
const regs = new Map(); // สัดส่วนภูมิภาคที่โหลดมาแล้ว
const place = f => placeOf(f, regs.get(f.id)?.list);
function flag(id, text = false) {
  const f = byId.get(id); if (!f) return '';
  const x = place(f), [icon, name] = PLACES[x.p], pct = x.pct ? ` ${nf(x.pct, 0)}%` : '';
  const why = { port: 'จากสัดส่วนหุ้นที่กองถือจริง' + (regs.get(id)?.d ? ` ณ ${th(regs.get(id).d)}` : ''), cat: 'จากหมวดกองทุน', name: 'จากชื่อกองทุน', guess: 'ประมาณจากหมวด ต้นทางระบุแค่เอเชียเกิดใหม่' }[x.src];
  return `<span class="flag" title="ลงทุนใน${name}เป็นหลัก${pct} (${why})"><span role="img" aria-label="${name}">${icon}</span>${text ? ` ${x.src === 'guess' ? '≈ ' : ''}${name}${pct}` : ''}</span>`;
}
const REGN = { 'United States': 'สหรัฐฯ', Japan: 'ญี่ปุ่น', 'United Kingdom': 'สหราชอาณาจักร', Canada: 'แคนาดา', Australasia: 'ออสเตรเลีย/นิวซีแลนด์', Eurozone: 'ยูโรโซน', 'Europe - ex Euro': 'ยุโรปนอกยูโรโซน', 'Europe - Emerging': 'ยุโรปเกิดใหม่', 'Asia - Emerging': 'เอเชียเกิดใหม่ (รวมไทย จีน อินเดีย)', 'Asia - Developed': 'เอเชียพัฒนาแล้ว', 'Latin America': 'ลาตินอเมริกา', 'Middle East': 'ตะวันออกกลาง', Africa: 'แอฟริกา' };
const regionText = id => { const l = (regs.get(id)?.list || []).filter(x => REGN[x.name] && x.percent >= 1).sort((a, b) => b.percent - a.percent); return l.length ? `ส่วนที่เป็นหุ้นอยู่ใน: ${l.slice(0, 6).map(x => `${REGN[x.name]} ${nf(x.percent, 0)}%`).join(', ')}` : ''; };

const scoreCell = r => r.total == null ? '<span class="muted">ข้อมูลไม่พอ</span>'
  : `<span class="sc" title="ใช้ข้อมูล ${nf(r.coverage * 100, 0)}% ของน้ำหนักทั้งหมด"><span class="track"><i style="width:${r.total}%"></i></span><b>${nf(r.total, 0)}${r.coverage < .999 ? '*' : ''}</b></span>`;

/* ---------- กราฟเส้น ---------- */
// กราฟเส้น ย่อขยายได้: ปุ่ม − + ทั้งหมด, จีบสองนิ้ว, เลื่อนล้อพร้อม Ctrl หรือจีบแทร็กแพด แล้วลากซ้ายขวาเพื่อเลื่อนช่วง
function lineChart(el, src, series, { h = 230, fmt = x => nf(x, 0) } = {}) {
  if (src.length < 2) { el.innerHTML = '<p class="muted">ข้อมูลยังไม่พอสำหรับวาดกราฟ</p>'; return; }
  const L = 58, R = 8, T = 8, B = 24, times = src.map(p => Date.parse(p.d)), t0 = times[0], span = times.at(-1) - t0;
  const can = src.length >= 16, least = Math.min(1, 10 / src.length), view = { a: 0, b: 1 }, my = d => new Date(d).toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
  el.innerHTML = (series.length > 1 ? `<div class="legend">${series.map(s => `<span><i class="key${s.dash ? ' dash' : ''}" style="--k:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div>` : '') +
    (can ? '<div class="gz"><span class="small muted"></span><button type="button" data-g="out" aria-label="ย่อกราฟ">−</button><button type="button" data-g="in" aria-label="ขยายกราฟ">+</button><button type="button" data-g="all">ทั้งหมด</button></div>' : '') +
    `<svg class="chart${can ? ' zoomable' : ''}" height="${h}" role="img" aria-label="${esc(series.map(s => s.n).join(' เทียบกับ '))}"></svg>`;
  const svg = $('svg.chart', el), say = $('.gz span', el), btn = k => $(`[data-g="${k}"]`, el);
  let show = () => {}, hide = () => {}, wait = 0;
  const draw = () => {
    const W = el.clientWidth; if (!W) return;
    let i0 = times.findIndex(x => (x - t0) / span >= view.a - 1e-9), i1 = times.findLastIndex(x => (x - t0) / span <= view.b + 1e-9);
    if (i1 - i0 < 1) { i0 = Math.max(0, Math.min(i0, src.length - 2)); i1 = i0 + 1; }
    const data = src.slice(i0, i1 + 1), t = times.slice(i0, i1 + 1), whole = view.b - view.a > .9999;
    const all = data.flatMap(p => series.map(s => p[s.k])).filter(v => v != null);
    if (!all.length) all.push(0);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi === lo) { hi += 1; lo -= 1; }
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(x => x * mag >= raw) * mag;
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const x = i => L + (t[i] - t[0]) / (t.at(-1) - t[0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (h - T - B);
    let g = '';
    for (let v = lo; v <= hi + step / 2; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(Math.abs(v) < step / 1e6 ? 0 : v)}</text>`;
    const n = W < 500 ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const tt = t[0] + (t.at(-1) - t[0]) * i / (n - 1);
      g += `<text x="${L + (W - L - R) * i / (n - 1)}" y="${h - 4}" text-anchor="${i ? i === n - 1 ? 'end' : 'middle' : 'start'}">${new Date(tt).toLocaleDateString('th-TH', { month: 'short', year: '2-digit', ...(t.at(-1) - t[0] < 1e10 ? { day: 'numeric' } : {}) })}</text>`;
    }
    const skip = Math.max(1, Math.floor(data.length / W));
    for (const s of series) {
      let d = '';
      data.forEach((p, i) => { if (p[s.k] != null && (i % skip === 0 || i === data.length - 1)) d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[s.k]).toFixed(1)}`; });
      g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`;
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${h}`); svg.innerHTML = g + `<line class="x" y1="${T}" y2="${h - B}" stroke="var(--t2)" visibility="hidden"/>`;
    if (can) { btn('out').disabled = btn('all').disabled = whole; btn('in').disabled = view.b - view.a <= least * 1.001; say.textContent = whole ? 'กด + หรือจีบสองนิ้วเพื่อขยาย' : `${my(t[0])} ถึง ${my(t.at(-1))} ลากเพื่อเลื่อน`; svg.classList.toggle('zoomed', !whole); }
    const cur = $('.x', svg);
    show = e => {
      const px = e.clientX - svg.getBoundingClientRect().left, at = t[0] + (px - L) / (W - L - R) * (t.at(-1) - t[0]);
      let a = 0, b = t.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (t[m] < at) a = m; else b = m; }
      const i = Math.abs(t[a] - at) < Math.abs(t[b] - at) ? a : b;
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible');
      tip.innerHTML = `<span class="muted">${th(data[i].d)}</span>` + series.map(s => `<br>${esc(s.n)} <b>${data[i][s.k] == null ? '–' : fmt(data[i][s.k], 1)}</b>`).join('');
      (dlg.open ? dlg : document.body).append(tip); tip.hidden = false;
      tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = e.clientY + 14 + 'px';
    };
    hide = () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); };
  };
  const set = (a, s) => { s = Math.min(1, Math.max(least, s)); view.a = Math.min(1 - s, Math.max(0, a)); view.b = view.a + s; hide(); if (!wait) wait = requestAnimationFrame(() => { wait = 0; draw(); }); };
  const zoom = (f, c) => { const s = view.b - view.a, n = Math.min(1, Math.max(least, s * f)); set(view.a + (s - n) * c, n); }; // c = จุดที่ให้อยู่กับที่ 0 ซ้าย 1 ขวา
  const at = x => { const r = svg.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left - L) / (r.width - L - R))); };
  if (can) {
    for (const [k, f] of [['in', .5], ['out', 2]]) btn(k).onclick = () => zoom(f, view.b > .9999 ? 1 : .5); // ดูถึงปัจจุบันอยู่ ให้ขยายที่ช่วงล่าสุด
    btn('all').onclick = () => set(0, 1);
    svg.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .01), at(e.clientX)); }, { passive: false });
    svg.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false }); // กันทั้งหน้าถูกซูมแทนกราฟ
  }
  const pts = new Map(); let from = null;
  const begin = () => { const p = [...pts.values()]; from = p.length ? { a: view.a, s: view.b - view.a, x: p[0].x, m: p[1] && at((p[0].x + p[1].x) / 2), d: p[1] && Math.max(20, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)), pan: false } : null; };
  svg.onpointerdown = e => { if (e.pointerType === 'mouse' && e.button) return; if (pts.size < 2) pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); if (pts.size > 1) hide(); else show(e); };
  svg.onpointermove = e => {
    if (!can || !pts.has(e.pointerId)) { if (!can || !pts.size) show(e); return; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const p = [...pts.values()];
    if (p.length > 1) { const s = Math.min(1, Math.max(least, from.s * from.d / Math.max(20, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)))); set(from.a + from.s * from.m - s * at((p[0].x + p[1].x) / 2), s); return; }
    const dx = e.clientX - from.x; if (from.s > .9999 || (!from.pan && Math.abs(dx) < 6)) { show(e); return; }
    if (!from.pan) { from.pan = true; try { svg.setPointerCapture(e.pointerId); } catch {} }
    set(from.a - dx / (svg.clientWidth - L - R) * from.s, from.s);
  };
  svg.onpointerup = svg.onpointercancel = e => { pts.delete(e.pointerId); begin(); if (e.pointerType !== 'mouse') hide(); };
  svg.onpointerleave = e => { if (!svg.hasPointerCapture?.(e.pointerId)) { pts.delete(e.pointerId); begin(); hide(); } };
  draw();
  let w = el.clientWidth;
  new ResizeObserver(() => { if (el.isConnected && el.clientWidth !== w) { w = el.clientWidth; draw(); } }).observe(el);
}

/* ---------- พอร์ต ---------- */
const seriesCache = new Map();
const seriesOf = id => {
  if (!seriesCache.has(id)) seriesCache.set(id, api('series/' + id).then(r => { if (r.reg) regs.set(id, r.reg); return r; }).catch(e => { seriesCache.delete(id); throw e; }));
  return seriesCache.get(id);
};
function history(hold) {
  const first = S.txs.map(t => t.d).sort()[0];
  const dates = [...new Set(hold.flatMap(h => h.navs.filter(p => p.d >= first).map(p => p.d)))].sort();
  const st = hold.map(h => ({ h, i: 0, u: 0, c: 0, tx: S.txs.filter(t => t.fund === h.id).sort((a, b) => a.d.localeCompare(b.d) || (a.type === 'buy' ? -1 : 1)) }));
  return dates.map(d => {
    let v = 0, c = 0;
    for (const s of st) {
      while (s.i < s.tx.length && s.tx[s.i].d <= d) {
        const t = s.tx[s.i++];
        if (t.type === 'buy') { s.u += t.units; s.c += t.units * t.nav; } else { s.c -= s.c * t.units / s.u; s.u -= t.units; if (s.u < 1e-6) s.u = s.c = 0; }
      }
      const i = indexAt(s.h.navs, d); if (s.u) v += s.u * s.h.navs[Math.max(i, 0)].v; c += s.c;
    }
    return { d, v, c };
  });
}

// กระดานพอร์ตแบบหน้าจอซื้อขาย: กดแถวเพื่อกางรายละเอียด แท็บ Order = รายการซื้อขาย Deal Sum = ยอดรวมต่อกอง
const BK = { sort: 'val', dir: -1, tab: 'p', open: null };
const BKS = [['val', 'Market Val', h => h.p.value], ['pl', '%U.PL', h => h.p.unrealized / h.p.cost], ['vol', 'Act. Vol.', h => h.p.units], ['sym', 'Symbol', h => codeOf(h.id)]];
const codeOf = id => byId.get(id)?.code || id, sgn = (x, n = 2) => sg(x, v => nf(v, n));
function boardHtml(hold, open, value) {
  const sum = k => open.reduce((a, h) => a + h.p[k], 0), up = sum('unrealized'), cost = sum('cost'), line = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`;
  const row = h => { const p = h.p; return `<div class="bki" data-h="${h.id}"><button type="button" class="bkr" aria-expanded="false"><span class="sy">${esc(codeOf(h.id))}</span><span>${nf(p.units, 0)}</span><span>${nf(p.cost / p.units)}</span><span>${nf(h.navs.at(-1).v)}</span><span>${sgn(p.unrealized / p.cost * 100)}</span></button>
    <div class="bkd" hidden><div class="bkg">${line('Avail Vol', nf(p.units))}${line('Amount', nf(p.cost))}${line('Actual Vol', nf(p.units))}${line('Market Val', nf(p.value))}</div>
      <div class="bkl">${line('Unrealized P/L', `${sgn(p.unrealized)} (${sg(p.unrealized / p.cost, pc)})`)}${line('Realized P/L', `<span class="ye">${nf(p.realized)}</span>`)}${line('ปันผลที่ได้รับ', `<span class="ye">${nf(p.dividends)}</span>`)}${line('สัดส่วนในพอร์ต', pc(p.value / value, 1))}${line('XIRR ต่อปี', sg(xirr(p.flows), pc))}${line('NAV ล่าสุด', `${nf(h.navs.at(-1).v, 4)} <span class="muted">${th(h.navs.at(-1).d)}</span>`)}${line('คะแนน', `<span data-s="${h.id}" class="muted">…</span> ${starTag(h.id)}`)}</div>
      <p class="small muted">${flag(h.id, true)} ${esc(catName(byId.get(h.id)?.cat))}</p><p class="small" data-n="${h.id}"></p>
      <div class="bkb"><button type="button" class="ch" data-f="${h.id}">ดูกราฟ</button>${SNAP ? '' : `<button type="button" class="by" data-tx="buy" data-id="${h.id}">Buy</button><button type="button" class="se" data-tx="sell" data-id="${h.id}">Sell</button>`}</div></div></div>`; };
  const txs = [...S.txs].sort((a, b) => b.d.localeCompare(a.d)), total = (id, t) => S.txs.filter(x => x.fund === id && x.type === t).reduce((a, x) => a + x.units * x.nav, 0);
  return `<div class="bk" id="bk"><div class="bkt"><span><b>${SNAP ? 'พอร์ตจำลอง' : 'พอร์ตของฉัน'}</b> <span class="muted small">บาท</span><br><span class="muted small">เลขบัญชี ${ACCT}</span></span><span class="r"><b>${nf(value)}</b><br>${sgn(up)} (${cost ? sg(up / cost, pc) : '–'})</span></div>
    <div class="bkn" role="group" aria-label="มุมมองพอร์ต">${[['p', 'Portfolio'], ['o', 'Order'], ['d', 'Deal Sum']].map(([k, n]) => `<button type="button" data-b="${k}">${n}</button>`).join('')}</div>
    <div data-bp="p"><div class="bks"><label>Sort by <select id="bs" aria-label="เรียงตาม">${BKS.map(([k, n]) => `<option value="${k}" ${BK.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button type="button" id="bd"></button><button type="button" id="bx"></button></div>
      <div class="bkr bkh"><span class="sy">Symbol</span><span>Avail Vol</span><span>Avg</span><span>Market</span><span>%U.PL</span></div><div id="bl">${open.map(row).join('') || '<p class="muted">ขายหมดแล้ว ไม่มีกองที่ถืออยู่</p>'}</div></div>
    <div data-bp="o" hidden><div class="scroll"><table><thead><tr><th class="l">Symbol</th><th class="l">Side</th><th>Volume<br>Price</th><th>Amount</th></tr></thead><tbody>${txs.map(t => `<tr><td class="l">${esc(codeOf(t.fund))}<div class="small muted">${th(t.d)}</div></td><td class="l ${t.type === 'buy' ? 'up' : 'down'}">${t.type === 'buy' ? 'Buy' : 'Sell'}${SNAP ? '' : `<div><button data-del="${esc(t.id)}">ลบ</button></div>`}</td><td>${nf(t.units)}<div class="small muted">${nf(t.nav, 4)}</div></td><td>${nf(t.units * t.nav)}</td></tr>`).join('')}</tbody></table></div></div>
    <div data-bp="d" hidden><div class="scroll"><table><thead><tr><th class="l">Symbol</th><th>Buy</th><th>Sell</th><th>ปันผล</th></tr></thead><tbody>${hold.map(h => `<tr><td class="l">${esc(codeOf(h.id))}</td><td>${nf(total(h.id, 'buy'))}</td><td>${nf(total(h.id, 'sell'))}</td><td class="ye">${nf(h.p.dividends)}</td></tr>`).join('')}<tr><td class="l"><b>รวม</b></td>${['buy', 'sell'].map(t => `<td><b>${nf(hold.reduce((a, h) => a + total(h.id, t), 0))}</b></td>`).join('')}<td class="ye"><b>${nf(hold.reduce((a, h) => a + h.p.dividends, 0))}</b></td></tr></tbody></table></div></div></div>`;
}
function bindBoard(open) {
  const box = $('#bk'), list = $('#bl'), items = () => $$('.bki', list);
  const show = () => { items().forEach(e => { const on = BK.open === 'all' || e.dataset.h === BK.open; $('.bkd', e).hidden = !on; $('.bkr', e).setAttribute('aria-expanded', on); e.classList.toggle('on', on); }); $('#bx').textContent = BK.open === 'all' ? 'ย่อทั้งหมด' : 'กางทั้งหมด'; };
  const order = () => { const f = BKS.find(x => x[0] === BK.sort)[2], at = new Map(open.map(h => [h.id, f(h)])); items().sort((a, b) => { const p = at.get(a.dataset.h), q = at.get(b.dataset.h); return (typeof p === 'string' ? p.localeCompare(q) : p - q) * BK.dir; }).forEach(e => list.append(e)); $('#bd').textContent = BK.dir < 0 ? '▼' : '▲'; $('#bd').setAttribute('aria-label', BK.dir < 0 ? 'มากไปน้อย กดเพื่อกลับทิศ' : 'น้อยไปมาก กดเพื่อกลับทิศ'); };
  const tab = () => { $$('[data-b]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.b === BK.tab)); $$('[data-bp]', box).forEach(e => { e.hidden = e.dataset.bp !== BK.tab; }); };
  $$('[data-b]', box).forEach(b => b.onclick = () => { BK.tab = b.dataset.b; tab(); });
  $('#bs').onchange = e => { BK.sort = e.target.value; BK.dir = BK.sort === 'sym' ? 1 : -1; order(); }; $('#bd').onclick = () => { BK.dir *= -1; order(); };
  $('#bx').onclick = () => { BK.open = BK.open === 'all' ? '' : 'all'; show(); };
  $$('button.bkr', list).forEach(b => b.onclick = () => { const id = b.closest('.bki').dataset.h; BK.open = BK.open === id ? '' : id; show(); });
  $$('[data-tx]', box).forEach(b => b.onclick = () => txForm(b.dataset.id, b.dataset.tx));
  order(); tab(); if (BK.open == null) BK.open = items()[0]?.dataset.h ?? ''; show(); // ครั้งแรกกางแถวบนสุดไว้
}
async function viewPortfolio() {
  const me = ++run;
  if (!S.txs.length) {
    main.innerHTML = `<section id="top"><h2>เริ่มบันทึกพอร์ต</h2><p class="muted">ใส่กองทุน วันที่ซื้อ และจำนวนเงิน ระบบจะหา NAV ของวันนั้น แล้วคำนวณกำไรขาดทุน ความเสี่ยง และคะแนนให้</p>
      <div class="bar"><button class="pri" id="add">เพิ่มรายการซื้อ</button><button id="demo">ลองด้วยพอร์ตตัวอย่าง</button><button id="imp">นำเข้าไฟล์สำรอง</button></div></section>`;
    $('#add').onclick = () => txForm(); $('#demo').onclick = demo; $('#imp').onclick = importFile; planSection(me); simSection(me); return;
  }
  main.innerHTML = '<p class="muted">กำลังดึง NAV ล่าสุด…</p>';
  const ids = [...new Set(S.txs.map(t => t.fund))], failed = [];
  const hold = (await Promise.all(ids.map(async id => {
    try { const s = await seriesOf(id); return { id, ...s, p: position(S.txs.filter(t => t.fund === id), s.divs, s.navs) }; }
    catch { failed.push(byId.get(id)?.code || id); }
  }))).filter(Boolean);
  if (me !== run) return;
  if (!hold.length) { main.innerHTML = '<section><h2>ดึงข้อมูลไม่ได้</h2><p>ตรวจการเชื่อมต่ออินเทอร์เน็ต แล้วโหลดหน้านี้ใหม่ รายการในพอร์ตยังอยู่ครบ</p></section>'; return; }
  const sum = k => hold.reduce((s, h) => s + h.p[k], 0), value = sum('value'), cost = sum('cost'), profit = sum('profit');
  const irr = xirr(hold.flatMap(h => h.p.flows)), open = hold.filter(h => h.p.units > 0).sort((a, b) => b.p.value - a.p.value);
  const young = Date.now() - Date.parse(S.txs.map(t => t.d).sort()[0]) < 365 * 864e5;
  main.innerHTML = `${failed.length ? `<p class="note" role="alert">ดึงข้อมูลไม่ได้: ${esc(failed.join(', '))} ยอดรวมด้านล่างยังไม่รวมกองเหล่านี้</p>` : ''}
  <section id="top">${SNAP ? `<p class="note">พอร์ตจำลองเพื่อการศึกษา ไม่ใช่คำแนะนำการลงทุน ข้อมูล ณ ${new Date(cat.at[S.settings.years]).toLocaleDateString('th-TH', { dateStyle: 'long' })} ไม่ได้อัปเดตอัตโนมัติ</p>` : ''}<div id="tt" class="tabs" role="group" aria-label="เลือกพอร์ตที่แสดง"></div><div id="tv" hidden></div><div id="tr">${boardHtml(hold, open, value)}
  ${SNAP ? '' : '<div class="bar" style="justify-content:flex-end"><button id="exp">สำรองข้อมูล</button><button id="imp">นำเข้า</button><button class="pri" id="add">เพิ่มรายการ</button></div>'}${dupNote(open.map(h => h.id))}<div class="stats">
    <div class="hero"><span>มูลค่าปัจจุบัน (บาท)</span><b>${nf(value)}</b></div>
    <div><span>ต้นทุนที่ถืออยู่</span><b>${nf(cost)}</b></div>
    <div><span>กำไรรวมทั้งหมด</span><b>${sg(profit, nf)}</b></div>
    <div><span>ยังไม่ขาย</span><b>${sg(sum('unrealized'), nf)}</b></div>
    <div><span>ขายแล้ว</span><b>${sg(sum('realized'), nf)}</b></div>
    <div><span>ปันผลที่ได้รับ</span><b>${nf(sum('dividends'))}</b></div>
    <div><span title="ผลตอบแทนต่อปีที่คิดตามวันและจำนวนเงินที่ลงจริง">XIRR ต่อปี${young ? ' (ถือไม่ถึง 1 ปี)' : ''}</span><b>${sg(irr, pc)}</b></div>
  </div><div id="pz"></div></div></section>
  <section><h3>มูลค่าพอร์ตเทียบกับต้นทุน</h3><div id="hist"></div></section>
  ${open.length ? `<section><div class="bar"><h2>คุณภาพพอร์ตตามสัดส่วนปัจจุบัน</h2><label class="inline">เทียบกับ <select id="mb">${benchOptions(S.settings.mixBench, false)}</select></label></div>
    <p class="muted small">จำลองว่าถือสัดส่วนวันนี้ย้อนหลัง ${S.settings.years} ปีและปรับสมดุลทุกวัน จึงไม่ใช่ผลตอบแทนจริงของคุณ</p><div id="mix"><p class="muted">กำลังคำนวณ…</p></div></section>` : ''}`;
  bindBoard(open);
  // กองที่ชื่อและหมวดไม่บอกประเทศ ต้องรอสัดส่วนภูมิภาคก่อน จึงวาดซ้ำเมื่อโหลดเสร็จ
  const zones = () => {
    const el = $('#pz'); if (!el || me !== run || !open.length) return;
    const w = new Map(); for (const h of open) { const f = byId.get(h.id), p = f ? place(f).p : 'NA'; w.set(p, (w.get(p) || 0) + h.p.value); }
    el.innerHTML = zoneHtml(w, 'เงินของคุณอยู่ทวีปไหน (คิดจากมูลค่าปัจจุบัน)', x => nf(x, 0) + ' บาท') + '<p class="small muted">นับเงินทั้งกองไว้ที่ประเทศที่กองนั้นลงทุนเป็นหลัก</p>';
  };
  zones();
  planSection(me); simSection(me, { value, dividends: sum('dividends'), sold: S.txs.some(t => t.type === 'sell'), irr });
  lineChart($('#hist'), history(hold), [{ k: 'v', n: 'มูลค่า', c: 'var(--c1)' }, { k: 'c', n: 'ต้นทุน', c: 'var(--c2)' }]);
  if (!SNAP) { $('#add').onclick = () => txForm(); $('#exp').onclick = exportFile; $('#imp').onclick = importFile; }
  $$('[data-del]').forEach(b => b.onclick = () => delTx(b.dataset.del));
  open.forEach(async h => {
    const c = $(`[data-s="${h.id}"]`), n = $(`[data-n="${h.id}"]`);
    try {
      const { m } = await metricsOf(h.id), r = rate(m); zones(); c.className = ''; c.innerHTML = scoreCell(r);
      if (r.total == null) { n.innerHTML = `<span class="muted">${m.short ? `ประวัติไม่ถึง ${S.settings.years} ปี` : m.jump ? 'NAV ต้นทางกระโดดผิดปกติ' : 'ไม่มีดัชนีเทียบหรือข้อมูลขาด'}</span>`; return; }
      const o = r.parts.filter(p => p.s != null && p.w >= 5).sort((a, b) => b.s - a.s);
      const good = o.filter(p => p.s >= 60).slice(0, 2), bad = o.filter(p => p.s < 40).slice(-2).reverse(), names = a => a.map(p => p.n).join(', ');
      n.innerHTML = [good.length && `เด่น: ${esc(names(good))}`, bad.length && `อ่อน: ${esc(names(bad))}`].filter(Boolean).join('<br>') || 'อยู่ระดับกลางทุกด้าน';
    } catch (e) { c.textContent = '–'; n.textContent = e.message; }
  });
  const mix = async () => {
    const el = $('#mix'); if (!el) return;
    try {
      const r = await post('mix', { items: open.map(h => ({ id: h.id, w: h.p.value })), years: S.settings.years, rf: S.settings.rf, bench: S.settings.mixBench });
      if (el.isConnected) el.innerHTML = r.m.short ? `<p>มีกองที่ประวัติไม่ถึง ${S.settings.years} ปี ลองลดช่วงคำนวณที่มุมขวาบน</p>` : metricTables(r.m);
    } catch (e) { el.textContent = 'คำนวณไม่สำเร็จ: ' + e.message; }
  };
  if (open.length) { $('#mb').onchange = e => { S.settings.mixBench = e.target.value; save(); mix(); }; mix(); }
}

function delTx(id) {
  const t = S.txs.find(x => x.id === id), rest = S.txs.filter(x => x.id !== id);
  if (position(rest.filter(x => x.fund === t.fund)).oversold) return alertBar('ลบไม่ได้ เพราะจะทำให้ยอดขายมากกว่าหน่วยที่ถือ ให้ลบรายการขายก่อน'), scrollTo(0, 0);
  dlg.className = 'narrow';
  dlg.innerHTML = `<h2>ลบรายการนี้?</h2><p>${t.type === 'buy' ? 'ซื้อ' : 'ขาย'} ${esc(byId.get(t.fund)?.code)} ${nf(t.units * t.nav)} บาท วันที่ ${th(t.d)}</p><div class="bar"><button class="pri" id="y">ลบรายการ</button><button id="n">ยกเลิก</button></div>`;
  dlg.showModal(); $('#n').onclick = () => dlg.close();
  $('#y').onclick = async () => { S.txs = rest; await save(); dlg.close(); viewPortfolio(); };
}
function exportFile() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  a.download = `portfolio-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json';
  i.onchange = async () => {
    try {
      const j = JSON.parse(await i.files[0].text());
      const ok = Array.isArray(j.txs) && j.txs.every(t => byId.has(t.fund) && /^\d{4}-\d\d-\d\d$/.test(t.d) && ['buy', 'sell'].includes(t.type) && t.units > 0 && t.nav > 0);
      if (!ok) throw new Error('ไฟล์ไม่ใช่ข้อมูลสำรองของเว็บนี้');
      const seen = new Set(S.txs.map(t => t.id)), add = j.txs.filter(t => !seen.has(t.id));
      const next = [...S.txs, ...add];
      if ([...new Set(next.map(t => t.fund))].some(f => position(next.filter(t => t.fund === f)).oversold)) throw new Error('มีรายการขายเกินหน่วยที่ถือ');
      S.txs = next; await save(); await viewPortfolio(); alertBar(`นำเข้าเพิ่ม ${add.length} รายการ`);
    } catch (e) { alertBar('นำเข้าไม่สำเร็จ: ' + e.message); }
  };
  i.click();
}
async function demo() {
  const y = Number(today().slice(0, 4)), plan = [['SCBS&P500', `${y - 3}-02-01`, 50000], ['ES-SET50-A', `${y - 3}-06-03`, 30000], ['SCBGOLD', `${y - 2}-01-15`, 30000], ['K-FIXED-A', `${y - 2}-05-06`, 40000], ['SCBS&P500', `${y - 1}-04-08`, 20000]];
  main.innerHTML = '<p class="muted">กำลังสร้างพอร์ตตัวอย่าง…</p>';
  try {
    const out = [];
    for (const [code, d, amt] of plan) {
      const f = cat.funds.find(x => x.code === code); if (!f) continue;
      const p = (await seriesOf(f.id)).navs.find(x => x.d >= d); out.push({ id: crypto.randomUUID(), fund: f.id, type: 'buy', d: p.d, nav: p.v, units: amt / p.v });
    }
    S.txs = out; await save(); await viewPortfolio(); alertBar('นี่คือพอร์ตตัวอย่าง ลบรายการได้ที่ตารางด้านล่างสุด');
  } catch (e) { await viewPortfolio(); alertBar('สร้างพอร์ตตัวอย่างไม่สำเร็จ: ' + e.message); }
}

/* ---------- ฟอร์มเพิ่มรายการ ---------- */
function txForm(fundId, type = 'buy') {
  let f = byId.get(fundId), navs = null, seq = 0;
  dlg.className = 'narrow';
  dlg.innerHTML = `<form><div class="bar"><h2>เพิ่มรายการ</h2></div>
    <label class="f"><span>ประเภท</span><select name="type"><option value="buy">ซื้อ</option><option value="sell">ขาย</option></select></label>
    <div class="f"><span id="fl">กองทุน (ชื่อย่อหรือชื่อเต็ม)</span><input name="fund" autocomplete="off" aria-labelledby="fl" value="${esc(f?.code)}"><div class="sug" hidden></div></div>
    <label class="f"><span>วันที่</span><input name="d" type="date" max="${today()}" value="${today()}" required></label>
    <label class="f"><span id="al">จำนวนเงิน (บาท)</span><input name="amt" type="number" step="any" min="0" inputmode="decimal" required></label>
    <label class="f"><span>NAV ต่อหน่วย (แก้ให้ตรงใบยืนยันได้)</span><input name="nav" type="number" step="any" min="0" inputmode="decimal" required></label>
    <p class="small muted" id="info"></p><p class="err" role="alert"></p><div class="bar"><button class="pri">บันทึก</button><button type="button" id="cx">ยกเลิก</button></div></form>`;
  if (!dlg.open) dlg.showModal();
  const form = $('form', dlg), E = form.elements, sug = $('.sug', dlg), info = $('#info', dlg); let act = -1;
  const held = d => f ? position(S.txs.filter(t => t.fund === f.id && t.d <= d)).units : 0;
  const lookup = async () => {
    const my = ++seq; if (!f || !E.d.value) return;
    info.textContent = 'กำลังหา NAV…';
    try {
      navs = (await seriesOf(f.id)).navs; if (my !== seq) return;
      const p = navs.find(x => x.d >= E.d.value), last = navs.at(-1);
      E.nav.value = (p || last).v;
      info.textContent = (p ? (p.d === E.d.value ? `NAV วันที่ ${th(p.d)}` : `ไม่มี NAV วันนี้ ใช้วันทำการถัดไป ${th(p.d)}`) : `NAV ของวันที่เลือกยังไม่ประกาศ ใช้ค่าล่าสุด ${th(last.d)} ไปก่อน`) + (E.type.value === 'sell' ? ` ถืออยู่ ${nf(held(E.d.value), 4)} หน่วย` : '');
    } catch (e) { if (my === seq) info.textContent = 'หา NAV ไม่ได้ กรอกเองได้: ' + e.message; }
  };
  const pick = x => { f = x; E.fund.value = x.code; sug.hidden = true; E.nav.value = ''; lookup(); };
  E.fund.oninput = () => {
    f = null; seq++; E.nav.value = ''; info.textContent = ''; act = -1; const k = E.fund.value.trim().toLowerCase(); if (!k) { sug.hidden = true; return; }
    const r = cat.funds.filter(x => x.code.toLowerCase().includes(k) || x.name.toLowerCase().includes(k)).sort((a, b) => b.code.toLowerCase().startsWith(k) - a.code.toLowerCase().startsWith(k) || a.code.length - b.code.length).slice(0, 12);
    sug.innerHTML = r.map(x => `<button type="button" tabindex="-1" data-i="${x.id}">${flag(x.id)} <b>${esc(x.code)}</b> <span class="small muted">${esc(x.name)}</span></button>`).join('') || '<p class="muted small" style="padding:0 12px">ไม่พบกองทุน</p>'; sug.hidden = false;
    $$('button', sug).forEach(b => b.onclick = () => pick(byId.get(b.dataset.i)));
  };
  E.fund.onkeydown = e => {
    const b = $$('button', sug); if (sug.hidden || !b.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : b.length - (act < 0 ? 0 : 1))) % b.length; b.forEach((x, i) => x.classList.toggle('act', i === act)); b[act].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); b[Math.max(act, 0)].click(); }
  };
  E.d.onchange = lookup;
  E.type.onchange = () => { $('#al', dlg).textContent = E.type.value === 'buy' ? 'จำนวนเงิน (บาท)' : 'จำนวนหน่วยที่ขาย'; lookup(); };
  $('#cx', dlg).onclick = () => dlg.close(); E.type.value = type; if (type === 'sell') E.type.onchange(); if (f) lookup(); else E.fund.focus();
  form.onsubmit = async e => {
    e.preventDefault(); const err = $('.err', dlg), nav = Number(E.nav.value), a = Number(E.amt.value);
    if (!f) return err.textContent = 'เลือกกองทุนจากรายการที่ขึ้นมา';
    if (!(nav > 0) || !(a > 0)) return err.textContent = 'จำนวนและ NAV ต้องมากกว่า 0';
    const t = { id: crypto.randomUUID(), fund: f.id, type: E.type.value, d: E.d.value, nav, units: E.type.value === 'buy' ? a / nav : a };
    const next = [...S.txs, t];
    if (position(next.filter(x => x.fund === f.id)).oversold) return err.textContent = `ขายเกินหน่วยที่ถือ ณ วันนั้น (${nf(held(t.d), 4)} หน่วย)`;
    S.txs = next; await save(); dlg.close(); if (location.hash === '#portfolio' || !location.hash) viewPortfolio(); else location.hash = '#portfolio';
  };
}

/* ---------- ตารางตัวชี้วัด ---------- */
const benchOptions = (sel, auto = true) => (auto ? `<option value="auto">อัตโนมัติตามหมวด</option>` : '') + `<option value="none" ${sel === 'none' ? 'selected' : ''}>ไม่เทียบ</option>` +
  Object.keys(cat.benchmarks).flatMap(k => k.endsWith('.BK') ? [k] : [k, k + '~L']).map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${esc(benchName(k))}</option>`).join('');
function metricTables(m) {
  const r = rate(m), row = (n, v, d) => `<tr><td>${n}<div class="small muted">${d}</div></td><td>${v}</td></tr>`;
  const tb = (h, rows) => `<div><h3>${h}</h3><table><tbody>${rows.join('')}</tbody></table></div>`;
  return `<div class="stats" style="margin-bottom:20px"><div class="hero"><span>คะแนนรวมจาก 100</span><b>${r.total == null ? '–' : nf(r.total, 1)}</b></div>
    <div><span>CAGR 1 ปี</span><b>${sg(m.cagr1, pc)}</b></div><div><span>CAGR 3 ปี</span><b>${sg(m.cagr3, pc)}</b></div><div><span>CAGR 5 ปี</span><b>${sg(m.cagr5, pc)}</b></div><div><span>Expense Ratio</span><b>${pc(m.ter)}</b></div></div>
  ${r.coverage < .999 ? `<p class="note">มีข้อมูล ${nf(r.coverage * 100, 0)}% ของน้ำหนักคะแนน ${r.total == null ? 'จึงยังไม่ให้คะแนน' : 'คะแนนเฉลี่ยจากส่วนที่มี'} ขาด: ${esc(r.parts.filter(p => p.s == null).map(p => p.n).join(', '))}</p>` : ''}
  ${m.jump ? '<p class="note">NAV จากต้นทางเปลี่ยนเกิน 20% ในวันเดียว อาจเป็นข้อมูลผิดหรือการแตกหน่วย จึงไม่ให้คะแนน และตัวเลขด้านล่างอาจเชื่อถือไม่ได้</p>' : ''}
  <div class="two">${tb('ผลตอบแทนเทียบความเสี่ยง', [
    row('Sharpe Ratio', nf(m.sharpe), 'ผลตอบแทนส่วนเกินต่อความผันผวน'), row('Sortino Ratio', nf(m.sortino), 'คิดเฉพาะความผันผวนด้านลบ'), row('Calmar Ratio', nf(m.calmar), 'CAGR ต่อการขาดทุนสูงสุด'),
    row('Information Ratio', nf(m.ir), 'ส่วนที่ชนะดัชนีต่อ Tracking Error'), row('Treynor Ratio', nf(m.treynor, 3), 'ผลตอบแทนส่วนเกินต่อ Beta')])}
  ${tb('ความเสี่ยง', [row('Maximum Drawdown', pc(m.mdd), 'ขาดทุนสูงสุดจากจุดสูงสุด'), row('Standard Deviation', pc(m.sd), 'จากผลตอบแทนรายเดือน ต่อปี'), row('Volatility', pc(m.vol), 'จากผลตอบแทนรายวัน ต่อปี'),
    row('Downside Deviation', pc(m.dsd), 'ความผันผวนด้านลบ ต่อปี'), row('VaR 95% (1 วัน)', pc(m.var95), 'วันแย่สุด 5% ขาดทุนอย่างน้อยเท่านี้'), row('CVaR 95% (1 วัน)', pc(m.cvar95), 'ขาดทุนเฉลี่ยในวันแย่สุด 5%')])}
  ${tb('เทียบกับดัชนี', [row('Alpha (Jensen)', sg(m.alpha, pc), 'ผลตอบแทนที่ตลาดอธิบายไม่ได้ ต่อปี'), row('Beta', nf(m.beta), `เป้าหมาย ${nf(S.settings.betaTarget)}`), row('R-Squared', pc(m.r2, 1), 'ยิ่งต่ำ Alpha และ Beta ยิ่งเชื่อถือได้น้อย'), row('Tracking Error', pc(m.te), 'ความต่างจากดัชนี ต่อปี'),
    row('Upside Capture', pc(m.upCapture, 1), 'เดือนที่ตลาดขึ้น กองขึ้นตามเท่าไร'), row('Downside Capture', pc(m.downCapture, 1), 'เดือนที่ตลาดลง กองลงตามเท่าไร'), row('Capture Ratio', nf(m.captureRatio), 'เกิน 1 คือขึ้นมากกว่าลง'), row('Active Share', '–', 'ต้องใช้รายการถือครองครบทุกตัว ซึ่งแหล่งข้อมูลไม่มี')])}
  <div><h3>ที่มาของคะแนน</h3><table><thead><tr><th>ตัวชี้วัด</th><th>น้ำหนัก</th><th>คะแนน</th></tr></thead><tbody>${r.parts.map(p => `<tr><td>${esc(p.n)}</td><td>${nf(p.w, 0)}%</td><td>${p.s == null ? '–' : `<span class="sc"><span class="track"><i style="width:${p.s}%"></i></span><b>${nf(p.s, 0)}</b></span>`}</td></tr>`).join('')}</tbody></table></div></div>`;
}
async function fundDialog(id) {
  const f = byId.get(id); if (!f) return;
  dlg.className = '';
  dlg.innerHTML = `<div class="bar"><h2><span id="ff">${flag(id)}</span> ${esc(f.code)}</h2>${SNAP ? '' : '<button class="pri" id="buy">เพิ่มเข้าพอร์ต</button>'}<button id="cl">ปิด</button></div><p class="muted">${esc(f.name)}<br>${esc(catName(f.cat))}${stars[id] ? `<br>${starTag(id)} <span class="small">${esc(starNote(stars[id]))}</span>` : ''}${dups[id] ? `<br><button class="link" data-same="${id}">ดูอีก ${dupIds(id).length - 1} กองที่ลงทุนเหมือนกัน</button>` : ''}</p>
    ${SNAP ? '' : `<p><label class="inline">ดัชนีเทียบ <select id="bs">${benchOptions(S.settings.bench[id])}</select></label></p>`}<div id="fd"><p class="muted">กำลังคำนวณ…</p></div>`;
  if (!dlg.open) dlg.showModal();
  $('#cl').onclick = () => dlg.close(); if (!SNAP) $('#buy').onclick = () => txForm(id);
  const el = $('#fd');
  const load = async () => {
    try {
      let r = await metricsOf(id, { chart: 1 }); if (SNAP) r = { ...r, growth: null, ...await snapChart(id, r.bench, S.settings.years).catch(() => null) }; if (!el.isConnected) return; $('#ff').innerHTML = flag(id);
      el.innerHTML = `<p class="small muted">ใช้ดัชนี: ${esc(benchName(r.bench))}<br>ลงทุนหลักใน ${flag(id, true)}${regionText(id) ? `<br>${esc(regionText(id))}` : ''}<br>NAV ถึง ${th(r.m.to)}</p>${r.m.short ? `<p class="note">กองนี้มีประวัติไม่ถึง ${S.settings.years} ปี (เริ่ม ${th(r.m.from)}) ลองเลือกช่วงคำนวณสั้นลง</p>` : metricTables(r.m)}
        ${SNAP && !r.growth ? '<p class="muted">ไม่มีข้อมูลพอสำหรับวาดกราฟ</p>' : `<h3 style="margin-top:22px">เงิน 100 บาทเติบโตอย่างไร (รวมปันผล)</h3><div id="g1"></div><h3 style="margin-top:22px">ลดลงจากจุดสูงสุด</h3><div id="g2"></div>${SNAP ? '<p class="small muted">กราฟใช้ค่ารายสัปดาห์ จุดต่ำสุดจึงอาจต่างจาก Max Drawdown ในตารางที่คิดรายวันเล็กน้อย</p>' : ''}`}`;
      if (!r.growth) return;
      lineChart($('#g1'), r.growth, [{ k: 'a', n: f.code, c: 'var(--c1)' }, ...(r.bench ? [{ k: 'b', n: benchName(r.bench), c: 'var(--c2)' }] : [])]);
      lineChart($('#g2'), r.dd, [{ k: 'a', n: 'ลดลงจากจุดสูงสุด', c: 'var(--c1)' }], { h: 150, fmt: (x, n = 0) => nf(x, n) + '%' });
    } catch (e) { el.textContent = 'คำนวณไม่สำเร็จ: ' + e.message; }
  };
  if (!SNAP) $('#bs').onchange = async e => { if (e.target.value === 'auto') delete S.settings.bench[id]; else S.settings.bench[id] = e.target.value; await save(); await load(); };
  dlg.addEventListener('close', () => { if ($('#fd') === el) { dlg.innerHTML = ''; route(); } }, { once: true });
  load();
}

/* ---------- ตารางกว้าง: เลื่อนซ้ายขวาได้ทันทีด้วยปุ่ม ลากเมาส์ หรือแถบเลื่อนที่อยู่ในจอเสมอ ---------- */
const wideNav = '<span class="wnav"><button data-dir="-1" aria-label="เลื่อนตารางไปซ้าย" title="เลื่อนไปซ้าย">◀</button><button data-dir="1" aria-label="เลื่อนตารางไปขวา" title="เลื่อนไปขวา">▶</button></span>';
function bindWide(root, st) { // st.left จำตำแหน่งไว้เมื่อเรียงหรือกรองใหม่
  const box = $('.scroll.wide', root), nav = $('.wnav', root); if (!box || !nav) return;
  const upd = () => { const max = box.scrollWidth - box.clientWidth; nav.hidden = max < 2; $('[data-dir="-1"]', nav).disabled = box.scrollLeft < 2; $('[data-dir="1"]', nav).disabled = box.scrollLeft > max - 2; };
  box.scrollLeft = st.left || 0; upd();
  box.onscroll = () => { st.left = box.scrollLeft; upd(); };
  new ResizeObserver(upd).observe(box);
  $$('button', nav).forEach(b => b.onclick = () => box.scrollBy({ left: b.dataset.dir * Math.max(200, (box.clientWidth - $('th', box).offsetWidth) * .8), behavior: 'smooth' }));
  let from = null, moved = false;
  box.onpointerdown = e => { moved = false; const r = box.getBoundingClientRect(); if (e.pointerType === 'mouse' && e.button === 0 && e.clientY < r.top + box.clientHeight && e.clientX < r.left + box.clientWidth) from = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop }; };
  box.onpointermove = e => {
    if (!from) return; if (!(e.buttons & 1)) { from = null; box.classList.remove('drag'); return; }
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!moved && Math.hypot(dx, dy) > 5) { moved = true; box.setPointerCapture(e.pointerId); box.classList.add('drag'); }
    if (moved) { box.scrollLeft = from.l - dx; box.scrollTop = from.t - dy; }
  };
  box.onpointerup = box.onpointercancel = () => { from = null; box.classList.remove('drag'); };
  box.addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true); // ลากแล้วปล่อยบนชื่อหุ้นไม่ให้เปิดหน้าต่าง
}

/* ---------- จัดอันดับ ---------- */
/* ---------- งานคำนวณทุกกองเบื้องหลัง ---------- */
const scanPost = b => post('scan?' + q(), b);
const fresh = st => st.at && Date.now() - st.at < 24 * 36e5 && !st.partial;
async function scanRows() { const st = await api('scan?' + q({ rows: 1 })); for (const x of st.rows) if (x.reg) regs.set(x.id, x.reg); return st; }
async function runScan(onProgress, alive, stopBtn) {
  let st = await api('scan?' + q());
  if (stopBtn) stopBtn.onclick = () => scanPost({ stop: true });
  if (!st.running && !fresh(st)) st = await scanPost({});
  while (st.running && alive()) { onProgress(st); await new Promise(r => setTimeout(r, 1500)); st = await api('scan?' + q()); }
  return alive() ? scanRows() : st;
}

/* ---------- แผนที่โลก ใช้ทั้งหน้าพอร์ตและหน้าจัดอันดับ ---------- */
const avg = a => a.reduce((s, x) => s + x.total, 0) / a.length;
// items: [{ p: รหัสประเทศ, code, total }] คืน Map รหัสประเทศ -> รายการกอง
const groupPlaces = items => { const g = new Map(); for (const x of items) g.has(x.p) ? g.get(x.p).push(x) : g.set(x.p, [x]); return g; };
// แถบสัดส่วนตามทวีป fmt แปลงน้ำหนักเป็นข้อความ (จำนวนกองหรือบาท)
// ปุ่มแสดงเพิ่มใต้ตาราง ใช้ร่วมกันทุกหน้า ซ่อนขั้นที่เกินจำนวนที่เหลือ เพราะ "ทั้งหมด" ให้ผลเท่ากัน
function moreHtml(n, max, unit) {
  if (n <= max) return n > 10 ? `<p class="small muted">แสดงครบ ${nf(n, 0)} ${unit}</p>` : '';
  return `<div class="more">${[100, 500].filter(x => x < n - max).map(x => `<button data-m="${x}">เพิ่ม ${x}</button>`).join('')}<button data-m="all">แสดงทั้งหมด (${nf(n, 0)})</button><span class="small muted">แสดงอยู่ ${nf(max, 0)} จาก ${nf(n, 0)} ${unit}</span></div>`;
}
// วาด 100 แถวแรกทันที ที่เหลือเติมทีละชุดเบื้องหลัง หน้าเว็บจึงไม่ค้างแม้มีหลายพันแถว
const FIRST = 100, CHUNK = 100;
function bindMore(box, st, shown, row, unit) {
  const body = $('.grow', box); if (!body) return;
  let busy = false;
  const step = () => {
    const i = body.rows.length, n = Math.min(shown.length, st.max); busy = body.isConnected && i < n; if (!busy) return;
    body.insertAdjacentHTML('beforeend', shown.slice(i, Math.min(n, i + CHUNK)).map((x, k) => row(x, i + k)).join('')); setTimeout(step, 30);
  };
  const bind = () => $$('[data-m]', box).forEach(b => b.onclick = () => {
    st.max = b.dataset.m === 'all' ? Infinity : st.max + Number(b.dataset.m);
    const m = $('.more', box); m.insertAdjacentHTML('afterend', moreHtml(shown.length, st.max, unit)); m.remove(); bind();
    if (!busy) step();
  });
  bind(); if (body.rows.length < Math.min(shown.length, st.max)) { busy = true; setTimeout(step, 30); }
}
function zoneHtml(weights, title, fmt) {
  const z = zoneShare(weights); let n = 0;
  return `<div class="zones"><h3>${title}</h3><ol>${z.map(x => `<li class="${x.other ? 'oth' : ''}" ${x.other ? '' : `data-z="${x.name}"`}><span class="zn">${x.other ? '' : ++n + '. '}${x.name}</span><span class="zb"><i style="width:${x.pct * 100}%"></i></span><b>${pc(x.pct, 1)}</b><span class="small muted zd">${fmt(x.w)}${x.parts.length > 1 || !x.other ? (fmt(x.w) ? ' · ' : '') + x.parts.slice(0, 5).map(p => `${PLACES[p.p][0]} ${PLACES[p.p][1]} ${pc(p.pct, 1)}`).join(', ') + (x.parts.length > 5 ? ` และอีก ${x.parts.length - 5} แห่ง` : '') : ''}</span></li>`).join('')}</ol></div>`;
}
// o: unit หน่วยนับ, zone น้ำหนักที่ใช้คิดสัดส่วนทวีป (ปกติคือจำนวน), small ป้ายเล็กเมื่อมีหลายประเทศ
function mapHtml(groups, sel, label, o = {}) {
  const unit = o.unit || 'กอง', k = o.small ? .74 : 1;
  const pins = layout([...groups.keys()], 66 * k, 30 * k), n = k => groups.get(k).length, total = o.total ?? [...groups.values()].reduce((s, l) => s + l.length, 0);
  return `<div class="mapbox"><button class="zo" hidden>← ดูทั้งโลก</button><button class="g3 pri">เปิดแผนที่โลก 3D</button><div class="mapwrap"><svg id="map" data-s="${k}" viewBox="0 0 ${MW} ${MH}" role="group" aria-label="แผนที่โลก ${label}"><path d="${landPath}" class="land"/>
    ${pins.map(p => `<line data-k="${p.k}" x1="${p.x}" y1="${p.y}" x2="${p.px}" y2="${p.py}" class="lead"/><circle data-k="${p.k}" cx="${p.x}" cy="${p.y}" r="3" class="dot"/>`).join('')}
    ${pins.map(p => `<g class="pin" data-p="${p.k}" tabindex="0" role="button" aria-pressed="${sel === p.k}" aria-label="${PLACES[p.k][1]} ${n(p.k)} ${unit}" transform="translate(${p.px} ${p.py}) scale(${k})"><rect x="-31" y="-13" width="62" height="26" rx="13"/><text x="-13" y="6" text-anchor="middle" class="fl">${PLACES[p.k][0]}</text><text x="12" y="5" text-anchor="middle" class="ct">${n(p.k)}</text></g>`).join('')}</svg></div></div>
    ${o.zone || zoneHtml(new Map([...groups].map(([p, l]) => [p, l.length])), 'สัดส่วนตามทวีป (คิดจากจำนวนกอง)', w => nf(w, 0) + ' กอง')}
    ${o.small ? '' : `<div class="places"><button data-p="" aria-pressed="${!sel}">ทั้งหมด <b>${total}</b></button>${[...groups].sort((a, b) => b[1].length - a[1].length).map(([p, l]) => `<button data-p="${p}" aria-pressed="${sel === p}">${PLACES[p][0]} ${PLACES[p][1]} <b>${l.length}</b></button>`).join('')}</div>`}`;
}
// ซูมแผนที่เข้าทวีป name ('' = ทั้งโลก) ป้ายคงขนาดเดิมบนจอและจัดตำแหน่งใหม่ให้ห่างกันในกรอบที่ซูม
let zoomed = '';
const zoneOf = k => ZONES.find(z => !z.other && z.places.includes(k))?.name;
function zoomMap(box, name, ms = 450) {
  const svg = $('#map', box); if (!svg) return;
  zoomed = name; tip.hidden = true;
  const to = viewOf(name), z = MW / to[2], base = Number(svg.dataset.s), s1 = (name ? 1 : base) / z, pins = $$('.pin', svg), keys = pins.map(g => g.dataset.p);
  const near = keys.filter(k => !name || zoneOf(k) === name), goal = new Map([...layout(keys, 66 * base, 30 * base), ...(name ? layout(near, 66 / z, 30 / z, to) : [])].map(p => [p.k, p]));
  const from = svg.viewBox.baseVal, v0 = [from.x, from.y, from.width, from.height];
  const items = pins.map(g => { const k = g.dataset.p, m = g.transform.baseVal.consolidate().matrix; return { g, p: goal.get(k), x: m.e, y: m.f, s: m.a, line: $(`line[data-k="${k}"]`, svg), dot: $(`circle[data-k="${k}"]`, svg), off: !near.includes(k) }; });
  for (const i of items) { for (const e of [i.g, i.line, i.dot]) e.classList.toggle('off', i.off); i.g.setAttribute('tabindex', i.off ? -1 : 0); }
  $$('[data-z]', box).forEach(l => { l.classList.toggle('on', l.dataset.z === name); $('.zn', l).setAttribute('aria-pressed', l.dataset.z === name); });
  $('.zo', box).hidden = !name; svg.classList.toggle('in', !!name);
  const mix = (a, b, t) => a + (b - a) * t, id = svg._zoom = (svg._zoom || 0) + 1, wrap = $('.mapwrap', box), left = wrap.scrollLeft, mid = (wrap.scrollWidth - wrap.clientWidth) / 2;
  const frame = t => {
    svg.setAttribute('viewBox', v0.map((a, i) => mix(a, to[i], t)).join(' '));
    for (const i of items) {
      const x = mix(i.x, i.p.px, t), y = mix(i.y, i.p.py, t), s = mix(i.s, s1, t);
      i.g.setAttribute('transform', `translate(${x} ${y}) scale(${s})`); i.line.setAttribute('x2', x); i.line.setAttribute('y2', y); i.dot.setAttribute('r', 3 * s / (name ? 1 : base));
    }
    if (ms) wrap.scrollLeft = mix(left, mid, t);
  };
  if (!ms || matchMedia('(prefers-reduced-motion: reduce)').matches) return frame(1);
  const t0 = performance.now(), step = now => { if (svg._zoom !== id) return; const t = Math.min(1, Math.max(0, (now - t0) / ms)); frame(1 - (1 - t) ** 3); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// กดที่ว่างนอกแผนที่ หรือกด Esc = ซูมออก (ปุ่ม ตัวกรอง และตารางยังใช้ได้โดยไม่หลุดซูม)
const zoomOut = () => { if (zoomed && $('#map')) zoomMap(document, ''); };
document.addEventListener('click', e => { if (!e.target.closest('.mapbox,.zones li[data-z],button,a,input,select,label,summary,.scroll,dialog')) zoomOut(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('dialog[open]')) zoomOut(); });
function bindZoom(box) {
  const svg = $('#map', box);
  $$('[data-z]', box).forEach(l => {
    const b = $('.zn', l); l.classList.add('go'); l.title = 'กดเพื่อซูมแผนที่'; b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-pressed', 'false');
    l.onclick = () => { const on = zoomed !== l.dataset.z; zoomMap(box, on ? l.dataset.z : ''); if (on) $('.mapbox', box).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); l.onclick(); } };
  });
  $('.zo', box).onclick = () => zoomMap(box, '');
  svg.addEventListener('click', e => {
    if (e.target.closest('.pin')) return;
    if (zoomed) return zoomMap(box, '');
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), k = nearest(p.x, p.y); if (k) zoomMap(box, zoneOf(k));
  });
  if (zoomed) zoomMap(box, zoomed, 0); // วาดหน้าใหม่ (กดธงหรือเปลี่ยนตัวกรอง) แล้วคงซูมไว้
}
// หน้าต่างลูกโลก 3D: กดธงเพื่อเลือกประเทศ กดทวีปเพื่อหมุนไปหา
function globeDialog(groups, sel, pick, unit) {
  const items = [...groups].map(([k, l]) => ({ k, n: l.length, icon: PLACES[k][0], name: PLACES[k][1] })), zones = ZONES.filter(z => items.some(x => COORD[x.k] && z.places.includes(x.k)));
  dlg.className = 'globe'; dlg.innerHTML = `<div class="bar"><h2>แผนที่โลก 3D</h2><button id="cl">ปิด</button></div>
    <p class="muted small">ลากเพื่อหมุน เลื่อนล้อหรือจีบนิ้วเพื่อซูม กดธงเพื่อเลือกประเทศ แท่งยิ่งสูงยิ่งมี${unit}มาก</p>
    <div class="places gz"><button data-g="">ทั้งโลก</button>${zones.map((z, i) => `<button data-g="${i}">${z.name}</button>`).join('')}<button data-s=".8" aria-label="ซูมเข้า">+</button><button data-s="1.25" aria-label="ซูมออก">−</button></div><div id="g3"></div>`;
  tip.hidden = true; dlg.showModal(); $('#cl').onclick = () => dlg.close();
  try { const g = openGlobe($('#g3'), items, sel, k => { dlg.close(); pick(k); }, unit); $$('[data-g]', dlg).forEach(b => { b.onclick = () => b.dataset.g === '' ? g.all() : g.go(zones[b.dataset.g].places); }); $$('[data-s]', dlg).forEach(b => { b.onclick = () => g.zoom(+b.dataset.s); }); }
  catch { $('#g3').innerHTML = '<p class="note">เบราว์เซอร์นี้แสดงภาพ 3D ไม่ได้ ใช้แผนที่ปกติในหน้าหลักได้เลย</p>'; }
}
function bindMap(box, groups, pick, unit = 'กอง') {
  bindZoom(box); $('.g3', box).onclick = () => globeDialog(groups, $('.pin[aria-pressed=true]', box)?.dataset.p || '', pick, unit);
  $$('.pin, .places button', box).forEach(b => {
    const cls = b.matches('.pin') ? '.pin' : '.places button';
    b.onclick = () => {
      tip.hidden = true; const left = $('.mapwrap', box).scrollLeft;
      pick(b.dataset.p);
      if ($('.mapwrap', box)) $('.mapwrap', box).scrollLeft = left;
      $(`${cls}[data-p="${b.dataset.p}"]`, box)?.focus({ preventScroll: true }); tip.hidden = true;
    };
  });
  $$('.pin', box).forEach(g => {
    const l = [...groups.get(g.dataset.p)].sort((a, b) => b.total - a.total), [icon, name] = PLACES[g.dataset.p];
    const open = () => {
      tip.innerHTML = `<b>${icon} ${name}</b><div class="tg"><div><span>จำนวน${unit}</span>${l.length}</div><div><span>คะแนนเฉลี่ย</span>${nf(avg(l), 0)}</div></div><span class="muted">คะแนนสูงสุด</span>${l.slice(0, 3).map(x => `<br>${esc(x.code)} <b>${nf(x.total, 0)}</b>`).join('')}`;
      document.body.append(tip); tip.hidden = false;
      const r = g.getBoundingClientRect();
      tip.style.left = Math.max(8, Math.min(r.right + 8, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - tip.offsetHeight - 8)) + 'px';
    };
    g.onpointerenter = g.onfocus = open; g.onpointerleave = g.onblur = () => { tip.hidden = true; };
    g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.onclick(); } };
  });
}

/* ---------- จำลองพอร์ต 4 โหมด ---------- */
const V = { real: true, mode: 'fund', budget: 250e6, n: 10, div: true };
const MODES = { fund: ['กองทุน', 'fund'], fundWar: ['กองทุน(สงคราม)', 'fund'], stock: ['หุ้นทั่วโลก', 'stock'], stockWar: ['หุ้นทั่วโลก(สงคราม)', 'stock'] };
async function simSection(me, real) {
  const buys = S.txs.filter(t => t.type === 'buy').map(t => ({ d: t.d, w: t.units * t.nav }));
  ($('#top') || main).insertAdjacentHTML('afterend', `<section id="sim"><div class="bar"><h2>จำลองพอร์ต</h2>
    <label class="inline">เงินทุน (บาท) <input id="vb" inputmode="numeric" value="${nf(V.budget, 0)}" style="width:130px"></label>
    <label class="inline">จำนวนตัว <select id="vn">${[5, 10, 20].map(n => `<option ${n === V.n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="inline"><input type="checkbox" id="vd" ${V.div ? 'checked' : ''}> เฉพาะที่จ่ายปันผล</label></div><div id="vr"><p class="muted">กำลังคำนวณ…</p></div></section>`);
  const box = $('#vr'), alive = () => me === run && box.isConnected; let data, res, world = null, seq = 0;
  // แต่ละโหมดคืนรายการที่เรียงตามความน่าเลือกแล้ว
  const load = async () => {
    if (SNAP) { const { rows } = await api('scan?' + q({ rows: 1 })); for (const x of rows) if (x.reg) regs.set(x.id, x.reg); data = new Map(rows.map(x => [x.id, x.m])); return; }
    const [fs, ys, wf, ks] = await Promise.all([api('scan?' + q({ rows: 1 })), api('yields'), api('war-funds'), api('stocks?' + q({ rows: 1 }))]); if (ks.fx) FXR = ks.fx;
    for (const x of fs.rows) if (x.reg) regs.set(x.id, x.reg);
    data = simItems({ funds: fs.rows, stocks: ks.rows, scores: scoreStocks(ks.rows, weightsOf()), yields: ys, war: wf, fundOf: i => byId.get(i), catName, warFund, place: f => place(f).p, key: dupKey, rate });
  };
  const calc = async () => {
    const id = ++seq; box.style.opacity = .5; let out;
    if (SNAP) { // หน้าเผยแพร่: ผลที่คำนวณไว้แล้วตอนสร้างหน้า
      const j = await file(`sim-${S.settings.years}-${V.n}-${+V.div}.json`); world = j.world;
      out = Object.fromEntries(Object.entries(j.modes).map(([k, o]) => [k, { ...o, list: o.list.map(x => MODES[k][1] === 'fund' ? { ...x, f: byId.get(x.id), r: rate(data.get(x.id)) } : { ...x, r: x.x.r }) }]));
    } else {
      out = Object.fromEntries(await Promise.all(Object.keys(MODES).map(async k => {
        const list = simList(data, k, V.n, V.div); if (!list.length) return [k, { list }];
        return [k, { list, h: await post('sim', { kind: MODES[k][1], ids: list.map(x => x.id), buys }), ...simYield(list, MODES[k][1]) }];
      })));
      world ??= await post('sim', { kind: 'world' }).catch(() => null);
    }
    if (id !== seq || !alive()) return; res = out; box.style.opacity = ''; draw();
  };
  const bt = x => nf(x, 0) + ' บาท';
  // ส่วนบนของหน้า: สลับระหว่างพอร์ตจริงกับพอร์ตจำลองที่ลงเงินวันเดียวกัน
  const setMode = k => { V.real = !k; if (k) V.mode = k; top(); if (res && k) draw(); };
  const top = () => {
    if (!real || !$('#tt')) return;
    $('#tt').innerHTML = [['', REAL], ...Object.entries(MODES).map(([k, [n]]) => [k, 'จำลอง: ' + n])].map(([k, n]) => `<button data-t="${k}" aria-pressed="${V.real ? !k : k === V.mode}">${n}</button>`).join('');
    $$('[data-t]').forEach(b => b.onclick = () => { setMode(b.dataset.t); $(`[data-t="${b.dataset.t}"]`)?.focus({ preventScroll: true }); });
    const el = $('#tv'); $('#tr').hidden = !V.real; el.hidden = V.real; if (V.real) return;
    const o = res?.[V.mode], name = MODES[V.mode][0]; if (!res) { el.innerHTML = '<p class="muted">กำลังคำนวณพอร์ตจำลอง…</p>'; return; }
    if (!o.h?.now) { el.innerHTML = '<p>ไม่มีตัวที่ผ่านเงื่อนไข</p>'; return; }
    const n = o.h.now, value = V.budget * n.x, irr = xirr([...n.at.map(a => ({ d: a.d, v: -V.budget * a.w })), { d: o.h.to, v: value }]);
    const cost = buys.reduce((a, b) => a + b.w, 0), same = !real.sold && Math.abs(V.budget / cost - 1) < .001, w = new Map();
    for (const x of o.list) w.set(x.tags.p, (w.get(x.tags.p) || 0) + V.budget / o.list.length);
    el.innerHTML = `<div class="stats"><div class="hero"><span>มูลค่าปัจจุบัน ถ้าลงแบบ${name} (บาท)</span><b>${nf(value)}</b></div>
      <div><span>เงินลงทุนจำลอง</span><b>${nf(V.budget)}</b></div><div><span>กำไรรวมปันผล</span><b>${sg(value - V.budget, nf)}</b></div>
      ${same ? `<div><span title="เทียบกับมูลค่า${REAL}บวกปันผลที่ได้รับ">ต่างจาก${REAL}รวมปันผล</span><b>${sg(value - real.value - real.dividends, nf)}</b></div>` : ''}
      <div><span>ปันผลต่อเดือน (12 เดือนล่าสุด)</span><b>${nf(V.budget * o.y / 12, 0)}</b></div><div><span>เคยขาดทุนสูงสุด</span><b class="down">${pc(o.h.fall.v, 1)}</b></div><div><span>XIRR ต่อปี</span><b>${sg(irr, pc)}</b></div></div>
      <p class="note"><b>ไม่ใช่เงินจริงของคุณ</b> สมมติว่าลงเงินวันเดียวกับที่ซื้อจริงตามสัดส่วนเดิม แต่ซื้อชุด ${o.list.length} ตัวนี้แทน และนำปันผลไปลงทุนต่อ ผลดูดีกว่าความจริงมาก เพราะเลือกจากตัวที่คะแนนดีในวันนี้แล้วย้อนกลับไปซื้อ จึงใช้ตัดสินว่าโหมดไหนดีกว่า${REAL}ไม่ได้${n.late ? ' บางรายการซื้อก่อนมีข้อมูล จึงเริ่มนับจากวันแรกที่มีข้อมูล' : ''}</p>
      ${zoneHtml(w, 'พอร์ตจำลองอยู่ทวีปไหน (คิดจากเงินที่ลง)', x => bt(x))}`;
  };
  // คาดการณ์ 1 ปีจากการกระจายของผลในอดีต
  const forecast = () => {
    const L = [...Object.entries(MODES).map(([k, [n]]) => [n, res[k].h, k === V.mode]), ['ดัชนีหุ้นโลก (ไม่ได้คัดตัว)', world, false]].filter(x => x[1]?.year), y = res[V.mode].h?.year;
    if (!L.length) return '';
    const c = x => `<td>${nf(V.budget * (1 + x), 0)}<div class="small">${sg(x, v => pc(v, 1))}</div></td>`, w = world?.year, top = y && Math.max(...y.bins.map(b => b.p));
    return `<h3 style="margin-top:22px">เงิน ${bt(V.budget)} อีก 1 ปีอาจเป็นเท่าไหร่ ถ้าเหมือนอดีต</h3>
      <div class="scroll"><table><thead><tr><th>โหมด</th><th>ต่ำสุดที่เคยเกิด</th><th>ค่าเฉลี่ย</th><th>สูงสุดที่เคยเกิด</th><th>ช่วงที่พบ 80%</th><th>ช่วงที่ขาดทุน</th><th>ข้อมูลตั้งแต่</th></tr></thead><tbody>${L.map(([n, h, on]) => `<tr class="${on ? 'mine' : ''}"><td>${n}</td>${c(h.year.lo)}${c(h.year.avg)}${c(h.year.hi)}<td>${pc(h.year.p10, 0)} ถึง ${pc(h.year.p90, 0)}</td><td>${pc(h.year.neg, 0)}</td><td>${th(h.from)}</td></tr>`).join('')}</tbody></table></div>
      ${y ? `<h4 style="margin:18px 0 4px">${MODES[V.mode][0]}: ผลตอบแทน 1 ปีกระจายอย่างไร</h4><p class="small muted">แท่งสูง = เกิดบ่อย ค่าเฉลี่ย ${pc(y.avg, 1)}</p><div class="dist" role="img" aria-label="การกระจายของผลตอบแทน 1 ปี ต่ำสุด ${pc(y.lo, 1)} เฉลี่ย ${pc(y.avg, 1)} สูงสุด ${pc(y.hi, 1)}">${y.bins.map(b => { const m = y.avg >= b.a && y.avg < b.b; return `<div class="${b.a < -1e-9 ? 'neg' : ''}${m ? ' avg' : ''}" title="${pc(b.a, 0)} ถึง ${pc(b.b, 0)}: ${pc(b.p, 0)} ของช่วงเวลา"><em>${m ? 'เฉลี่ย' : ''}</em><b>${b.p >= .005 ? pc(b.p, 0) : ''}</b><i style="height:${(b.p / top * 110).toFixed(1)}px"></i><span>${pc(b.a, 0)}</span></div>`; }).join('')}</div>` : ''}
      <p class="note"><b>ไม่ใช่คำทำนาย</b> ผลของทั้ง 4 โหมดดูดีเกินจริง เพราะคัดตัวที่ดีในวันนี้แล้วย้อนดูอดีต ${w && y ? `<b>ค่ากลางแบบระวัง ${bt(V.budget * (1 + Math.min(w.avg, y.avg)))} (${sg(Math.min(w.avg, y.avg), x => pc(x, 1))}) กรณีแย่ ${bt(V.budget * (1 + Math.min(w.lo, y.lo)))} (${sg(Math.min(w.lo, y.lo), x => pc(x, 1))})</b> โดยใช้ค่าที่ต่ำกว่าระหว่างโหมดนี้กับดัชนีหุ้นโลก ` : ''}คิดจากการลองถือ 1 ปีโดยเริ่มทุกวันในอดีต ช่วงเวลาซ้อนกันและมีข้อมูลเพียงไม่กี่ปี อนาคตจึงอาจแย่กว่าต่ำสุดที่เห็นได้</p>`;
  };
  const draw = () => {
    top();
    const o = res[V.mode], [name, kind] = MODES[V.mode], h = o.h, each = V.budget / (o.list.length || 1);
    const row = (x, i) => {
      const s = kind === 'stock', d = each * x.y;
      return `<tr><td>${s ? `<span class="flag">${PLACES[x.x.c][0]}</span> <button class="link" data-k="${esc(x.id)}">${esc(x.x.code)}</button><div class="small muted nm">${esc(x.x.name)}</div>` : `${flag(x.id)} <button class="link" data-f="${x.id}">${esc(x.f.code)}</button> ${starTag(x.id)}`}
        <div class="small muted">${V.mode.endsWith('War') ? warTag((s ? WAR_STOCK : WAR_FUND)[x.g]) : s ? `${PLACES[x.x.c][1]} · ${esc(SECTORS[x.x.sec] || '')}` : `${PLACES[x.tags.p][1]} · ${esc(catName(x.f.cat))}`}</div></td>
        <td>${nf(each, 0)}<div class="small muted">${pc(1 / o.list.length, 0)}</div></td><td>${scoreCell(x.r)}</td><td>${x.y ? pc(x.y) : 'ไม่จ่าย'}${x.pays ? `<div class="small muted">${x.pays} งวด${x.y3 != null ? ` · เฉลี่ย 3 ปี ${pc(x.y3, 1)}` : ''}</div>` : ''}</td><td>${nf(d, 0)}</td><td>${nf(d / 12, 0)}</td><td class="down">${pc(h.each[i], 1)}</td></tr>`;
    };
    box.innerHTML = `<div class="scroll"><table class="cmp"><thead><tr><th>โหมด</th><th>จำนวน</th><th>ปันผลต่อปี</th><th>เฉลี่ยต่อเดือน</th><th>เคยขาดทุนสูงสุด</th><th>คิดเป็นเงิน</th><th>ทดสอบตั้งแต่</th></tr></thead><tbody>${Object.entries(MODES).map(([k, [n]]) => { const z = res[k]; return `<tr class="${k === V.mode ? 'mine' : ''}"><td><button data-v="${k}" aria-pressed="${k === V.mode}">${n}</button></td>${z.h ? `<td>${z.list.length}</td><td>${nf(V.budget * z.y, 0)}<div class="small muted">${pc(z.y)}</div></td><td><b>${nf(V.budget * z.y / 12, 0)}</b>${z.y3 != null ? `<div class="small muted">ถ้าใช้ค่าเฉลี่ย 3 ปี ${nf(V.budget * z.y3 / 12, 0)}</div>` : ''}</td><td class="down"><b>${pc(z.h.fall.v, 1)}</b></td><td class="down">${nf(V.budget * z.h.fall.v, 0)}</td><td>${th(z.h.from)}</td>` : '<td colspan="6">ไม่มีตัวที่ผ่านเงื่อนไข</td>'}</tr>`; }).join('')}</tbody></table></div>
      ${!h ? '' : `<h3 style="margin-top:22px">${name}: เงิน ${bt(V.budget)} ลงอะไรบ้าง</h3>
      ${o.list.length < V.n ? `<p class="note">มีตัวที่ผ่านเงื่อนไขเพียง ${o.list.length} ตัว จึงแบ่งเงินเท่ากันตามจำนวนนี้</p>` : ''}
      <div class="scroll"><table class="stk"><thead><tr><th>${kind === 'stock' ? 'หุ้น' : 'กองทุน'}</th><th>เงินลงทุน (บาท)</th><th>คะแนน</th><th>ปันผล 12 เดือน</th><th>ต่อปี (บาท)</th><th>ต่อเดือน (บาท)</th><th>เคยลงสูงสุด</th></tr></thead><tbody>${o.list.map(row).join('')}
      <tr><td><b>รวม</b></td><td><b>${nf(V.budget, 0)}</b></td><td></td><td><b>${pc(o.y)}</b></td><td><b>${nf(V.budget * o.y, 0)}</b></td><td><b>${nf(V.budget * o.y / 12, 0)}</b></td><td class="down"><b>${pc(h.fall.v, 1)}</b></td></tr></tbody></table></div>
      <h3 style="margin-top:22px">ทั้งพอร์ตเคยกำไรและเคยลดลงสูงสุดเท่าไหร่</h3><p>เคยกำไรสูงสุด <b class="up">+${pc(h.gain.v, 1)}</b> หรือราว ${bt(V.budget * h.gain.v)} เมื่อ ${th(h.gain.d)} ตอนนี้ ${sg(h.gain.now, x => pc(x, 1))} <span class="muted">นับจากวันเริ่มทดสอบ รวมปันผล</span></p><p>เคยลดลงจากยอดสูงสุด: ${h.fall.from ? `หนักสุด <b class="down">${pc(h.fall.v, 1)}</b> หรือราว ${bt(-V.budget * h.fall.v)} จาก ${th(h.fall.from)} ถึง ${th(h.fall.to)} ${h.fall.back ? `กลับมาเท่าเดิม ${th(h.fall.back)}` : 'และยังไม่กลับถึงยอดเดิม'}` : 'ไม่เคยลดลงในช่วงนี้'} <span class="muted">ทดสอบ ${th(h.from)} ถึง ${th(h.to)}</span></p><div id="vg"></div><h4 style="margin:18px 0 4px">ขยายเฉพาะช่วงที่ลดลง</h4><div id="vf"></div>${forecast()}`}
      <p class="note">เป็นการจำลองจากอันดับคะแนนของเว็บ <b>ไม่ใช่คำแนะนำการลงทุน</b> และผลย้อนหลังดูดีกว่าความจริง เพราะเลือกตัวที่คะแนนดีในวันนี้แล้วย้อนไปดูอดีต อนาคตอาจขาดทุนหนักกว่านี้</p>
      <details><summary>วิธีเลือกและคำนวณ</summary><ul class="small muted"><li>เรียงตามคะแนน แบ่งเงินเท่ากันทุกตัว กองที่ลงทุนเหมือนกันเลือกเพียงกองเดียว ไม่เกิน ${Math.max(1, Math.round(V.n / 5))} ตัวต่อประเทศและต่ออุตสาหกรรมหรือกลุ่มธุรกิจ กองทุนโหมดปกติไม่เกิน 1 กองต่อหมวด และตราสารหนี้กับตลาดเงินรวมกันไม่เกิน ${Math.max(1, Math.round(V.n / 5))} กอง</li><li>โหมดสงครามใช้เฉพาะตัวที่ราคาผ่านเกณฑ์สงคราม และให้กองกลุ่มสุขภาพ อาหาร และพลังงานก่อนกองหุ้นรายประเทศ</li><li>หุ้นต้องมีมูลค่าบริษัทตั้งแต่ 1 พันล้านดอลลาร์ ทุกตัวต้องมีราคาครบ ${S.settings.years} ปี</li><li>ปันผลคิดจากที่จ่ายใน 12 เดือนล่าสุด ก่อนหักภาษีและค่าธรรมเนียม ต่อเดือนคือค่าเฉลี่ย เงินจริงเข้าเป็นงวด ไม่ได้เข้าทุกเดือน และอาจลดหรืองดได้ ปันผลกองทุนจ่ายออกจาก NAV เมื่อจ่ายแล้ว NAV จะลดลงเท่ากัน จึงไม่ใช่กำไรเพิ่มจากผลตอบแทนรวม ตัดตัวที่ปันผลเกิน 25% ออกเพราะมักเป็นการจ่ายพิเศษ</li><li>ขาดทุนสูงสุดคิดเป็นบาทรวมปันผล ปรับน้ำหนักให้เท่ากันตลอด ในช่วงที่ทุกตัวมีข้อมูลร่วมกัน แต่ละโหมดจึงอาจทดสอบคนละช่วง โหมดที่ไม่ได้ผ่านช่วงโควิด (มี.ค. 63) จะดูขาดทุนน้อยกว่า ${kind === 'stock' && h?.weekly ? `มี ${h.weekly} หุ้นที่มีแต่ราคารายสัปดาห์ จึงอาจลงลึกกว่านี้` : ''}</li></ul></details>`;
    $$('[data-v]', box).forEach(b => b.onclick = () => { setMode(b.dataset.v); $(`[data-v="${V.mode}"]`, box).focus(); });
    $$('[data-k]', box).forEach(b => b.onclick = () => stockDialog(o.list.find(x => x.id === b.dataset.k).x));
    if (h) lineChart($('#vg'), h.dd, [{ k: 'g', n: 'กำไรสะสม', c: 'var(--up)' }, { k: 'a', n: 'ลดลงจากยอดสูงสุด', c: 'var(--c1)' }], { h: 240, fmt: (x, n = 0) => nf(x, n) + '%' });
    if (h) lineChart($('#vf'), h.dd, [{ k: 'a', n: 'ลดลงจากยอดสูงสุด', c: 'var(--c1)' }], { h: 160, fmt: (x, n = 0) => nf(x, n) + '%' });
  };
  top();
  const go = async () => { try { if (!data) await load(); if (alive()) await calc(); } catch (e) { if (alive()) { box.style.opacity = ''; box.textContent = 'จำลองไม่สำเร็จ: ' + e.message; if (!res && $('#tv')) $('#tv').textContent = box.textContent; } } };
  $('#vb').onchange = e => { const v = Number(e.target.value.replace(/[^\d.]/g, '')); if (v > 0) V.budget = v; e.target.value = nf(V.budget, 0); if (res) draw(); };
  $('#vn').onchange = e => { V.n = Number(e.target.value); if (data) go(); };
  $('#vd').onchange = e => { V.div = e.target.checked; if (data) go(); };
  go();
}

/* ---------- เรียงตาราง: ตัวเลือกกับปุ่มสลับทิศ ใช้ร่วมกับการกดหัวตาราง ---------- */
const LOWBEST = ['ter', 'downCapture', 'rank', 'pe', 'peg', 'ev', 'de']; // ค่าน้อยดีกว่า เลือกครั้งแรกจึงเรียงน้อยไปมาก
const sortBar = (cols, st, none = '') => `<span class="bar" style="margin:0"><label class="inline">เรียงตาม <select data-sort>${none ? `<option value="">${none}</option>` : ''}${cols.map(([k, n]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button data-flip ${st.sort ? '' : 'disabled'} title="กดเพื่อสลับทิศการเรียง">${st.dir === 1 ? '↑ น้อยไปมาก' : '↓ มากไปน้อย'}</button></span>`;
const sortTh = ([k, n, , , d], st) => { const on = st.sort === k; return `<th aria-sort="${on ? (st.dir === 1 ? 'ascending' : 'descending') : 'none'}"><button class="link" style="font-weight:${on ? 700 : 400}" data-o="${k}" title="${d ? esc(d) + ' · ' : ''}${on ? (st.dir === 1 ? 'กดเพื่อเรียงมากไปน้อย' : 'กดเพื่อเรียงน้อยไปมาก') : 'กดเพื่อเรียงตาม' + n}">${n} <span class="ar">${on ? (st.dir === 1 ? '↑' : '↓') : '↕'}</span></button></th>`; };
function bindSort(el, st, redraw) {
  const set = k => { st.sort = k; st.dir = LOWBEST.includes(k) ? 1 : -1; }, go = q => { redraw(); $(q, el)?.focus({ preventScroll: true }); };
  $$('[data-o]', el).forEach(b => b.onclick = () => { const k = b.dataset.o; if (st.sort === k) st.dir = -st.dir; else set(k); go(`[data-o="${k}"]`); });
  const s = $('[data-sort]', el), f = $('[data-flip]', el);
  if (s) s.onchange = () => { set(s.value); go('[data-sort]'); };
  if (f) f.onclick = () => { st.dir = -st.dir; go('[data-flip]'); };
}

/* ---------- แผนที่กองคัดแล้ว ---------- */
const P = { n: 400, min: 0, tax: 'gen', place: '', cat: '', max: 10, sort: '', dir: -1 };
const PCOLS = [['rank', 'อันดับในหมวด'], ['score', 'คะแนน'], ['cagr3', 'CAGR 3Y'], ['mdd', 'Max DD'], ['ter', 'ค่าใช้จ่าย']];
async function planSection(me) {
  ($('#top') || main).insertAdjacentHTML($('#top') ? 'afterend' : 'beforeend', `<section id="plan"><div class="bar"><h2>แผนที่กองทุนคัดแล้ว</h2>
    <label class="inline">จำนวน <select id="pn">${[50, 100, 200, 400].map(n => `<option ${n === P.n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="inline">คะแนนขั้นต่ำ <select id="pmin">${[0, 40, 50, 60].map(n => `<option value="${n}" ${n === P.min ? 'selected' : ''}>${n || 'ไม่กำหนด'}</option>`).join('')}</select></label>
    <label class="inline">ประเภท <select id="pt">${Object.entries(TAX).map(([k, v]) => `<option value="${k}" ${k === P.tax ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div><div id="pb"><p class="muted">กำลังโหลด…</p></div></section>`);
  const box = $('#pb'), alive = () => me === run && box.isConnected; let st, items;
  const build = () => { items = st.rows.filter(x => byId.has(x.id)).map(x => { const r = rate(x.m); return { f: byId.get(x.id), m: x.m, r, total: r.total, key: dupKey(byId.get(x.id)) }; }); };
  const work = async () => {
    try {
      st = await runScan(x => { if (alive()) box.innerHTML = `<p>กำลังคำนวณคะแนนทุกกอง <progress max="${x.total || 1}" value="${x.done}"></progress> ${x.done}/${x.total}</p><p class="muted small">ครั้งแรกราว 10 นาที เปลี่ยนไปหน้าอื่นได้ ระบบทำต่อเบื้องหลัง</p>`; }, alive);
      if (alive()) { build(); draw(); }
    } catch (e) { if (alive()) box.textContent = 'คำนวณไม่สำเร็จ: ' + e.message; }
  };
  const draw = () => {
    const { list, eligible } = pickPlan(items, P), mine = new Set(S.txs.map(t => t.fund));
    if (!list.length) { box.innerHTML = '<p>ไม่มีกองที่ผ่านเงื่อนไข ลองลดคะแนนขั้นต่ำหรือเปลี่ยนประเภท</p>'; return; }
    for (const x of list) x.p = place(x.f).p;
    const by = groupPlaces(list.map(x => ({ p: x.p, code: x.f.code, total: x.total })));
    if (P.place && !by.has(P.place)) P.place = '';
    const cats = [...new Set(list.map(x => x.f.cat))].sort((a, b) => catName(a).localeCompare(catName(b), 'th')); if (!cats.includes(P.cat)) P.cat = '';
    const shown = list.filter(x => (!P.place || x.p === P.place) && (!P.cat || x.f.cat === P.cat));
    const pv = x => P.sort === 'score' ? x.total : P.sort === 'rank' ? x.rank : x.m[P.sort];
    if (P.sort) shown.sort((a, b) => (pv(a) == null) - (pv(b) == null) || (pv(a) - pv(b)) * P.dir);
    const row = x => `<tr class="${mine.has(x.f.id) ? 'mine' : ''}"><td><button class="link" data-f="${x.f.id}">${esc(x.f.code)}</button>${mine.has(x.f.id) ? ' <span class="small muted">อยู่ในพอร์ต</span>' : ''}${starTag(x.f.id) && `<div>${starTag(x.f.id)}</div>`}</td><td class="l">${flag(x.f.id, true)}</td><td class="l">${esc(catName(x.f.cat))}</td><td>${x.rank}/${x.of}</td><td>${scoreCell(x.r)}</td><td>${pc(x.m.cagr3)}</td><td>${pc(x.m.mdd)}</td><td>${pc(x.m.ter)}</td></tr>`;
    box.innerHTML = `${st.partial ? `<p class="note">คำนวณยังไม่ครบ (${esc(st.partial)} กอง) แผนนี้จึงยังไม่ใช่จากทุกกอง <button class="link" id="rescan">คำนวณต่อ</button></p>` : ''}
      <div class="cards"><div><span>กองที่คัดมา</span><b>${list.length}</b></div><div><span>หมวด</span><b>${cats.length}</b></div><div><span>ประเทศและภูมิภาค</span><b>${[...by.keys()].filter(p => COORD[p]).length}</b></div><div><span>คะแนนเฉลี่ย</span><b>${nf(avg(list), 0)}</b></div></div>
      ${mapHtml(by, P.place, 'จำนวนกองที่คัดมาตามประเทศที่ลงทุนหลัก')}
      <p class="muted small">คัดเฉพาะกองที่คะแนนอยู่ครึ่งบนของหมวด แล้วหยิบอันดับสูงสุดของทุกหมวดทีละรอบ กองที่ลงทุนเหมือนกันนับครั้งเดียว ${list.length < P.n ? `มีกองผ่านเงื่อนไขเพียง ${eligible} กอง ` : ''}บางหมวดคะแนนต่ำทั้งหมวดในช่วงนี้ ถ้าต้องการเฉพาะคะแนนสูงให้ตั้งคะแนนขั้นต่ำ รายการนี้เป็นตัวเลือกให้ศึกษาต่อ ไม่ใช่ให้ซื้อทุกกอง และไม่ได้คำนึงถึงเป้าหมายหรือความเสี่ยงที่คุณรับได้</p>
      <p><label class="inline">หมวด <select id="pc"><option value="">ทุกหมวด</option>${cats.map(c => `<option value="${c}" ${c === P.cat ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}</select></label> <span class="small muted">${shown.length} กอง คำนวณเมื่อ ${new Date(st.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span></p>
      <p>${sortBar(PCOLS, P, 'ลำดับที่คัดมา')}</p>
      <div class="scroll"><table><thead><tr><th>กองทุน</th><th class="l">ลงทุนหลักใน</th><th class="l">หมวด</th>${PCOLS.map(c => sortTh(c, P)).join('')}</tr></thead><tbody class="grow">
      ${shown.slice(0, Math.min(P.max, FIRST)).map(row).join('') || '<tr><td colspan="8">ไม่มีกองที่ตรงตัวกรอง</td></tr>'}</tbody></table></div>
      ${moreHtml(shown.length, P.max, 'กอง')}`;
    bindMap(box, by, p => { P.place = P.place === p ? '' : p; P.max = 10; draw(); });
    $('#pc').onchange = e => { P.cat = e.target.value; P.max = 10; draw(); };
    bindMore(box, P, shown, row, 'กอง');
    bindSort(box, P, draw);
    if ($('#rescan')) $('#rescan').onclick = work;
  };
  $('#pn').onchange = e => { P.n = Number(e.target.value); if (st?.rows) draw(); };
  $('#pmin').onchange = e => { P.min = Number(e.target.value); if (st?.rows) draw(); };
  $('#pt').onchange = e => { P.tax = e.target.value; if (st?.rows) draw(); };
  work();
}

const TAX = { gen: 'กองทั่วไป', ssf: 'SSF', rmf: 'RMF', esg: 'Thai ESG', all: 'ทุกประเภท' };
const RALL = { cat: 'all', place: '', tax: 'gen', rows: null, key: '', sort: 'score', dir: -1, max: 100, uniq: true }; // dir: 1 = น้อยไปมาก, -1 = มากไปน้อย
const RCOLS = [['score', 'คะแนน'], ['cagr3', 'CAGR 3Y', pc], ['cagr5', 'CAGR 5Y', pc], ['sharpe', 'Sharpe', nf], ['sortino', 'Sortino', nf], ['calmar', 'Calmar', nf], ['mdd', 'Max DD', pc], ['alpha', 'Alpha', pc], ['downCapture', 'Down Cap.', x => pc(x, 0)], ['ter', 'ค่าใช้จ่าย', pc]];
const MSCOL = ['ms', 'Morningstar'];
const RW = { ...RALL, war: true, group: '', strict: false, cap: 5 };
const warNote = `<p class="note">ไม่มีธุรกิจใดปลอดภัยจากสงคราม 100% แท็บนี้มี 2 แบบ วัดจากราคาจริงในสงครามอิหร่านรอบปี 2569 คิดเป็นบาทรวมปันผล<br><b>ทนสงคราม</b> ธุรกิจจำเป็น ราคาตอนนี้ไม่ต่ำกว่าก่อนสงคราม และไม่เคยลงเกิน ${-WAR.low * 100}%<br><b>ได้ประโยชน์จากสงคราม</b> ราคาขึ้นอย่างน้อย ${WAR.gain * 100}% ช่วงสู้รบ (28 ก.พ. ถึง 3 เม.ย.) กลุ่มนี้อาจลงแรงเมื่อสงครามสงบ<br>เป็นผลของสงครามครั้งเดียว ครั้งหน้าอาจไม่เหมือนเดิม</p>`;
const WCOLS = [['warE', 'ช่วงสู้รบ', v => sg(v, x => pc(x, 1)), -1, 'ผลตอบแทน 28 ก.พ. ถึง 3 เม.ย. 2569 ก่อนประกาศหยุดยิง'], ['war', 'ตั้งแต่สงครามเริ่ม', v => sg(v, x => pc(x, 1)), -1, 'ผลตอบแทนเป็นบาทตั้งแต่ก่อน 28 ก.พ. 2569 รวมปันผล'], ['warLow', 'ลงลึกสุด', v => sg(v, x => pc(x, 1)), -1, 'จุดต่ำสุดเทียบราคาก่อนสงคราม']];
const capBox = (cap, unit) => `<label class="inline">สูงสุดต่อประเทศ <select id="wc">${[3, 5, 10, 0].map(v => [v, v ? `${v} ${unit}` : 'ไม่จำกัด']).map(([v, n]) => `<option value="${v}" ${v === cap ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
const strictBox = on => `<label class="inline"><input type="checkbox" id="wp" ${on ? 'checked' : ''}> เฉพาะที่ราคาผ่านเกณฑ์</label>`;
const warOptions = (defs, sel) => `<option value="">ทั้งหมด</option>` + Object.entries(WAR_TYPE).filter(([t]) => Object.values(defs).some(d => d[2] === t)).map(([t, n]) => `<optgroup label="${n}"><option value="${t}" ${sel === t ? 'selected' : ''}>${n} (ทุกกลุ่ม)</option>${Object.entries(defs).filter(([, d]) => d[2] === t).map(([k, d]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${d[0]}</option>`).join('')}</optgroup>`).join('');
const warTag = d => `<span class="wtag ${d[2]}">${{ gain: '▲ ได้ประโยชน์', safe: '◆ ทนสงคราม', world: '● รายประเทศ' }[d[2]]}</span> ${d[0]}`;
function viewRank(R = RALL) {
  const W = R.war, COLS = [RCOLS[0], ...(Object.keys(stars).length ? [MSCOL] : []), ...(W ? WCOLS : []), ...RCOLS.slice(1)];
  run++;
  const cats = [['all', { name: 'ทุกหมวด' }], ...Object.entries(cat.categories)];
  main.innerHTML = `<section><div class="bar"><h2 style="white-space:nowrap">${W ? 'กองทุน(สงคราม)' : `กองที่คะแนนสูงสุดตามเกณฑ์${SNAP ? '' : 'ของคุณ'}`}</h2></div>${W ? warNote + '<p class="note"><b>กระจายทั่วโลก</b> เลือกไม่เกินจำนวนที่ตั้งไว้ต่อประเทศ และเพิ่มกองหุ้นรายประเทศที่ใช้เกณฑ์เดียวกับกลุ่มทนสงคราม ประเทศที่แทบไม่มีกองผ่านเกณฑ์จะแสดงไม่เกิน 2 กองพร้อมป้าย ⚠ การกระจายประเทศไม่ได้ทำให้กองที่มีป้ายนี้ทนสงคราม</p>' : ''}
    <div class="bar"><label class="inline">${W ? 'กลุ่ม' : 'หมวด'} <select id="rc">${W ? warOptions(WAR_FUND, R.group) : cats.map(([k, v]) => `<option value="${k}" ${k === R.cat ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
    <label class="inline">ประเภท <select id="rt">${Object.entries(TAX).map(([k, v]) => `<option value="${k}" ${k === R.tax ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${W ? `${capBox(R.cap, 'กอง')}${strictBox(R.strict)}` : ''}${Object.keys(dups).length ? `<label class="inline" title="แสดงเฉพาะกองคะแนนสูงสุดของแต่ละกลุ่มที่ลงทุนเหมือนกัน"><input type="checkbox" id="ru" ${R.uniq ? 'checked' : ''}> รวมกองที่ลงทุนซ้ำกัน</label>` : ''}<button class="pri" id="go">จัดอันดับ</button><button id="stop" hidden>หยุดและดูผลที่ได้</button><span id="pg"></span></div><div id="rr"></div></section>`;
  const lock = v => { $('#go').disabled = $('#rc').disabled = $('#rt').disabled = v; $('#stop').hidden = !v; };
  const prog = (d, t) => { $('#pg').innerHTML = `<progress max="${t || 1}" value="${d}"></progress> <span class="small muted">${d}/${t}</span>`; };
  const reset = () => { R[W ? 'group' : 'cat'] = $('#rc').value; R.tax = $('#rt').value; R.max = 100; count(); show(); auto(); };
  const list = () => cat.funds.filter(f => (R.cat === 'all' || f.cat === R.cat) && (R.tax === 'all' || taxOf(f) === R.tax) && !special(f) && (!W || warIn(WAR_FUND, warFund(f), R.group)));
  const key = () => [R.group, R.cat, R.tax, S.settings.years, S.settings.rf, JSON.stringify(S.settings.bench)].join('|');
  const count = () => { $('#pg').innerHTML = `<span class="muted small">${list().length} กองในตัวกรองนี้</span>`; };
  const show = () => {
    const el = $('#rr'); if (!el) return;
    if (R.key !== key() || !R.rows) { el.innerHTML = '<p class="muted">กด “จัดอันดับ” เพื่อคำนวณคะแนนของทุกกองในหมวด' + (SNAP ? '' : ' ครั้งแรกอาจใช้เวลาสักครู่') + (!SNAP && R.cat === 'all' ? ' ทุกหมวดมีหลายพันกอง ครั้งแรกราว 10 นาที เปลี่ยนไปหน้าอื่นได้ ระบบทำต่อเบื้องหลังและเก็บผลไว้ให้' : '') + '</p>'; return; }
    const mine = new Set(S.txs.map(t => t.fund)), rows = R.rows.map(x => ({ ...x, r: rate(x.m), m: { ...x.m, ms: stars[x.id]?.n } }));
    const rated = rows.filter(x => x.r.total != null), picked = W ? spreadPick(rated.map(x => { const f = byId.get(x.id), g = warFund(f); return { ...x, p: place(f).p, base: R.uniq ? dupKey(f) : baseName(f), pass: warPass(x.m, WAR_FUND[g][2]), themed: g !== 'world', total: x.r.total }; }), R.cap, R.strict) : rated, low = R.dir;
    // รวมกองซ้ำ: เหลือกองคะแนนสูงสุดของกลุ่ม same = จำนวนกองอื่นในกลุ่มที่ได้คะแนนในตัวกรองนี้
    const size = new Map(); for (const x of rated) { x.dk = dupKey(byId.get(x.id)); size.set(x.dk, (size.get(x.dk) || 0) + 1); }
    const useDup = Object.keys(dups).length > 0, seen = new Set(), scored = !R.uniq || !useDup ? picked : [...picked].sort((a, b) => b.r.total - a.r.total).filter(x => { const k = dupKey(byId.get(x.id)); return !seen.has(k) && seen.add(k); });
    const g = x => R.sort === 'score' ? x.r.total : x.m[R.sort];
    scored.sort((a, b) => (g(a) == null) - (g(b) == null) || (g(a) - g(b)) * low);
    for (const x of scored) { const f = byId.get(x.id); x.p = place(f).p; if (W) x.split = splitOf(f, regs.get(x.id)?.list); }
    const MINP = .02, inPlaces = x => W ? x.split.filter(([, v]) => v >= MINP).map(([p]) => p) : [x.p]; // แท็บสงคราม: กองเดียวอยู่ได้หลายประเทศตามที่ลงทุนจริง
    const groups = groupPlaces(scored.flatMap(x => inPlaces(x).map(p => ({ p, code: byId.get(x.id).code, total: x.r.total }))));
    const real = new Map(); if (W) for (const x of scored) for (const [p, v] of x.split) real.set(p, (real.get(p) || 0) + v);
    if (R.place && !groups.has(R.place)) R.place = '';
    const shown = R.place ? scored.filter(x => inPlaces(x).includes(R.place)) : scored;
    const all = R.cat === 'all' && !W, noBench = !all && !W && !cat.categories[R.cat].bench;
    const row = (x, i) => `<tr class="${mine.has(x.id) ? 'mine' : ''}"><td>${i + 1}. ${flag(x.id)} <button class="link" data-f="${x.id}">${esc(byId.get(x.id).code)}</button>${mine.has(x.id) ? ' <span class="small muted">อยู่ในพอร์ต</span>' : ''}${dups[x.id] && size.get(dupKey(byId.get(x.id))) > 1 ? ` <button class="link small" data-same="${x.id}" title="${esc('ลงทุนใน ' + dupName(x.id))}">+ซ้ำ ${size.get(dupKey(byId.get(x.id))) - 1} กอง</button>` : ''}<div class="small muted">${W ? x.split.filter(([, v]) => v >= MINP).slice(0, 3).map(([p, v]) => PLACES[p][1] + (x.split.length > 1 ? ' ' + nf(v * 100, 0) + '%' : '')).join(', ') : PLACES[x.p][1]}${W ? '<br>' + warTag(WAR_FUND[warFund(byId.get(x.id))]) + (x.pass ? '' : '<br><span class="down">⚠ ราคาไม่ผ่านเกณฑ์สงคราม</span>') : ''}${all ? ' · ' + esc(catName(byId.get(x.id).cat)) : ''}</div></td>${COLS.map(([k, , f]) => `<td>${k === 'score' ? scoreCell(x.r) : k === 'ms' ? starTag(x.id) || '–' : f(x.m[k])}</td>`).join('')}</tr>`;
    el.innerHTML = `${R.partial ? `<p class="note">หยุดก่อนครบ คำนวณแล้ว ${R.partial} กอง อันดับนี้จึงยังไม่ใช่ของทั้งหมด</p>` : ''}${all ? '<p class="note">ข้ามหมวดเทียบกันตรง ๆ ได้ยาก กองตลาดเงินและตราสารหนี้มักได้คะแนนสูงเพราะผันผวนต่ำ และไม่ถูกหักจากตัวชี้วัดเทียบดัชนี (คะแนนที่มี *) ถ้าจะเลือกกอง ควรดูอันดับในหมวดเดียวกันประกอบ</p>' : ''}${noBench ? '<p class="note">หมวดนี้ไม่มีดัชนีเทียบที่เหมาะ คะแนนจึงไม่รวม Alpha, Information Ratio, Downside Capture, Beta และ Tracking Error</p>' : ''}
      ${scored.length ? `${mapHtml(groups, R.place, 'จำนวนกองที่จัดอันดับได้ตามประเทศที่ลงทุน', W ? { total: scored.length, zone: zoneHtml(real, 'สัดส่วนตามทวีป (เฉลี่ยจากที่แต่ละกองลงทุนจริง)', () => '') } : {})}<p class="small muted">${W ? 'ตัวเลขข้างธงคือจำนวนกองที่ลงทุนในที่นั้นตั้งแต่ 2% ขึ้นไป กองเดียวจึงนับได้หลายประเทศ' : 'ธงคือประเทศหรือภูมิภาคที่กองลงทุนเป็นหลัก'} กดธงเพื่อดูอันดับเฉพาะที่นั้น กองที่ลงทุนทั่วโลก ตลาดเกิดใหม่ ทองคำ และน้ำมันไม่มีจุดบนแผนที่ ให้กดจากปุ่มด้านล่างแผนที่</p><div class="bar"><h3>${R.place ? `อันดับเฉพาะ: ${PLACES[R.place].join(' ')}` : 'ทุกประเทศ'} (${nf(shown.length, 0)} กอง)</h3>${sortBar(COLS, R)}${wideNav}</div><div class="scroll wide"><table><thead><tr><th>กองทุน</th>${COLS.map(c => sortTh(c, R)).join('')}</tr></thead><tbody class="grow">
      ${shown.slice(0, Math.min(R.max, FIRST)).map(row).join('')}</tbody></table></div>${moreHtml(shown.length, R.max, 'กอง')}` : `<p>${W && rated.length ? 'ไม่มีกองที่ผ่านเกณฑ์ราคาช่วงสงคราม ลองเอาเครื่องหมายถูกออกเพื่อดูทั้งหมด' : 'ไม่มีกองที่ข้อมูลพอให้คะแนน ลองลดช่วงคำนวณหรือเปลี่ยนตัวกรอง'}</p>`}
      <p class="small muted">จัดอันดับได้ ${scored.length} กอง ${W ? `คัดออก ${rated.length - scored.length} กองเพราะเกินจำนวนต่อประเทศ เป็นกองเดียวกันคนละชนิดหน่วย หรือราคาไม่ผ่านเกณฑ์ ` : ''}ไม่ได้ให้คะแนน ${rows.length - rated.length} กอง เพราะประวัติสั้น ข้อมูลไม่พอ หรือ NAV กระโดดผิดปกติ${R.fail ? ` ดึงข้อมูลไม่ได้หรือ NAV ไม่อัปเดต ${R.fail} กอง` : ''} ${R.uniq && useDup ? `${picked.length > scored.length ? `ซ่อนกองที่ลงทุนเหมือนกัน ${nf(picked.length - scored.length, 0)} กอง ` : ''}กด “+ซ้ำ” เพื่อดูกองอื่นในกลุ่ม` : 'กองเดียวกันอาจติดหลายอันดับเพราะมีหลายชนิดหน่วย'} เครื่องหมาย * คือคะแนนจากข้อมูลไม่ครบทุกตัว ไม่รวมชนิดหน่วยสำหรับสถาบันและกองที่ห้ามขายรายย่อย${COLS.includes(MSCOL) ? '<br>ดาว Morningstar มีเฉพาะที่ SCBAM (ประกาศเฉพาะ 4–5 ดาว) และ Eastspring ประกาศไว้ ขีด – แปลว่าไม่มีข้อมูล ไม่ได้แปลว่าได้ดาวน้อย ดาวไม่ถูกนำไปคิดคะแนน © Morningstar' : ''}</p>`;
    bindWide(el, R);
    if (scored.length) bindMap(el, groups, p => { R.place = R.place === p ? '' : p; R.max = 100; show(); });
    bindMore(el, R, shown, row, 'กอง');
    bindSort(el, R, show);
  };
  $('#rc').onchange = $('#rt').onchange = reset; if ($('#ru')) $('#ru').onchange = e => { R.uniq = e.target.checked; R.max = 100; show(); }; if (W) { $('#wp').onchange = e => { R.strict = e.target.checked; R.max = 100; show(); }; $('#wc').onchange = e => { R.cap = Number(e.target.value); R.max = 100; show(); }; }
  const toTable = () => { const t = $('#rr .scroll')?.previousElementSibling; if (t) { t.style.scrollMarginTop = innerWidth < 1000 ? '120px' : '12px'; t.scrollIntoView({ block: 'start' }); } };
  $('#go').onclick = async e => {
    const jump = SNAP && e.detail !== 'auto';
    if (R.cat === 'all') {
      const me = ++run, k = key(); lock(true);
      try {
        const st = await runScan(x => { if (me === run) prog(x.done, x.total); }, () => me === run, $('#stop'));
        if (me !== run) return;
        const ok = new Set(list().map(f => f.id)), wm = W ? await api('war-funds') : null; if (me !== run) return;
        Object.assign(R, { rows: st.rows.filter(x => ok.has(x.id)).map(x => W ? { ...x, m: { ...x.m, ...wm[x.id] } } : x), key: k, fail: 0, max: 100, partial: st.partial || '' });
      } catch (e) { if (me === run) alertBar('จัดอันดับไม่สำเร็จ: ' + e.message); }
      if (me === run) { lock(false); count(); show(); if (jump) toTable(); }
      return;
    }
    const me = ++run, k = key(), l = list(), rows = [], stale = new Date((SNAP ? +new Date(cat.at[S.settings.years]) : Date.now()) - 30 * 864e5).toISOString().slice(0, 10); let done = 0, fail = 0, i = 0, halt = false;
    lock(true); $('#stop').onclick = () => { halt = true; };
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (i < l.length && me === run && !halt) {
        const f = l[i++];
        try { const x = await metricsOf(f.id); if (x.m.to >= stale) rows.push(x); else fail++; } catch { fail++; }
        done++; if (me === run) prog(done, l.length);
      }
    }));
    if (me !== run) return;
    Object.assign(R, { rows, key: k, fail, max: 100, partial: done < l.length ? `${done} จาก ${l.length}` : '' }); lock(false); count(); show(); if (jump) toTable();
  };
  // คะแนนทุกหมวดคำนวณไว้แล้วหรือกำลังคำนวณอยู่ ก็แสดงเลยไม่ต้องกด
  const auto = async () => {
    if ((R.cat !== 'all' && !SNAP) || (R.rows && R.key === key())) return;
    const me = run, k = key();
    try { const st = await api('scan?' + q()); if (me === run && k === key() && (SNAP || st.running || fresh(st))) $('#go').dispatchEvent(new CustomEvent('click', { detail: 'auto' })); } catch { /* ยังกดจัดอันดับเองได้ */ }
  };
  count(); show(); auto();
}

/* ---------- หุ้นทั่วโลก ---------- */
const KALL = { list: '', place: '', sec: '', find: '', cap: 0, sort: 'score', dir: -1, max: 100, st: null, key: '' };
const KW = { ...KALL, war: true, strict: false, zone: true, per: 5 };
const LTYPE = { g: '🟢 Growth', q: '🔵 Quality + Dividend Growth', h: '🟡 High Dividend + Quality', v: '🟠 Value / Special Situation' };
let mylist = null; const mine = new Map(); // mine[รหัสหุ้นในเว็บ] = ประเภทในรายการของฉัน
const loadMine = async () => { if (mylist) return; try { mylist = await api('mylist'); } catch { return; } for (const x of mylist) if (x.id && !mine.has(x.id)) mine.set(x.id, x.t); };
const usd = x => x == null ? '–' : (x < 0 ? '-' : '') + '$' + (Math.abs(x) >= 1e12 ? nf(Math.abs(x) / 1e12, 2) + ' ล้านล้าน' : Math.abs(x) >= 1e9 ? nf(Math.abs(x) / 1e9, 1) + ' พันล้าน' : nf(Math.abs(x) / 1e6, 0) + ' ล้าน');
const techCell = (v, cut) => v == null ? '–' : `<span class="${v >= 60 ? 'up' : v < 50 ? 'down' : ''}">${v >= 60 ? '▲' : v < 50 ? '▼' : '–'} ${nf(v, 0)}</span>${cut >= .5 ? `<div class="small muted">หัก ${nf(cut, 0)}</div>` : ''}`;
const loss = f => (v, x) => x.eps <= 0 ? '<span class="down">ขาดทุน</span>' : f(v);
// อัตราแลกเปลี่ยนเป็นบาท เช่น 1 TWD (ดอลลาร์ไต้หวันใหม่) ≈ 1.03 บาท สกุลที่ค่าน้อยแสดงต่อ 100 หรือ 1,000 หน่วย
let FXR = {}; const SUBCUR = { GBX: ['GBP', 100], ILA: ['ILS', 100], ZAC: ['ZAR', 100], KWF: ['KWD', 1000] }, curName = c => { try { return new Intl.DisplayNames('th', { type: 'currency' }).of(c); } catch { return c; } };
const fxText = cur => { const [c, u] = SUBCUR[cur] || [cur, 1], r = FXR[c]; if (!(r > 0) || c === 'THB' || c === 'USD') return ''; const n = [1, 100, 1000, 10000].find(k => r * k >= 1) || 10000; return `${nf(n, 0)} ${c} (${curName(c)}) ≈ ${nf(r * n)} บาท${u > 1 ? ` · 1 ${c} = ${nf(u, 0)} ${cur}` : ''}`; };
const usdText = () => FXR.USD > 0 ? `1$ ≈ ${nf(FXR.USD)} บาท` : '', inBaht = (v, cur) => { const [c, u] = SUBCUR[cur] || [cur, 1], r = FXR[c]; return c !== 'THB' && r > 0 && v > 0 ? `<div class="small muted" style="font-size:13px;font-weight:400">≈ ${nf(v / u * r)} บาท</div>` : ''; };
const p0 = x => pc(x, 1), neg = f => v => v < 0 ? '<span class="muted">ติดลบ</span>' : f(v);
// [คีย์, หัวข้อ, รูปแบบ, ทิศที่ดี, คำอธิบาย]
const SCOLS = [['score', 'คะแนนรวม', null, -1, 'คะแนนพื้นฐานและผลตอบแทนตามน้ำหนัก หักด้วยกราฟที่ไม่ดี'], ['fund', 'Fundamental', v => nf(v, 0), -1, 'คะแนนจากงบการเงิน: คุณภาพ การเติบโต ความถูกแพง และฐานะการเงิน'], ['biz', 'คะแนนธุรกิจ', v => v == null ? '–' : `<b class="${v >= 7 ? 'up' : v < 4 ? 'down' : ''}">${nf(v, 1)}</b><span class="small muted">/10</span>`, -1, 'คุณภาพธุรกิจ 0 ถึง 10 จากงบย้อนหลังสูงสุด 10 ปี เว็บนี้คำนวณเองตามแนวคิดเดียวกับ Jitta Score ไม่ใช่ค่าจริงของ Jitta และไม่นำไปรวมในคะแนนรวม'], ['tech', 'Technical', (v, x) => techCell(v, x.r.cut), -1, 'คะแนนจากกราฟรายวัน ต่ำกว่า 50 จะถูกหักจากคะแนนรวม'], ['pe', 'P/E', loss(v => nf(v, 1)), 1, 'ราคาต่อกำไรต่อหุ้น 12 เดือนล่าสุด ยิ่งต่ำยิ่งถูก'], ['peg', 'PEG', (v, x) => x.eps <= 0 ? '–' : x.epsG <= 0 ? '<span class="muted">กำไรลด</span>' : nf(v), 1, 'P/E หารด้วยอัตราโตของ EPS ต่ำกว่า 1 มักถือว่าไม่แพงเทียบการเติบโต'],
  ['eps', 'EPS', v => v == null ? '–' : '$' + nf(v), -1, 'กำไรต่อหุ้น 12 เดือนล่าสุด หน่วยดอลลาร์สหรัฐ'], ['epsG', 'EPS โต', v => sg(v, p0), -1, 'กำไรต่อหุ้นเทียบปีก่อน'], ['ebitda', 'EBITDA', usd, -1, 'กำไรก่อนดอกเบี้ย ภาษี และค่าเสื่อม 12 เดือนล่าสุด'], ['ev', 'EV/EBITDA', neg(v => nf(v, 1)), 1, 'มูลค่ากิจการรวมหนี้สุทธิ หารด้วย EBITDA'],
  ['roi', 'ROI 1 ปี', v => sg(v, p0), -1, 'ผลตอบแทนของผู้ลงทุนที่ถือมา 1 ปี คิดเป็นบาทรวมปันผล ถ้าไม่มีราคารายสัปดาห์จะคิดจากราคาอย่างเดียว'], ['roic', 'ROIC', p0, -1, 'กำไรต่อเงินลงทุนทั้งหมดของบริษัท รวมหนี้'], ['roe', 'ROE', p0, -1, 'กำไรต่อส่วนของผู้ถือหุ้น'], ['nm', 'กำไรสุทธิ', p0, -1, 'อัตรากำไรสุทธิต่อรายได้'], ['revG', 'รายได้โต', v => sg(v, p0), -1, 'รายได้ 12 เดือนเทียบปีก่อน'], ['de', 'D/E', neg(v => nf(v)), 1, 'หนี้ที่มีดอกเบี้ยต่อส่วนของผู้ถือหุ้น'], ['dy', 'ปันผล', p0, -1, 'อัตราเงินปันผล'],
  ['cagr', 'CAGR', p0, -1, 'ผลตอบแทนต่อปีคิดเป็นบาท'], ['mdd', 'Max DD', p0, -1, 'ขาดทุนสูงสุดจากจุดสูงสุด คิดจากราคารายสัปดาห์'], ['cap', 'มูลค่าบริษัท', usd, -1, 'มูลค่าตามราคาตลาด']];
const sval = (x, k) => k === 'roi' ? x.m?.cagr1 ?? null : k === 'score' ? x.r.total : k === 'fund' ? x.r.fund : k === 'tech' ? x.r.tech.total : k === 'cagr' ? x.m?.cagr ?? x.m?.['cagr' + S.settings.years] ?? null : ['mdd', 'war', 'warE', 'warLow'].includes(k) ? x.m?.[k] : x[k];
// ค่าที่ไม่มีความหมายในการเรียงให้อยู่ท้ายเสมอ
const ssort = (x, k) => ['pe', 'peg'].includes(k) && x.eps <= 0 || k === 'peg' && x.epsG <= 0 || ['ev', 'de'].includes(k) && x[k] < 0 ? null : sval(x, k);
const weightsOf = () => ({ ...defaultWeights(), ...S.settings.stockW });
async function viewStocks(K = KALL) {
  const W = K.war, cols = W ? [...SCOLS.slice(0, 4), ...WCOLS, ...SCOLS.slice(4)] : SCOLS;
  const me = ++run, alive = () => me === run && $('#sb');
  if (!mylist) { await loadMine(); if (me !== run) return; }
  main.innerHTML = `<section><div class="bar"><h2 style="white-space:nowrap">หุ้นทั่วโลก${W ? '(สงคราม)' : ''}</h2><span id="sp" class="small muted"></span><button id="su" ${SNAP ? 'hidden' : ''}>อัปเดตข้อมูล</button></div>${W ? warNote + '<p class="note"><b>กระจายทั่วโลก</b> เลือกหุ้นที่ผ่านเกณฑ์และคะแนนสูงสุดไม่เกินจำนวนที่ตั้งไว้ต่อประเทศ ประเทศที่ผ่านไม่ถึง 2 หุ้นจะเติมให้ครบ 2 พร้อมป้าย ⚠ การกระจายประเทศไม่ได้ทำให้หุ้นที่มีป้ายนี้ทนสงคราม</p>' : ''}
    <div class="bar" style="justify-content:flex-start"><input id="sq" type="search" placeholder="ค้นหาชื่อหุ้นหรือบริษัท" aria-label="ค้นหาหุ้น" value="${esc(K.find)}">${mine.size ? `
    <label class="inline">รายการ <select id="sl"><option value="">หุ้นทั้งหมด</option><option value="all" ${K.list === 'all' ? 'selected' : ''}>⭐ รายการของฉัน</option>${Object.entries(LTYPE).map(([k, n]) => `<option value="${k}" ${K.list === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
    <label class="inline">ประเทศ <select id="sc"><option value="">ทุกประเทศ</option>${MARKETS.map(m => [m.c, PLACES[m.c]]).sort((a, b) => a[1][1].localeCompare(b[1][1], 'th')).map(([c, p]) => `<option value="${c}">${p.join(' ')}</option>`).join('')}</select></label>
    <label class="inline">${W ? 'ธุรกิจ' : 'อุตสาหกรรม'} <select id="ss"><option value="">ทั้งหมด</option>${W ? warOptions(WAR_STOCK, K.sec).replace(/^<option.*?<\/option>/, '') : Object.entries(SECTORS).map(([k, n]) => `<option value="${k}" ${K.sec === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="inline">ขนาด <select id="sm">${[[0, 'ทุกขนาด'], [1e9, '1 พันล้าน$ ขึ้นไป'], [1e10, '1 หมื่นล้าน$ ขึ้นไป'], [1e11, '1 แสนล้าน$ ขึ้นไป']].map(([v, n]) => `<option value="${v}" ${K.cap === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${W ? `${capBox(K.per, 'หุ้น')}${strictBox(K.strict)}<label class="inline"><input type="checkbox" id="wz" ${K.zone ? 'checked' : ''}> ตัดประเทศในเขตสงคราม <span class="small muted">(${WAR.zone.map(c => PLACES[c][1]).join(', ')})</span></label>` : ''}</div>
    <details id="sw"><summary>วิธีให้คะแนนและน้ำหนัก</summary><p class="small muted">แต่ละตัวชี้วัดให้คะแนนตามอันดับ 0 ถึง 100 ค่า 80 แปลว่าดีกว่า 80% ของกลุ่มเทียบ งบการเงินเทียบเฉพาะอุตสาหกรรมเดียวกันทั่วโลก ผลตอบแทนและความเสี่ยงเทียบกับหุ้นทุกตัว ${SNAP ? '' : 'หุ้นที่เพิ่มจากรายการของฉันได้คะแนนโดยเทียบกับกลุ่มเดิม จึงไม่ทำให้คะแนนหุ้นอื่นเปลี่ยน '}บริษัทขาดทุนได้ 0 ในข้อ P/E และ PEG หุ้นที่ไม่มีข้อมูลความเสี่ยงได้ค่ากลาง 50 ในหมวดผลตอบแทน ธุรกิจการเงินไม่คิดหมวดฐานะการเงิน</p><p class="small muted"><b>Technical</b> คิดแยกจากกราฟรายวัน เต็ม 100 ถ้าต่ำกว่า 50 จะหักคะแนนรวมตามสัดส่วน กราฟแย่สุดหักเต็มจำนวนที่ตั้งไว้ กราฟดีไม่บวกเพิ่ม น้ำหนักเป็นค่าที่ผู้พัฒนาเสนอ ยังไม่ได้ทดสอบย้อนหลัง</p>
      <div class="bar" style="justify-content:flex-start">${GROUPS.map(g => `<label class="inline" title="${g.items.map(i => i[2]).join(', ')}">${g.n} <input type="number" min="0" max="100" data-w="${g.k}" value="${weightsOf()[g.k]}" style="width:74px"> %</label>`).join('')}<label class="inline">กราฟแย่สุดหัก <input type="number" min="0" max="100" data-w="pen" value="${weightsOf().pen}" style="width:74px"> คะแนน</label><button id="sr">ค่าเริ่มต้น</button></div>
      <ul class="small muted">${GROUPS.map(g => `<li>${g.n} ${weightsOf()[g.k]}%: ${g.items.map(i => i[2]).join(', ')}</li>`).join('')}<li>Technical: ${TECH.map(t => `${t[0]} ${t[1]}`).join(', ')}</li></ul></details><div id="sb"><p class="muted">กำลังโหลด…</p></div></section>`;
  let rows = [];
  const rate = () => { const r = SNAP ? K.st.rows.map(x => totalOf(x, x.sp, weightsOf())) : scoreStocks(K.st.rows, weightsOf()); rows = K.st.rows.map((x, i) => ({ ...x, r: r[i] })); };
  const status = s => { if (!alive()) return; $('#su').disabled = s.running; $('#sp').innerHTML = s.running ? `${s.phase} <progress max="${s.total || 1}" value="${s.done}"></progress> ${s.done}/${s.total}` : s.at ? `ข้อมูล ${new Date(s.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}${usdText() ? ' · ' + usdText() : ''}` : ''; };
  const listNote = () => {
    const l = mylist.filter(x => K.list === 'all' || x.t === K.list), have = new Set(rows.map(x => x.id)), no = l.filter(x => !have.has(x.id)), chg = l.filter(x => x.note && have.has(x.id)), code = id => esc(id.split(':')[1]);
    return `<p class="small muted">จากรายการ ${nf(l.length, 0)} ตัว มีข้อมูล ${nf(l.length - no.length, 0)} ตัว${no.length ? ` ไม่พบ ${no.length} ตัว: ${no.map(x => esc(x.s)).join(', ')}` : ''}</p>${chg.length ? `<details class="small muted"><summary>ใช้รหัสอื่นแทน ${chg.length} ตัว</summary>${chg.map(x => `${esc(x.s)} → ${code(x.id)} (${x.note === 'same' ? 'บริษัทเดียวกัน คนละตลาดหรือคนละชนิดหุ้น' : 'เปลี่ยนรหัสหรือควบรวม'})`).join('<br>')}</details>` : ''}`;
  };
  const draw = () => {
    const el = $('#sb'), f = K.find.trim().toLowerCase();
    const pre = W ? rows.filter(x => warStock(x) && !(K.zone && WAR.zone.includes(x.c))) : rows, inGroup = x => W ? warIn(WAR_STOCK, warStock(x), K.sec) : !K.sec || x.sec === K.sec;
    const wide = pre.filter(x => inGroup(x) && (!K.list || (K.list === 'all' ? mine.has(x.id) : mine.get(x.id) === K.list)) && (x.cap || 0) >= K.cap && (!f || (x.code + ' ' + x.name).toLowerCase().includes(f)));
    const marked = W ? wide.map(x => ({ ...x, p: x.c, base: x.id, pass: warPass(x.m, WAR_STOCK[warStock(x)][2]), themed: true, total: x.r.total })) : wide;
    const cap = W && !f ? K.per : 0; // ค้นหาชื่อ: แสดงทุกตัวที่ตรง ไม่จำกัดต่อประเทศ
    const base = W ? spreadPick(cap ? marked.filter(x => x.total != null) : marked, cap, K.strict) : wide;
    const ok = base.filter(x => x.r.total != null), groups = groupPlaces(ok.map(x => ({ p: x.c, code: x.code, total: x.r.total })));
    const caps = new Map(); for (const x of ok) caps.set(x.c, (caps.get(x.c) || 0) + (x.cap || 0));
    const all = base.filter(x => !K.place || x.c === K.place), shown = K.sort === 'score' ? all.filter(x => x.r.total != null) : all;
    shown.sort((a, b) => { const p = ssort(a, K.sort), q = ssort(b, K.sort); return (p == null) - (q == null) || (p - q) * K.dir; });
    $('#sc').value = K.place;
    const row = (x, i) => `<tr><td>${i + 1}. <span class="flag" title="จดทะเบียนใน${PLACES[x.c][1]}">${PLACES[x.c][0]}</span> <button class="link" data-k="${esc(x.id)}">${esc(x.code)}</button><div class="small muted nm">${esc(x.name)}</div><div class="small muted">${PLACES[x.c][1]} · ${W ? warTag(WAR_STOCK[warStock(x)]) + (x.pass ? '' : `<br><span class="down">⚠ ${x.m?.war == null ? 'ไม่มีราคาให้ตรวจ' : 'ราคาไม่ผ่านเกณฑ์สงคราม'}</span>`) : SECTORS[x.sec] || esc(x.sec || '–')}</div>${mine.has(x.id) ? `<div class="small muted">${LTYPE[mine.get(x.id)]} · ${nf(x.px)} ${esc(x.cur)}</div>` : ''}</td>${cols.map(([k, , f]) => `<td>${k === 'score' ? scoreCell(x.r) : f(sval(x, k), x)}${k === 'cagr' && x.m?.rough && sval(x, k) != null ? '≈' : ''}</td>`).join('')}</tr>`;
    el.innerHTML = `${K.st.error ? `<p class="note">${esc(K.st.error)}</p>` : ''}${K.st.missing.length ? `<p class="note">ดึงงบรอบล่าสุดไม่ได้: ${K.st.missing.map(c => PLACES[c][1]).join(', ')}</p>` : ''}
      ${groups.size ? mapHtml(groups, K.place, 'จำนวนหุ้นที่ได้คะแนนตามประเทศที่จดทะเบียน', { unit: 'หุ้น', small: true, zone: zoneHtml(new Map([...groups].map(([p, l]) => [p, l.length])), 'สัดส่วนตามทวีป (คิดจากจำนวนหุ้นในตารางนี้)', w => nf(w, 0) + ' หุ้น') }) : ''}
      <div class="bar"><h3>${K.place ? PLACES[K.place].join(' ') : 'ทุกประเทศ'} (${nf(shown.length, 0)} หุ้น)</h3>${K.place ? '<button id="ca">ดูทุกประเทศ</button>' : ''}${shown.length ? sortBar(cols, K) + wideNav : ''}</div>
      ${shown.length ? `<div class="scroll wide"><table class="stk"><thead><tr><th>หุ้น</th>${cols.map(c => sortTh(c, K)).join('')}</tr></thead><tbody class="grow">
      ${shown.slice(0, Math.min(K.max, FIRST)).map(row).join('')}</tbody></table></div>${moreHtml(shown.length, K.max, 'หุ้น')}` : '<p>ไม่พบหุ้นที่ตรงตัวกรอง</p>'}
      ${K.list ? listNote() : ''}<p class="small muted">ครอบคลุมบริษัทใหญ่ที่สุดตามมูลค่าของแต่ละประเทศ${mine.size ? ' และหุ้นในรายการของฉัน' : ''} ไม่ใช่หุ้นทุกตัวในตลาด ${W && wide.length > base.length ? `คัดออก ${wide.length - base.length} หุ้นเพราะเกินจำนวนต่อประเทศ ไม่มีคะแนน หรือราคาไม่ผ่านเกณฑ์ ` : ''}${K.sort === 'score' && all.length > shown.length ? `ไม่ได้ให้คะแนน ${all.length - shown.length} หุ้นเพราะข้อมูลไม่พอ ` : ''}เครื่องหมาย * คือคะแนนจากข้อมูลไม่ครบ ≈ คือผลตอบแทนโดยประมาณที่ไม่รวมปันผลและไม่ได้นำไปคิดคะแนน คะแนนนี้ใช้คัดหุ้นไปศึกษาต่อ ไม่ใช่คำแนะนำให้ซื้อ</p>`;
    if (groups.size) bindMap(el, groups, p => { K.place = K.place === p ? '' : p; K.max = 100; draw(); }, 'หุ้น');
    bindWide(el, K);
    if ($('#ca', el)) $('#ca', el).onclick = () => { K.place = ''; K.max = 100; draw(); };
    bindMore(el, K, shown, row, 'หุ้น');
    bindSort(el, K, draw);
  };
  const load = async () => { const s = await api('stocks?' + q({ rows: 1 })); if (!alive()) return; K.st = s; if (s.fx) FXR = s.fx; K.key = q().toString(); status(s); if (s.rows.length) { rate(); draw(); } };
  const work = async start => {
    try {
      let s = start ? await post('stocks?' + q(), {}) : await api('stocks?' + q());
      if (!SNAP && !start && !s.running && (!s.at || Date.now() - s.at > 24 * 36e5)) s = await post('stocks?' + q(), {});
      let had = 0;
      while (s.running && alive()) {
        status(s); if (s.n && !had) { had = 1; await load(); }
        if (!s.n) $('#sb').innerHTML = '<p class="muted">กำลังดึงงบการเงินจากทุกประเทศ ใช้เวลาไม่ถึงหนึ่งนาที จากนั้นตารางจะขึ้นก่อนแล้วโหลดราคาย้อนหลังต่อเบื้องหลัง</p>';
        await new Promise(r => setTimeout(r, 1500)); s = await api('stocks?' + q());
      }
      if (alive()) { await load(); if (!s.n) $('#sb').innerHTML = `<p>ดึงข้อมูลไม่สำเร็จ ${esc(s.error)}</p>`; }
    } catch (e) { if (alive()) $('#sb').textContent = 'โหลดข้อมูลหุ้นไม่สำเร็จ: ' + e.message; }
  };
  const go = () => { K.max = 100; if (K.st?.rows.length) draw(); };
  let tm; $('#sq').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { K.find = e.target.value; if (alive()) go(); }, 200); };
  $('#sc').value = K.place; $('#sc').onchange = e => { K.place = e.target.value; go(); };
  if (W) { $('#wc').onchange = e => { K.per = Number(e.target.value); go(); }; $('#wp').onchange = e => { K.strict = e.target.checked; go(); }; $('#wz').onchange = e => { K.zone = e.target.checked; go(); }; }
  if ($('#sl')) $('#sl').onchange = e => { K.list = e.target.value; go(); };
  $('#ss').onchange = e => { K.sec = e.target.value; go(); }; $('#sm').onchange = e => { K.cap = Number(e.target.value); go(); };
  $$('[data-w]').forEach(i => i.onchange = () => {
    const w = Object.fromEntries($$('[data-w]').map(i => [i.dataset.w, Math.max(0, Number(i.value) || 0)]));
    if (!GROUPS.some(g => w[g.k] > 0)) return alertBar('น้ำหนักรวมต้องมากกว่า 0'); $('#ab')?.remove();
    S.settings.stockW = w; save(); if (K.st) { rate(); draw(); }
  });
  $('#sr').onclick = () => { delete S.settings.stockW; save(); $$('[data-w]').forEach(i => { i.value = defaultWeights()[i.dataset.w]; }); if (K.st) { rate(); draw(); } };
  $('#su').onclick = () => work(true);
  $('#sb').onclick = e => { const b = e.target.closest('[data-k]'); if (b) stockDialog(rows.find(x => x.id === b.dataset.k)); };
  if (K.st?.rows.length && K.key === q().toString()) { status(K.st); rate(); draw(); }
  work();
}
const SFMT = { cagr: p0, sharpe: nf, sortino: nf, mdd: p0, roe: p0, roic: p0, om: p0, nm: p0, fcfm: p0, epsG: v => sg(v, p0), ebitdaG: v => sg(v, p0), revG: v => sg(v, p0), cr: nf };
// ลิงก์ไปดูค่าจริงของ Jitta เฉพาะตลาดที่ตรวจแล้วว่าลิงก์ใช้ได้
const JITTA = { SET: 'bkk', NASDAQ: 'nasdaq', NYSE: 'nyse', TSE: 'tyo', HKEX: 'hkg', LSE: 'lon' };
const jittaLink = x => { const [ex, code] = x.id.split(':'), m = JITTA[ex]; return m ? `<a href="https://www.jitta.com/stock/${m}:${encodeURIComponent((ex === 'HKEX' ? code.padStart(4, '0') : code).toLowerCase())}" target="_blank" rel="noopener noreferrer">ดู Jitta Line จริง</a>` : ''; };
const fairNote = 'ราคาประเมิน = ราคาที่ถ้าซื้อทั้งบริษัท จะได้เงินคืนครบใน 10 ปี คิดจากกำไรและกระแสเงินสดอิสระย้อนหลังสูงสุด 10 ปี โดยปีล่าสุดใช้งบ 12 เดือนล่าสุดถ้ามี เว็บนี้คำนวณเองตามหลักเดียวกับ Jitta Line ไม่ใช่ค่าจริงของ Jitta จึงอาจต่างกันมาก และไม่ใช่ราคาเป้าหมาย บริษัทที่โตเร็วมักดูแพงเกินจริง ส่วนบริษัทที่กำไรพุ่งตามรอบธุรกิจอาจดูถูกเกินจริง';
const fairGap = g => g == null ? '–' : `<span class="${g < 0 ? 'up' : 'down'}">${g < 0 ? 'ต่ำกว่า' : 'สูงกว่า'} ${pc(Math.abs(g), 0)}</span>`;
const facHtml = l => !l?.some(v => v != null) ? '' : `<section class="fac"><h3>คุณภาพธุรกิจ 5 ด้าน <span class="small muted">เต็ม 100</span></h3>${FACTORS.map(([en, n, d], i) => { const v = l[i]; return `<div class="fr"><div><b>${en}</b><div class="small muted">${n}: ${d}</div></div>${v == null ? '<span class="muted">ข้อมูลไม่พอ</span>' : `<span class="sc"><span class="track"><i style="width:${v}%"></i></span><b>${v}</b></span>`}</div>`; }).join('')}<p class="small muted">เว็บนี้คำนวณเองจากงบการเงิน ไม่ใช่คะแนน Jitta Factors จริง และไม่นำไปรวมในคะแนนรวม</p></section>`;
// ภาพ 3D เดียวเล่าธุรกิจ พร้อมคำอธิบาย: ทำอะไร ลูกค้าคือใคร ได้เงินจากอะไร
const bizPic = x => { const b = BUSINESS[x.ind]; return !b ? '' : `<figure class="biz"><div class="bt">ธุรกิจ: ${b.name}</div><canvas id="b3" role="img" aria-label="ภาพสามมิติของธุรกิจ${b.name}"></canvas><div class="bs">${b.parts.map((p, i) => `<div><small>${['ทำอะไร', 'ลูกค้าคือใคร', 'ได้เงินจากอะไร'][i]}</small><b>${p.t}</b></div>`).join('')}</div><figcaption>ลากเพื่อหมุนดูรอบ ๆ ภาพจำลองของธุรกิจประเภทนี้ ไม่ใช่สถานที่จริงของ ${esc(x.code)} บริษัทอาจมีธุรกิจอื่นด้วย</figcaption></figure>`; };
const SCENE_CAM = { yaw: .42, pitch: .4, dist: 13.6, target: [0, .72, 0], range: 4.6, wide: 1.55, spin: .16, once: true };
function bizShow(x) { const c = $('#b3'); if (!c) return; try { new View(c, sceneMesh(x.ind), SCENE_CAM); } catch { c.remove(); } } // เครื่องที่แสดง 3D ไม่ได้ยังอ่านคำอธิบายได้
const bizText = v => v == null ? '–' : nf(v, 1) + ' / 10';
async function stockDialog(x) {
  if (!x) return;
  const r = x.r, tv = 'https://www.tradingview.com/symbols/' + encodeURIComponent(x.id.replace(':', '-')) + '/';
  const raw = k => k === 'nde' ? (x.nd != null && x.ebitda > 0 ? x.nd / x.ebitda : null) : ['cagr', 'sharpe', 'sortino', 'mdd'].includes(k) ? sval(x, k) ?? x.m?.[k] : x[k];
  const show = k => { const v = raw(k); if (['pe', 'peg'].includes(k)) return SCOLS.find(c => c[0] === k)[2](v, x); return (SFMT[k] || nf)(v); };
  const f = (n, v, d = '') => `<div><span title="${esc(d)}">${n}</span><b>${v}</b></div>`;
  dlg.className = '';
  dlg.innerHTML = `<div class="bar"><h2>${PLACES[x.c][0]} ${esc(x.code)}</h2><a href="${esc(tv)}" target="_blank" rel="noopener noreferrer">ดูใน TradingView</a>${jittaLink(x)}<button id="cl">ปิด</button></div>
    <p class="muted">${esc(x.name)}<br>${PLACES[x.c][1]} · ${SECTORS[x.sec] || ''}${x.ind ? ' · ' + esc(x.ind) : ''}<br>งบล่าสุดถึง ${x.fy ? th(new Date(x.fy * 1000).toISOString().slice(0, 10)) : '–'} ตัวเลขงบเป็น 12 เดือนล่าสุด หน่วยดอลลาร์สหรัฐ ($)${usdText() ? `<br><span id="fxr">อัตราแลกเปลี่ยน: ${[fxText(x.cur), usdText()].filter(Boolean).join(' · ')}</span>` : ''}</p>
    ${bizPic(x)}
    <h3>ผลตอบแทน</h3><div class="stats" id="sroi">${f('ROI 1 ปี', sg(sval(x, 'roi'), p0))}${f('ROIC', p0(x.roic))}${f('ROE', p0(x.roe))}${f('Dividend Yield', p0(x.dy))}</div>
    <p class="small muted" style="margin:6px 0 20px">ROI = ถือหุ้นนี้มา 1 ปีได้กำไรเท่าไร คิดเป็นบาท${x.m?.rough ? 'จากราคาอย่างเดียว ไม่รวมปันผล' : 'รวมปันผล'} · ROIC = กำไรต่อเงินลงทุนทั้งหมดของบริษัทรวมหนี้ · ROE = กำไรต่อเงินของผู้ถือหุ้น · Dividend Yield = ปันผลต่อปีเทียบราคา</p>
    ${x.weak ? '<p class="note">ค่าเงินของประเทศนี้อ่อนลงเกิน 15% ใน 1 ปี การเติบโตในสกุลท้องถิ่นจึงดูสูงเกินจริง ระบบไม่นำไปคิดคะแนน</p>' : ''}${x.m?.sharpe == null ? `<p class="note">${!x.m || x.m.rough ? 'ไม่มีราคาย้อนหลังที่เชื่อถือได้' : `ประวัติราคาไม่ถึง ${S.settings.years} ปี`} จึงไม่มีตัวชี้วัดความเสี่ยง ระบบใส่ค่ากลาง 50 ในหมวดผลตอบแทนแทน</p>` : ''}${x.eps > 0 && x.epsG > 1 ? '<p class="note">EPS โตเกิน 100% มักเป็นการฟื้นจากปีที่กำไรต่ำหรือมีกำไรพิเศษ P/E และ PEG อาจดูถูกเกินจริง ระบบไม่นำ PEG ไปคิดคะแนน</p>' : ''}
    <div class="stats" style="margin-bottom:20px"><div class="hero"><span>คะแนนรวมจาก 100</span><b>${r.total == null ? '–' : nf(r.total, 1)}</b></div>${f('Fundamental', nf(r.fund, 0), 'คะแนนจากงบการเงิน')}${f('คะแนนธุรกิจ', bizText(x.biz), 'คุณภาพธุรกิจจากงบย้อนหลัง เว็บนี้คำนวณเอง ไม่ใช่ Jitta Score จริง')}${f('Technical', techCell(r.tech.total, 0), 'คะแนนจากกราฟรายวัน')}${f('ก่อนหักกราฟ', nf(r.base, 1))}${f('หักเพราะกราฟ', r.cut > 0 ? `<span class="down">-${nf(r.cut, 1)}</span>` : '0')}${f('ราคา', `${nf(x.px)} ${esc(x.cur)}${inBaht(x.px, x.cur)}`)}${f('ราคาประเมิน', x.fair ? `${nf(x.fair)} ${esc(x.cur)}${inBaht(x.fair, x.cur)}` : 'ประเมินไม่ได้', fairNote)}${x.fair ? f('ราคาเทียบราคาประเมิน', fairGap(x.px / x.fair - 1)) : ''}${f('EPS', x.eps == null ? '–' : '$' + nf(x.eps))}${f('EBITDA', usd(x.ebitda))}${f('รายได้', usd(x.rev))}${f('กำไรสุทธิ', usd(x.ni))}${f('กระแสเงินสดอิสระ', usd(x.fcf))}${f('หนี้สุทธิ', usd(x.nd), 'ติดลบแปลว่าเงินสดมากกว่าหนี้')}${f('มูลค่าบริษัท', usd(x.cap))}${x.m?.warE != null ? f('ช่วงสู้รบ', sg(x.m.warE, p0), '28 ก.พ. ถึง 3 เม.ย. 2569') : ''}${x.m?.war != null ? f('ตั้งแต่สงครามเริ่ม', sg(x.m.war, p0), 'เป็นบาทรวมปันผล ตั้งแต่ก่อน 28 ก.พ. 2569') : ''}${f('P/S', nf(x.ps))}${f('อัตรากำไรขั้นต้น', p0(x.gm))}</div>
    ${facHtml(x.fac)}<div class="two">${GROUPS.map(g => `<div><h3>${g.n} <span class="muted small">${r.groups[g.k] == null ? 'ไม่คิดคะแนน' : nf(r.groups[g.k], 0) + ' คะแนน'}</span></h3><table><thead><tr><th>ตัวชี้วัด</th><th>ค่า</th><th>คะแนน</th></tr></thead><tbody>${g.items.map(([k, , n]) => `<tr><td>${n}</td><td>${show(k)}</td><td>${r.parts[k] == null ? '–' : nf(r.parts[k], 0)}</td></tr>`).join('')}</tbody></table></div>`).join('')}<div><h3>Technical <span class="muted small">${r.tech.total == null ? 'ข้อมูลไม่พอ' : nf(r.tech.total, 0) + ' คะแนน'}</span></h3><table><thead><tr><th>สัญญาณ</th><th>ค่า</th><th>ได้/เต็ม</th></tr></thead><tbody>${TECH.map(([n, m, , val], i) => { const v = val(x), p = r.tech.parts[i]; return `<tr><td>${n}</td><td>${v ? [v.n != null ? nf(v.n, 0) : '', v.pct != null ? sg(v.pct, p0) : '', v.text || ''].filter(Boolean).join(' ') : '–'}</td><td>${p == null ? '–' : `${nf(p, 0)}/${m}`}</td></tr>`; }).join('')}</tbody></table></div></div><div id="sg"></div>`;
  if (!dlg.open) dlg.showModal(); bizShow(x); $('#cl').onclick = () => dlg.close();
  const el = $('#sg');
  const vl = document.createElement('div'); el.before(vl);
  api('stock-value?id=' + encodeURIComponent(x.id)).then(({ p, fair, gr }) => {
    if (!vl.isConnected || !p?.length) return;
    const g = grahamOf(x), half = new Date(Date.parse(p.at(-1).d) - 182 * 864e5).toISOString().slice(0, 10), em = emaDays(p); // ไม่มีงบย้อนหลัง: Graham มีแค่ค่าปัจจุบัน จึงวาดเฉพาะครึ่งปีล่าสุด
    const at = smoothAt(fair), gl = gr?.length ? smoothAt(gr) : d => d >= half ? g : null, l = p.map((w, i) => ({ d: w.d, a: w.v, b: at(w.d), c: em[i], e: gl(w.d) }));
    const S4 = [['a', 'ราคาจริง', 'var(--c1)', x.px], ['b', 'คิดแบบ Jitta Line', 'var(--up)', x.fair, '7 5', 'คืนทุนใน 10 ปี เว็บนี้คำนวณเอง ไม่ใช่ค่าจริงของ Jitta'], ['c', 'EMA 100', 'var(--c2)', em.at(-1), '', 'แนวโน้มราคาเฉลี่ย 100 วันทำการ ไม่ใช่ราคาประเมิน คิดจากราคารายสัปดาห์ จึงต่างจากกราฟรายวันได้เล็กน้อย'], ['e', 'สูตร Graham', 'var(--c3)', g, '12 4 3 4', 'จากกำไรและมูลค่าทางบัญชีต่อหุ้น มักต่ำเกินจริงในหุ้นเทคโนโลยีและหุ้นโตเร็ว']];
    vl.innerHTML = `<h3 style="margin-top:22px">ราคาจริงเทียบราคาประเมิน (${esc(x.cur)})</h3><div id="svc"></div>
      <div class="scroll"><table><thead><tr><th>เส้น</th><th>ราคา</th><th>ราคาจริงเทียบเส้นนี้</th></tr></thead><tbody>${S4.map(([k, n, c, v, dash, d]) => `<tr><td><i class="key${dash ? ' dash' : ''}" style="--k:${c}"></i>${n}${d ? `<div class="small muted">${d}</div>` : ''}</td><td><b>${v ? nf(v) : 'ไม่มีข้อมูล'}</b></td><td>${!d ? '' : k === 'c' && v ? `<span class="${x.px < v ? 'down' : 'up'}">${x.px < v ? 'ต่ำกว่า' : 'สูงกว่า'} ${pc(Math.abs(x.px / v - 1), 0)}</span>` : fairGap(v ? x.px / v - 1 : null)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">${fairNote} เส้นประสีเขียวมีค่าจริงปีละ 1 จุดเมื่องบปีออก และอีก 1 จุดจากงบ 12 เดือนล่าสุด ระหว่างจุดลากโค้งเชื่อมให้ดูง่าย จึงไม่ใช่ค่าที่รู้ได้ในวันนั้น หลังงบล่าสุดใช้ค่าเดิม ${gr?.length ? 'เส้น Graham ลากโค้งแบบเดียวกันจากงบย้อนหลังราว 4 ปี ช่วงที่ขาดทุนคิดไม่ได้จึงเว้นว่าง' : 'หุ้นนี้ไม่มีงบย้อนหลังพอ เส้น Graham จึงเป็นค่าปัจจุบัน วาดเฉพาะ 6 เดือนล่าสุด'}</p>`;
    lineChart($('#svc'), l, S4.filter(([k]) => l.some(w => w[k] != null)).map(([k, n, c, v, dash]) => ({ k, n: `${n}${v ? ' ' + nf(v) : ''}`, c, dash })), { h: 280, fmt: (v, n = 0) => nf(v, Math.abs(v) < 10 ? 2 : n) });
  }).catch(() => {});
  try {
    const { s } = await api('stock-price?id=' + encodeURIComponent(x.id)); if (!el.isConnected || !s) return;
    const from = new Date(); from.setFullYear(from.getFullYear() - S.settings.years); const w = s.filter(p => p.d >= from.toISOString().slice(0, 10)); if (w.length < 2) return;
    el.innerHTML = '<h3 style="margin-top:22px">เงิน 100 บาทเติบโตอย่างไร (รวมปันผล คิดเป็นบาท)</h3><div id="sgc"></div>';
    const at = s.length - w.length, ma = i => i < 39 ? null : s.slice(i - 39, i + 1).reduce((t, p) => t + p.v, 0) / 40 / w[0].v * 100;
    lineChart($('#sgc'), w.map((p, i) => ({ d: p.d, a: p.v / w[0].v * 100, b: ma(at + i) })), [{ k: 'a', n: x.code, c: 'var(--c1)' }, { k: 'b', n: 'ค่าเฉลี่ย 40 สัปดาห์', c: 'var(--c2)' }]);
  } catch { /* ไม่มีกราฟก็ดูงบได้ */ }
}

/* ---------- เกณฑ์ ---------- */
function viewCriteria() {
  run++;
  const c = criteria(), num = (v, a) => `<input type="number" step="any" value="${v}" ${a}>`;
  main.innerHTML = `<section><div class="bar"><h2>น้ำหนักและช่วงคะแนน</h2><button id="rs">กลับค่าเริ่มต้น</button></div>
    <p class="muted">${SNAP ? 'น้ำหนักเป็นค่าเริ่มต้นของเว็บนี้ การแก้มีผลเฉพาะเครื่องคุณ' : 'น้ำหนักมาจากตารางของคุณ'} ส่วนค่าที่ได้ 0 และ 100 คะแนนเป็นค่าที่ผู้พัฒนาตั้งไว้ให้ ระหว่างสองค่านี้คิดเป็นเส้นตรง ปรับได้ตามที่เห็นเหมาะ</p>
    <div class="scroll"><table><thead><tr><th>ตัวชี้วัด</th><th>น้ำหนัก (%)</th><th>ได้ 0 คะแนนที่</th><th>ได้ 100 คะแนนที่</th></tr></thead><tbody>
    ${c.map(x => `<tr data-k="${x.k}"><td>${esc(x.n)}${x.pct ? ' <span class="small muted">หน่วย %</span>' : ''}</td><td>${num(x.w, `min="0" name="w" aria-label="น้ำหนัก ${esc(x.n)}"`)}</td><td>${num(x.lo, `name="lo" aria-label="0 คะแนน ${esc(x.n)}"`)}</td><td>${num(x.hi, `name="hi" aria-label="100 คะแนน ${esc(x.n)}"`)}</td></tr>`).join('')}
    <tr><td><b>รวม</b></td><td id="ws"></td><td></td><td></td></tr></tbody></table></div><p class="err" id="ce" role="alert"></p></section>
    <section><h3>ค่าที่ใช้คำนวณ</h3><div class="bar"><label class="inline">ผลตอบแทนไร้ความเสี่ยงต่อปี (%) ${num(+(S.settings.rf * 100).toFixed(4), `id="rf" min="0" max="49" style="width:90px" ${SNAP ? 'disabled' : ''}`)}</label><label class="inline">Beta เป้าหมาย ${num(S.settings.betaTarget, 'id="bt" style="width:90px"')}</label></div>
    <p class="small muted">${SNAP ? '1.5% เป็นค่าสมมติและแก้ในหน้านี้ไม่ได้' : '1.5% เป็นค่าสมมติ ควรแก้ให้ใกล้กับผลตอบแทนพันธบัตรระยะสั้นปัจจุบัน'} เพราะมีผลต่อ Sharpe, Sortino, Treynor และ Alpha</p></section>`;
  const total = () => { const s = $$('[name=w]').reduce((a, i) => a + Number(i.value), 0); $('#ws').innerHTML = `<b>${nf(s, 0)}%</b>${Math.abs(s - 100) > .01 ? '<div class="small muted">ระบบจะเฉลี่ยให้เป็น 100</div>' : ''}`; return s; };
  total();
  main.onchange = () => {
    if (location.hash !== '#criteria') return;
    const o = {}; let bad = '';
    $$('tr[data-k]').forEach(r => { const g = n => $(`[name=${n}]`, r).value, v = { w: +g('w'), lo: +g('lo'), hi: +g('hi') }; if (g('w') === '' || g('lo') === '' || g('hi') === '' || v.w < 0) bad = 'กรอกตัวเลขให้ครบ และน้ำหนักต้องไม่ติดลบ'; if (v.lo === v.hi) bad = 'ค่าที่ได้ 0 และ 100 คะแนนต้องไม่เท่ากัน'; o[r.dataset.k] = v; });
    const rf = Number($('#rf').value) / 100, bt = Number($('#bt').value);
    if (!(total() > 0)) bad = 'น้ำหนักรวมต้องมากกว่า 0'; if (!(rf >= 0 && rf < .5)) bad = 'ผลตอบแทนไร้ความเสี่ยงต้องอยู่ระหว่าง 0 ถึง 49%';
    $('#ce').textContent = bad ? 'ยังไม่บันทึก: ' + bad : ''; if (bad) return;
    Object.assign(S.settings, { criteria: o, rf, betaTarget: bt }); save();
  };
  $('#rs').onclick = async () => { Object.assign(S.settings, { criteria: null, rf: DEF.rf, betaTarget: 1 }); await save(); viewCriteria(); };
}

/* ---------- เริ่มทำงาน ---------- */
function route() {
  zoomed = ''; tip.hidden = true;
  const h = location.hash || '#portfolio';
  $$('#nav a').forEach(a => { const on = a.getAttribute('href') === h; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  ({ '#rank': () => viewRank(), '#rank-war': () => viewRank(RW), '#stocks': () => viewStocks(), '#stocks-war': () => viewStocks(KW), '#criteria': viewCriteria }[h] || viewPortfolio)();
}
// กดนอกหน้าต่างเพื่อปิด ต้องเริ่มกดจากข้างนอกด้วย (กันปิดตอนลากเลือกข้อความ) และไม่ปิดฟอร์มที่กำลังกรอก
const outside = e => { const r = dlg.getBoundingClientRect(); return e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
let downOut = false;
dlg.addEventListener('pointerdown', e => { downOut = outside(e); });
dlg.addEventListener('click', e => { if (downOut && outside(e) && !$('form', dlg)) dlg.close(); downOut = false; });
dlg.addEventListener('close', () => { tip.hidden = true; });
document.addEventListener('click', e => { const b = e.target.closest('[data-f],[data-same]'); if (b) b.dataset.f ? fundDialog(b.dataset.f) : dupDialog(b.dataset.same); });
try {
  const [c, p] = await Promise.all([api('catalog'), api('portfolio')]);
  cat = c; byId = new Map(c.funds.map(f => [f.id, f])); S = { txs: p.txs, settings: { ...DEF, ...p.settings } };
  if (!SNAP) stars = await Promise.race([api('stars').catch(() => ({})), new Promise(r => setTimeout(r, 5000, {}))]); // ช้าหรือล่มก็เปิดเว็บต่อได้
  dups = await Promise.race([api('dups').catch(() => ({})), new Promise(r => setTimeout(r, 5000, {}))]);
  $('#years').value = S.settings.years; $('#years').onchange = e => { S.settings.years = Number(e.target.value); save(); route(); };
  addEventListener('hashchange', route); route();
} catch (e) { main.innerHTML = `<section><h2>เปิดข้อมูลไม่ได้</h2><p>${esc(e.message)}</p><p class="muted">ตรวจอินเทอร์เน็ต แล้วโหลดหน้านี้ใหม่</p></section>`; }

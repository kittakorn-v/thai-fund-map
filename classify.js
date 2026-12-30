// จัดประเภทและหาประเทศหลักของกอง ใช้ร่วมกันทั้งเซิร์ฟเวอร์และหน้าเว็บ
export const MISC = 'LC00002499';
// ดูจากชื่อย่อและชื่อเต็ม เพราะต้นทางไม่ได้แยกประเภทไว้
export const taxOf = f => { const t = f.code + ' ' + f.name; return /RMF|เพื่อการเลี้ยงชีพ/i.test(t) ? 'rmf' : /THAI ?ESG|ไทยเพื่อความยั่งยืน/i.test(t) ? 'esg' : /SSF|เพื่อการออม/i.test(t) ? 'ssf' : 'gen'; };
export const special = f => /PVD|สำรองเลี้ยงชีพ|ผู้ลงทุนสถาบัน|ผู้ลงทุนกลุ่ม|ห้ามขาย/i.test(f.code + f.name) || /-(I|P)$|\((I|P)\)$/.test(f.code);
// ชื่อกองหลัก ตัดชนิดหน่วยลงทุนออก เพื่อไม่ให้กองเดียวกันถูกเลือกซ้ำ
export const baseName = f => f.name.replace(/\s*[-–(]?\s*(หน่วยลงทุน\s*)?(ชนิด|หน่วยลงทุน).*$/, '').replace(/[-–](สะสมมูลค่า|ปันผล|จ่ายเงินปันผล|รับซื้อคืน.*|ผู้ลงทุน.*)$/, '').replace(/[\s\-–(]+[A-Z]\)?\s*$/, '').replace(/\s*(สะสมมูลค่า|ปันผล)\s*\d*\s*$/, '').replace(/[\s\-–()]+/g, '').toLowerCase();

export const PLACES = {
  TH: ['🇹🇭', 'ไทย'], US: ['🇺🇸', 'สหรัฐฯ'], CN: ['🇨🇳', 'จีน'], JP: ['🇯🇵', 'ญี่ปุ่น'], IN: ['🇮🇳', 'อินเดีย'], VN: ['🇻🇳', 'เวียดนาม'],
  KR: ['🇰🇷', 'เกาหลีใต้'], TW: ['🇹🇼', 'ไต้หวัน'], DE: ['🇩🇪', 'เยอรมนี'], GB: ['🇬🇧', 'สหราชอาณาจักร'], CA: ['🇨🇦', 'แคนาดา'], AU: ['🇦🇺', 'ออสเตรเลีย'],
  HK: ['🇭🇰', 'ฮ่องกง'], FR: ['🇫🇷', 'ฝรั่งเศส'], CH: ['🇨🇭', 'สวิตเซอร์แลนด์'], IT: ['🇮🇹', 'อิตาลี'], ES: ['🇪🇸', 'สเปน'], NL: ['🇳🇱', 'เนเธอร์แลนด์'], SE: ['🇸🇪', 'สวีเดน'], NO: ['🇳🇴', 'นอร์เวย์'], DK: ['🇩🇰', 'เดนมาร์ก'], FI: ['🇫🇮', 'ฟินแลนด์'], BE: ['🇧🇪', 'เบลเยียม'], MY: ['🇲🇾', 'มาเลเซีย'], PH: ['🇵🇭', 'ฟิลิปปินส์'], AT: ['🇦🇹', 'ออสเตรีย'], PT: ['🇵🇹', 'โปรตุเกส'], IE: ['🇮🇪', 'ไอร์แลนด์'], PL: ['🇵🇱', 'โปแลนด์'], GR: ['🇬🇷', 'กรีซ'], CZ: ['🇨🇿', 'เช็ก'], HU: ['🇭🇺', 'ฮังการี'], RO: ['🇷🇴', 'โรมาเนีย'], IS: ['🇮🇸', 'ไอซ์แลนด์'], TR: ['🇹🇷', 'ตุรกี'], IL: ['🇮🇱', 'อิสราเอล'], SA: ['🇸🇦', 'ซาอุดีอาระเบีย'], AE: ['🇦🇪', 'สหรัฐอาหรับเอมิเรตส์'], QA: ['🇶🇦', 'กาตาร์'], KW: ['🇰🇼', 'คูเวต'], EG: ['🇪🇬', 'อียิปต์'], ZA: ['🇿🇦', 'แอฟริกาใต้'], NG: ['🇳🇬', 'ไนจีเรีย'], MA: ['🇲🇦', 'โมร็อกโก'], KE: ['🇰🇪', 'เคนยา'], PK: ['🇵🇰', 'ปากีสถาน'], BD: ['🇧🇩', 'บังกลาเทศ'], LK: ['🇱🇰', 'ศรีลังกา'], MX: ['🇲🇽', 'เม็กซิโก'], AR: ['🇦🇷', 'อาร์เจนตินา'], CL: ['🇨🇱', 'ชิลี'], CO: ['🇨🇴', 'โคลอมเบีย'], PE: ['🇵🇪', 'เปรู'], NZ: ['🇳🇿', 'นิวซีแลนด์'],
  BR: ['🇧🇷', 'บราซิล'], ID: ['🇮🇩', 'อินโดนีเซีย'], SG: ['🇸🇬', 'สิงคโปร์'], EU: ['🇪🇺', 'ยุโรป'],
  ASEAN: ['🌏', 'อาเซียน'], ASIAE: ['🌏', 'เอเชียเกิดใหม่'], ASIAD: ['🌏', 'เอเชียพัฒนาแล้ว'], ASIA: ['🌏', 'เอเชีย'], LATAM: ['🌎', 'ลาตินอเมริกา'],
  MEA: ['🌍', 'ตะวันออกกลาง / แอฟริกา'], EM: ['🌐', 'ตลาดเกิดใหม่'], WORLD: ['🌐', 'ทั่วโลก'], GOLD: ['🪙', 'ทองคำ / โลหะ'], OIL: ['🛢️', 'น้ำมัน'], NA: ['❔', 'ไม่ทราบ'],
};
const REGION = { 'United States': 'US', Japan: 'JP', 'United Kingdom': 'GB', Canada: 'CA', Australasia: 'AU', Eurozone: 'EU', 'Europe - ex Euro': 'EU', 'Europe - Emerging': 'EU',
  'Asia - Emerging': 'ASIAE', 'Asia - Developed': 'ASIAD', 'Latin America': 'LATAM', 'Middle East': 'MEA', Africa: 'MEA', 'Middle East / Africa': 'MEA' };
const NAMES = [
  ['VN', /เวียดนาม|VIET/i], ['IN', /อินเดีย(?!น)|INDIA(?!N OCEAN)/i], ['KR', /เกาหลี|KOREA/i], ['TW', /ไต้หวัน|TAIWAN/i], ['JP', /ญี่ปุ่น|เจแปน|นิปปอน|JAPAN|NIKKEI|TOPIX/i],
  ['CN', /จีน|ไชน่า|CHINA|CSI ?300|HANG ?SENG|STAR ?50/i], ['DE', /เยอรมัน|GERMAN/i], ['ID', /อินโดนีเซีย|INDONESIA/i], ['BR', /บราซิล|BRAZIL/i],
  ['LATAM', /ลาตินอเมริกา|LATAM/i], ['EU', /ยุโรป|ยูโรเปี้?ยน|EUROPE/i], ['US', /ยูเอส(?!ดี)|สหรัฐ|อเมริกา|S&P ?500|NASDAQ|NDQ|\bUS\b|U\.S\./i], ['ASEAN', /อาเซียน|ASEAN/i],
];
const BYCAT = Object.fromEntries(Object.entries({
  TH: '2660 2469 2470 2468 2494 2483 2482 2478 2479 2480 2481 2704', US: '2471', JP: '2472', EU: '2473', CN: '2474 3269', IN: '2633', VN: '2703', ASEAN: '2634', GOLD: '2497', OIL: '2496',
}).flatMap(([p, s]) => s.split(' ').map(c => ['LC0000' + c, p])));
const BROAD = { LC00002477: 'ASIA', LC00002476: 'EM', LC00002485: 'EM', LC00002487: 'WORLD', LC00002486: 'WORLD', LC00002688: 'WORLD', LC00002475: 'WORLD', LC00003273: 'WORLD' };

// คืน { p: รหัส, pct: สัดส่วนจริงถ้ามี, src: 'cat' | 'name' | 'port' | 'guess' }
export function placeOf(f, regions) {
  const sum = {};
  for (const r of regions || []) { const k = REGION[r.name]; if (k) sum[k] = (sum[k] || 0) + r.percent; }
  const pct = k => sum[k] > 0 ? Math.min(100, sum[k]) : null;
  const c = BYCAT[f.cat];
  if (c) return { p: c, pct: ['US', 'JP', 'EU'].includes(c) ? pct(c) : null, src: 'cat' };
  const text = `${f.code} ${f.name}`.replace(/(EX|เอ็กซ์|ไม่รวม|ยกเว้น|นอกเหนือ)[\s-]*(CHINA|JAPAN|ไชน่า|จีน|ญี่ปุ่น|เจแปน)/gi, '');
  const hits = NAMES.filter(([, re]) => re.test(text)), n = hits[0];
  // ชื่อระบุหลายประเทศ (เช่น จีน+อินเดีย) ไม่เดาว่าเป็นประเทศเดียว
  if (hits.length === 1) return { p: n[0], pct: ['US', 'JP', 'EU'].includes(n[0]) ? pct(n[0]) : null, src: 'name' };
  // กองตราสารหนี้: ต้นทางรายงานภูมิภาคเฉพาะส่วนที่เป็นหุ้น ซึ่งไม่ใช่พอร์ตหลัก
  if (/^LC0000(2485|2486|2487|2688)$/.test(f.cat)) return { p: BROAD[f.cat], pct: null, src: 'cat' };
  const top = Object.entries(sum).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 20) {
    // กองผสม/อสังหาฯ ในประเทศ ต้นทางรายงานหุ้นไทยรวมอยู่ใน "เอเชียเกิดใหม่"
    if (top[0] === 'ASIAE' && /^LC0000(2488|2489|2490|2658|2689|2499)$/.test(f.cat)) return { p: 'TH', pct: null, src: 'guess' };
    return { p: top[0], pct: Math.min(100, top[1]), src: 'port' };
  }
  return { p: BROAD[f.cat] || 'NA', pct: null, src: 'cat' };
}

// ทวีปของแต่ละประเทศ/ภูมิภาค กลุ่มท้ายไม่ผูกกับทวีปใดทวีปหนึ่ง
export const ZONES = [
  ['เอเชีย', 'TH CN JP IN VN KR TW ID SG HK MY PH PK BD LK ASEAN ASIAE ASIAD ASIA'], ['อเมริกาเหนือ', 'US CA MX'], ['ยุโรป', 'EU DE GB FR CH IT ES NL SE NO DK FI BE AT PT IE PL GR CZ HU RO IS'], ['อเมริกาใต้ / ลาตินอเมริกา', 'BR AR CL CO PE LATAM'],
  ['โอเชียเนีย', 'AU NZ'], ['ตะวันออกกลาง / แอฟริกา', 'TR IL SA AE QA KW EG ZA NG MA KE MEA'], ['หลายทวีป (ทั่วโลก / ตลาดเกิดใหม่)', 'WORLD EM', 1], ['ทองคำ โลหะ และน้ำมัน', 'GOLD OIL', 1], ['ไม่ทราบ', 'NA', 1],
].map(([name, s, other]) => ({ name, places: s.split(' '), other: !!other }));
// weights: Map รหัสประเทศ -> น้ำหนัก คืนทวีปเรียงมากไปน้อย ตามด้วยกลุ่มที่ไม่ผูกกับทวีป สัดส่วนคิดจากยอดรวมทั้งหมด
export function zoneShare(weights) {
  const total = [...weights.values()].reduce((a, b) => a + b, 0);
  if (!(total > 0)) return [];
  return ZONES.map(z => {
    const parts = z.places.filter(p => weights.get(p) > 0).map(p => ({ p, w: weights.get(p), pct: weights.get(p) / total })).sort((a, b) => b.w - a.w), w = parts.reduce((s, x) => s + x.w, 0);
    return { name: z.name, other: z.other, parts, w, pct: w / total };
  }).filter(z => z.w > 0).sort((a, b) => a.other - b.other || b.w - a.w);
}

// แตกกองตามสัดส่วนภูมิภาคจริง คืน [[รหัส, สัดส่วน 0-1]] มากไปน้อย กองที่ไม่ได้ระบุประเทศจากพอร์ตจริงนับเป็นที่เดียว
export function splitOf(f, regions) {
  const main = placeOf(f, regions); if (main.src !== 'port') return [[main.p, 1]];
  const sum = {}; for (const r of regions) { const k = REGION[r.name]; if (k && r.percent > 0) sum[k] = (sum[k] || 0) + r.percent; }
  const t = Object.values(sum).reduce((a, b) => a + b, 0);
  return Object.entries(sum).map(([k, v]) => [k, v / t]).sort((a, b) => b[1] - a[1]);
}

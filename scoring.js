// น้ำหนักตามตารางของผู้ใช้ ส่วน lo/hi (ค่าที่ได้ 0 และ 100 คะแนน) เป็นค่าเริ่มต้นที่แก้ได้ในหน้า "เกณฑ์"
export const CRITERIA = [
  { k: 'cagr35', n: 'CAGR 3Y / 5Y', w: 15, lo: 0, hi: 15, pct: 1 },
  { k: 'sharpe', n: 'Sharpe Ratio', w: 15, lo: 0, hi: 1.5 },
  { k: 'sortino', n: 'Sortino Ratio', w: 15, lo: 0, hi: 2 },
  { k: 'calmar', n: 'Calmar Ratio', w: 10, lo: 0, hi: 1.5 },
  { k: 'mdd', n: 'Maximum Drawdown', w: 10, lo: -50, hi: -5, pct: 1 },
  { k: 'alpha', n: 'Alpha', w: 10, lo: -5, hi: 5, pct: 1 },
  { k: 'ir', n: 'Information Ratio', w: 5, lo: -0.5, hi: 1 },
  { k: 'downCapture', n: 'Downside Capture', w: 5, lo: 130, hi: 70, pct: 1 },
  { k: 'sd', n: 'Standard Deviation', w: 5, lo: 30, hi: 3, pct: 1 },
  { k: 'betaGap', n: 'Beta (ห่างจากเป้าหมาย)', w: 3, lo: 0.5, hi: 0 },
  { k: 'te', n: 'Tracking Error', w: 2, lo: 15, hi: 1, pct: 1 },
  { k: 'ter', n: 'Expense Ratio', w: 5, lo: 2.5, hi: 0.2, pct: 1 },
];
export function score(m, criteria = CRITERIA, betaTarget = 1) {
  const c35 = [m.cagr3, m.cagr5].filter(x => x != null);
  const val = {
    ...m,
    cagr35: c35.length ? c35.reduce((a, b) => a + b) / c35.length : null,
    betaGap: m.beta == null ? null : Math.abs(m.beta - betaTarget),
  };
  let sum = 0, have = 0, all = 0;
  const parts = criteria.map(c => {
    all += c.w;
    let v = val[c.k];
    if (v == null || !Number.isFinite(v)) return { ...c, v: null, s: null };
    if (c.pct) v *= 100;
    const s = Math.max(0, Math.min(1, (v - c.lo) / (c.hi - c.lo))) * 100;
    sum += s * c.w; have += c.w;
    return { ...c, v, s };
  });
  const coverage = all ? have / all : 0;
  // ข้อมูลไม่ครบ: เฉลี่ยจากน้ำหนักที่มี แต่ถ้ามีไม่ถึง 60% หรือประวัติสั้นกว่าช่วงที่เลือก หรือ NAV กระโดดผิดปกติ จะไม่ให้คะแนน
  return { total: m.short || m.jump || coverage < 0.6 ? null : sum / have, coverage, parts };
}

// ตัววาด 3D ขนาดเล็กด้วย WebGL2 ไม่ใช้ไลบรารี: แสงอาทิตย์ เงานุ่ม ลากเพื่อหมุน ใช้ทั้งฉากธุรกิจและลูกโลก
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, t, u = [0, 1, 0]) => { const z = norm(e.map((v, i) => v - t[i])), x = norm(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
const ortho = (s, n, f) => [1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
const move = (x, y, z, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) => {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  const X = [1, 0, 0, 0, 0, a, b, 0, 0, -b, a, 0, 0, 0, 0, 1], Y = [c, 0, -d, 0, 0, 1, 0, 0, d, 0, c, 0, 0, 0, 0, 1], Z = [e, f, 0, 0, -f, e, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const o = mul(mul(Y, X), Z).map((v, i) => i < 12 && i % 4 < 3 ? v * s : v); o[12] = x; o[13] = y; o[14] = z; return o;
};
const hex = new Map(), rgb = c => { if (!hex.has(c)) { const h = c.replace('*', '').slice(1), n = h.length === 3 ? [...h].map(x => x + x) : h.match(/../g); hex.set(c, [...n.map(x => (parseInt(x, 16) / 255) ** 2.2), c.endsWith('*') ? 1 : 0]); } return hex.get(c); };

export class Mesh {
  constructor() { this.v = []; this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  at(x, y, z, o, fn) { const k = this.m; this.m = mul(k, move(x, y, z, o)); fn(this); this.m = k; return this; }
  p([x, y, z], [a, b, c], col) { const m = this.m, n = norm([m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c]); this.v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], ...n, ...col); }
  f(a, b, c, na, nb, nc, col) { // เรียงทิศหน้าให้ถูกเสมอโดยเทียบกับเส้นตั้งฉาก
    const n = cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])), k = dot(n, na) + dot(n, nb) + dot(n, nc) < 0; this.p(a, na, col); this.p(k ? c : b, k ? nc : nb, col); this.p(k ? b : c, k ? nb : nc, col);
  }
  q(a, b, c, d, na, nb, nc, nd, col) { this.f(a, b, c, na, nb, nc, col); this.f(a, c, d, na, nc, nd, col); }
  // กล่องขอบมน x,z คือกึ่งกลาง y คือฐาน
  b(x, y, z, w, h, d, c, e = .035) {
    const col = rgb(c), H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z]; e = Math.min(e, ...H.map(v => v * .6));
    const P = (s, ax) => s.map((v, i) => C[i] + v * (i === ax ? H[i] : H[i] - e)), N = (s, ax) => [0, 1, 2].map(i => i === ax ? s[i] : 0), S = [-1, 1];
    for (let a = 0; a < 3; a++) for (const s of S) { const u = (a + 1) % 3, w2 = (a + 2) % 3, k = (i, j) => { const t = []; t[a] = s; t[u] = i; t[w2] = j; return t; }, n = N(k(1, 1), a); this.q(P(k(-1, -1), a), P(k(1, -1), a), P(k(1, 1), a), P(k(-1, 1), a), n, n, n, n, col); }
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, t = (a + 2) % 3; for (const i of S) for (const j of S) { const k = s => { const r = []; r[a] = s; r[u] = i; r[t] = j; return r; }, A = k(-1), B = k(1); this.q(P(A, u), P(B, u), P(B, t), P(A, t), N(A, u), N(B, u), N(B, t), N(A, t), col); } }
    for (const i of S) for (const j of S) for (const k of S) { const s = [i, j, k]; this.f(P(s, 0), P(s, 1), P(s, 2), N(s, 0), N(s, 1), N(s, 2), col); }
    return this;
  }
  // หมุนเส้นรอบแกนตั้ง pr = [[รัศมี, สูง], ...] sm = ผิวโค้งต่อเนื่อง
  l(x, y, z, pr, c, n = 26, sm = false) {
    const col = rgb(c), sn = pr.slice(1).map((p, i) => norm([p[1] - pr[i][1], pr[i][0] - p[0], 0])), at = (i, k) => sm ? norm([0, 1, 2].map(j => (sn[Math.max(0, i + k - 1)][j] + sn[Math.min(sn.length - 1, i + k)][j]))) : sn[i];
    for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < n; j++) {
      const A = j / n * 2 * Math.PI, B = (j + 1) / n * 2 * Math.PI, V = ([r, h], a) => [x + r * Math.cos(a), y + h, z + r * Math.sin(a)], M = (v, a) => [v[0] * Math.cos(a), v[1], v[0] * Math.sin(a)], n0 = at(i, 0), n1 = at(i, 1);
      if (pr[i][0] > 1e-6) this.f(V(pr[i], A), V(pr[i], B), V(pr[i + 1], B), M(n0, A), M(n0, B), M(n1, B), col); if (pr[i + 1][0] > 1e-6) this.f(V(pr[i], A), V(pr[i + 1], B), V(pr[i + 1], A), M(n0, A), M(n1, B), M(n1, A), col);
    } return this;
  }
  c(x, y, z, r, h, c, r2 = r, n = 26) { const e = Math.min(.03, r * .3, h * .3); return this.l(x, y, z, [[0, 0], [Math.max(0, r - e), 0], [r, e], [r2, h - e], [Math.max(0, r2 - e), h], [0, h]], c, n); }
  s(x, y, z, r, c, sy = 1, n = 22) { return this.l(x, y, z, Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + i / 12 * Math.PI; return [i % 12 ? r * Math.cos(a) : 0, r * sy * Math.sin(a)]; }), c, n, true); }
  // แท่งกลมจากจุด a ไปจุด b
  r(a, b, r, c, r2 = r, n = 12) { const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), y = norm(d), x = norm(cross(Math.abs(y[1]) > .95 ? [1, 0, 0] : [0, 1, 0], y)), z = cross(x, y), k = this.m; this.m = mul(k, [...x, 0, ...y, 0, ...z, 0, ...a, 1]); this.c(0, 0, 0, r, L, c, r2, n); this.m = k; return this; }
  path(p, r, c) { for (let i = 1; i < p.length; i++) this.r(p[i - 1], p[i], r, c, r, 10); return this; }
  // รูปหลายเหลี่ยมนูน ดันให้หนา d ตามแกน z
  e(x, y, z, pts, d, c) { const col = rgb(c), V = (p, s) => [x + p[0], y + p[1], z + s * d / 2], F = [0, 0, 1], K = [0, 0, -1]; for (let i = 1; i < pts.length - 1; i++) { this.f(V(pts[0], 1), V(pts[i], 1), V(pts[i + 1], 1), F, F, F, col); this.f(V(pts[0], -1), V(pts[i], -1), V(pts[i + 1], -1), K, K, K, col); }
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; let n = norm([q[1] - p[1], p[0] - q[0], 0]); if (n[0] * ((p[0] + q[0]) / 2 - cx) + n[1] * ((p[1] + q[1]) / 2 - cy) < 0) n = n.map(v => -v); this.q(V(p, 1), V(q, 1), V(q, -1), V(p, -1), n, n, n, n, col); }); return this; }
  // ห่วง แกนหมุนตามแกน z
  t(x, y, z, R, r, c, n = 28, k = 12) { const col = rgb(c), V = (i, j) => { const a = i / n * 2 * Math.PI, b = j / k * 2 * Math.PI, N = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; return [[x + R * Math.cos(a) + r * N[0], y + R * Math.sin(a) + r * N[1], z + r * N[2]], N]; }; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const [a, A] = V(i, j), [b, B] = V(i + 1, j), [d, D] = V(i + 1, j + 1), [e, E] = V(i, j + 1); this.q(a, b, d, e, A, B, D, E, col); } return this; }
}

const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 V,L;out vec3 P,N;out vec4 C;out vec3 S;void main(){P=p;N=n;C=c;vec4 s=L*vec4(p+n*.02,1.);S=s.xyz*.5+.5;gl_Position=V*vec4(p,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N;in vec4 C;in vec3 S;uniform vec3 E,D;uniform sampler2DShadow T;uniform float G;out vec4 o;
void main(){vec3 n=normalize(N),v=normalize(E-P),h=normalize(D+v);float d=max(dot(n,D),0.),k=0.;
for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)k+=texture(T,vec3(S.xy+vec2(x,y)*1.3/2048.,S.z-.0012));k/=25.;
vec3 a=mix(vec3(.30,.27,.28),vec3(.62,.72,.88),n.y*.5+.5)*(G>.5?1.:mix(.72,1.,clamp(P.y*1.6+.25,0.,1.)));
vec3 q=C.rgb*(a*.75+vec3(1.,.93,.82)*d*k*1.75)+vec3(1.)*pow(max(dot(n,h),0.),48.)*.22*k+vec3(.5,.65,.9)*pow(1.-max(dot(n,v),0.),4.)*.16;
q=mix(q,C.rgb*1.5,C.a);q=(q*(2.51*q+.03))/(q*(2.43*q+.59)+.14);o=vec4(pow(clamp(q,0.,1.),vec3(1./2.2)),1.);}`;
const SV = `#version 300 es
layout(location=0) in vec3 p;uniform mat4 L;void main(){gl_Position=L*vec4(p,1.);}`, SF = `#version 300 es
precision mediump float;void main(){}`;

// cam: yaw, pitch (เรเดียน), dist, target | range: ขอบเขตเงา | spin: หมุนเองช้า ๆ | drag, wheel | onframe(project) เรียกหลังวาด ใช้วางป้าย
export class View {
  constructor(canvas, mesh, o = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: !!o.keep }); if (!gl) throw new Error('เบราว์เซอร์นี้แสดง 3D ไม่ได้');
    Object.assign(this, { canvas, o, yaw: o.yaw ?? .6, pitch: o.pitch ?? .5, dist: o.dist ?? 11, target: o.target || [0, .8, 0], busy: false, dead: false });
    const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
    this.pr = make(VS, FS); this.ps = make(SV, SF); this.u = Object.fromEntries(['V', 'L', 'E', 'D', 'T', 'G'].map(k => [k, gl.getUniformLocation(this.pr, k)])); this.us = gl.getUniformLocation(this.ps, 'L');
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, off); });
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.set(mesh); if (o.still) { this.draw(); return; }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let from = null, last = 0, touched = false; const fingers = new Map();
    canvas.style.touchAction = o.wheel ? 'none' : 'pan-y'; canvas.style.cursor = 'grab';
    canvas.onpointerdown = e => { fingers.set(e.pointerId, e); from = { x: e.clientX, y: e.clientY }; touched = true; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; this.goal = null; };
    canvas.onpointermove = e => { if (!from) return; if (fingers.size === 2 && o.wheel) { const [a, b] = [...fingers.values()], g = () => { const [p, q] = [...fingers.values()]; return Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); }, was = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); fingers.set(e.pointerId, e); this.zoom(was / (g() || 1)); return; } const k = .006 * (o.slow ? this.dist / o.dist : 1); this.yaw -= (e.clientX - from.x) * k; this.pitch = Math.max(o.low ?? .08, Math.min(o.high ?? 1.35, this.pitch + (e.clientY - from.y) * k)); from = { x: e.clientX, y: e.clientY }; this.ask(); };
    canvas.onpointerup = canvas.onpointercancel = e => { fingers.delete(e.pointerId); from = null; canvas.style.cursor = 'grab'; };
    if (o.wheel) canvas.addEventListener('wheel', e => { e.preventDefault(); touched = true; this.zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
    canvas.tabIndex = 0; canvas.onkeydown = e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (!k) return; e.preventDefault(); touched = true; this.yaw += k[0]; this.pitch = Math.max(o.low ?? .08, Math.min(o.high ?? 1.35, this.pitch + k[1])); this.ask(); };
    this.ro = new ResizeObserver(() => this.ask()); this.ro.observe(canvas);
    const loop = now => { if (this.dead) return; if (!canvas.isConnected) return this.free(); const dt = Math.min(.05, (now - last) / 1000); last = now; if (this.goal) { const g = this.goal, k = calm ? 1 : 1 - Math.exp(-dt * 5); let y = (g.yaw - this.yaw) % (2 * Math.PI); if (y > Math.PI) y -= 2 * Math.PI; if (y < -Math.PI) y += 2 * Math.PI; this.yaw += y * k; this.pitch += (g.pitch - this.pitch) * k; this.dist += (g.dist - this.dist) * k; if (Math.abs(y) + Math.abs(g.pitch - this.pitch) + Math.abs(g.dist - this.dist) < .004) this.goal = null; this.dirty = true; } else if (o.spin && !calm && !from && !(touched && o.once)) { this.yaw += o.spin * dt; this.dirty = true; } if (this.dirty) { this.dirty = false; this.draw(); } requestAnimationFrame(loop); };
    this.dirty = true; requestAnimationFrame(loop);
  }
  zoom(k) { this.goal = null; this.dist = Math.max(this.o.near ?? 4, Math.min(this.o.far ?? 20, this.dist * k)); this.ask(); }
  fly(yaw, pitch, dist) { this.goal = { yaw, pitch, dist }; }
  ask() { this.dirty = true; }
  set(mesh) { const gl = this.gl, a = new Float32Array(mesh.v); this.n = a.length / 10; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); this.fresh = true; this.dirty = true; }
  draw() {
    const { gl, canvas: c, o } = this, w = Math.round((c.clientWidth || c.width) * (o.still ? 1 : Math.min(2, devicePixelRatio || 1))), h = Math.round((c.clientHeight || c.height) * (o.still ? 1 : Math.min(2, devicePixelRatio || 1))); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const dir = p => [Math.cos(p[1]) * Math.sin(p[0]), Math.sin(p[1]), Math.cos(p[1]) * Math.cos(p[0])], t = this.target, fit = o.wide ? Math.max(1, o.wide / (w / h)) : 1, e = dir([this.yaw, this.pitch]).map((v, i) => t[i] + v * this.dist * fit);
    const D = o.globe ? norm(dir([this.yaw - .7, Math.min(1.2, this.pitch + .45)])) : norm([-.55, 1, .7]), R = o.range ?? 5, L = mul(ortho(R, .1, R * 6), look(D.map((v, i) => t[i] + v * R * 3), t)), M = this.M = mul(persp(.5, w / h, .5, 80), look(e, t));
    gl.bindVertexArray(this.vao); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    if (this.fresh || o.globe) { this.fresh = false; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.ps); gl.uniformMatrix4fv(this.us, false, L); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pr);
    gl.uniformMatrix4fv(this.u.V, false, M); gl.uniformMatrix4fv(this.u.L, false, L); gl.uniform3fv(this.u.E, e); gl.uniform3fv(this.u.D, D); gl.uniform1i(this.u.T, 0); gl.uniform1f(this.u.G, o.globe ? 1 : 0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.drawArrays(gl.TRIANGLES, 0, this.n);
    o.onframe?.(([x, y, z]) => { const W = M[3] * x + M[7] * y + M[11] * z + M[15]; return [(M[0] * x + M[4] * y + M[8] * z + M[12]) / W * .5 + .5, .5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / W * .5]; }, e);
  }
  free() { if (this.dead) return; this.dead = true; this.ro?.disconnect(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

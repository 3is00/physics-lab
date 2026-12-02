/* Tiny 3D engine on Canvas2D — depth-sorted primitives, orbit camera, no dependencies */
(function (global) {
  const hex2rgb = (h) => {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgb2hex = (r, g, b) =>
    '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (c, k, a = 1) => {
    const [r, g, b] = hex2rgb(c);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgba(${f(r)},${f(g)},${f(b)},${a})`;
  };
  const mix = (c1, c2, t) => {
    t = Math.max(0, Math.min(1, t));
    const a = hex2rgb(c1), b = hex2rgb(c2);
    return rgb2hex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  };
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  class Scene {
    constructor(canvas) {
      this.cv = canvas;
      this.g = canvas.getContext('2d');
      this.yaw = 0.7; this.pitch = 0.38; this.dist = 11;
      this.t = [0, 0, 0];
      this.home = null;
      this.items = [];
      this.W = 300; this.H = 300; this.dpr = 1;
      this.L = norm([-0.45, 0.8, 0.55]);
      this.userTouched = false;
      this.autoSpin = 0;
      this._bind();
      this.resize();
    }
    setView(yaw, pitch, dist, t) {
      this.yaw = yaw; this.pitch = pitch; this.dist = dist; this.t = t || [0, 0, 0];
      this.home = { yaw, pitch, dist, t: this.t.slice() };
    }
    resetView() { if (this.home) { this.yaw = this.home.yaw; this.pitch = this.home.pitch; this.dist = this.home.dist; this.t = this.home.t.slice(); } }
    resize() {
      const r = this.cv.getBoundingClientRect();
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.W = Math.max(50, r.width); this.H = Math.max(50, r.height);
      this.cv.width = Math.round(this.W * this.dpr);
      this.cv.height = Math.round(this.H * this.dpr);
    }
    _bind() {
      const cv = this.cv; const ptrs = new Map(); let pinch = 0;
      cv.style.touchAction = 'none';
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); this.userTouched = true; });
      cv.addEventListener('pointerup', (e) => { ptrs.delete(e.pointerId); pinch = 0; });
      cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = 0; });
      cv.addEventListener('pointermove', (e) => {
        if (!ptrs.has(e.pointerId)) return;
        const p = ptrs.get(e.pointerId);
        if (ptrs.size === 1) {
          this.yaw -= (e.clientX - p[0]) * 0.008;
          this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + (e.clientY - p[1]) * 0.008));
        }
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (pinch) this.dist = Math.max(3, Math.min(32, this.dist * (pinch / d)));
          pinch = d;
        }
      });
      cv.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.dist = Math.max(3, Math.min(32, this.dist * (1 + e.deltaY * 0.001)));
        this.userTouched = true;
      }, { passive: false });
    }
    begin() {
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);
      this.items.length = 0;
      this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
      this.cp = Math.cos(this.pitch); this.sp = Math.sin(this.pitch);
      this.focal = Math.min(this.W, this.H * 1.3) * 1.15;
    }
    proj(p) {
      const x = p[0] - this.t[0], y = p[1] - this.t[1], z = p[2] - this.t[2];
      const x1 = x * this.cy + z * this.sy;
      const z1 = -x * this.sy + z * this.cy;
      const y2 = y * this.cp - z1 * this.sp;
      const z2 = y * this.sp + z1 * this.cp;
      const d = this.dist - z2;
      const s = this.focal / Math.max(0.2, d);
      return { x: this.W / 2 + x1 * s, y: this.H * 0.52 - y2 * s, d, s };
    }
    add(d, fn) { this.items.push({ d, fn }); }
    render() {
      const g = this.g;
      this.items.sort((a, b) => b.d - a.d);
      for (const it of this.items) it.fn(g);
    }
    /* ---------- primitives ---------- */
    sphere(c, r, col, o = {}) {
      const p = this.proj(c); if (p.d < 0.3) return;
      const rp = Math.max(0.6, r * p.s);
      const alpha = o.alpha == null ? 1 : o.alpha;
      this.add(p.d - r * 0.2, (g) => {
        if (o.glow) {
          const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rp * (1 + o.glow * 3));
          gr.addColorStop(0, shade(col, 1.2, 0.55 * alpha));
          gr.addColorStop(1, shade(col, 1, 0));
          g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rp * (1 + o.glow * 3), 0, 6.3); g.fill();
        }
        const gr = g.createRadialGradient(p.x - rp * 0.35, p.y - rp * 0.4, rp * 0.1, p.x, p.y, rp);
        gr.addColorStop(0, shade(col, 1.6, alpha));
        gr.addColorStop(0.55, shade(col, 1, alpha));
        gr.addColorStop(1, shade(col, 0.42, alpha));
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rp, 0, 6.3); g.fill();
      });
    }
    line(a, b, w, col, alpha = 1, o = {}) {
      const A = this.proj(a), B = this.proj(b);
      if (A.d < 0.3 || B.d < 0.3) return;
      const d = (A.d + B.d) / 2;
      this.add(d + (o.bias || 0), (g) => {
        g.globalAlpha = alpha; g.strokeStyle = col; g.lineCap = 'round';
        g.lineWidth = Math.max(0.6, w * (A.s + B.s) / 2);
        if (o.dash) g.setLineDash(o.dash);
        g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
      });
    }
    path(pts, w, col, alpha = 1, closed = false, o = {}) {
      const n = pts.length;
      for (let i = 0; i < n - 1; i++) this.line(pts[i], pts[i + 1], w, typeof col === 'function' ? col(i / (n - 1)) : col, alpha, o);
      if (closed) this.line(pts[n - 1], pts[0], w, typeof col === 'function' ? col(1) : col, alpha, o);
    }
    poly(pts, col, alpha = 1, stroke = null, sw = 1, bias = 0) {
      const P = pts.map((p) => this.proj(p));
      if (P.some((p) => p.d < 0.3)) return;
      const d = P.reduce((s, p) => s + p.d, 0) / P.length + bias;
      this.add(d, (g) => {
        g.beginPath(); g.moveTo(P[0].x, P[0].y);
        for (let i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y);
        g.closePath();
        g.globalAlpha = alpha; g.fillStyle = col; g.fill();
        if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(); }
        g.globalAlpha = 1;
      });
    }
    text(p, str, col = '#fff', size = 14, align = 'center', o = {}) {
      const P = this.proj(p); if (P.d < 0.3) return;
      this.add(P.d - 0.5, (g) => {
        g.font = `${o.weight || 700} ${size}px Tajawal, Inter, system-ui, sans-serif`;
        g.textAlign = align; g.textBaseline = 'middle';
        if (o.bg) {
          const w = g.measureText(str).width + 10;
          g.fillStyle = o.bg; g.beginPath();
          g.roundRect ? g.roundRect(P.x - (align === 'center' ? w / 2 : 5), P.y - size * 0.8, w, size * 1.6, 6) : g.rect(P.x - w / 2, P.y - size * 0.8, w, size * 1.6);
          g.fill();
        }
        g.fillStyle = col; g.fillText(str, P.x, P.y);
      });
    }
    arrow(a, b, col, w = 0.05, alpha = 1) {
      const A = this.proj(a), B = this.proj(b);
      if (A.d < 0.3 || B.d < 0.3) return;
      this.add((A.d + B.d) / 2 - 0.3, (g) => {
        const lw = Math.max(1.5, w * (A.s + B.s) / 2);
        const ang = Math.atan2(B.y - A.y, B.x - A.x);
        const hl = lw * 3.2 + 4;
        g.globalAlpha = alpha; g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round'; g.lineWidth = lw;
        g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x - Math.cos(ang) * hl * 0.6, B.y - Math.sin(ang) * hl * 0.6); g.stroke();
        g.beginPath(); g.moveTo(B.x, B.y);
        g.lineTo(B.x - Math.cos(ang - 0.42) * hl, B.y - Math.sin(ang - 0.42) * hl);
        g.lineTo(B.x - Math.cos(ang + 0.42) * hl, B.y - Math.sin(ang + 0.42) * hl);
        g.closePath(); g.fill(); g.globalAlpha = 1;
      });
    }
    ringPts(c, r, axis = 'y', n = 40, a0 = 0, a1 = Math.PI * 2) {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, u = Math.cos(a) * r, v = Math.sin(a) * r;
        out.push(axis === 'y' ? [c[0] + u, c[1], c[2] + v] : axis === 'x' ? [c[0], c[1] + u, c[2] + v] : [c[0] + u, c[1] + v, c[2]]);
      }
      return out;
    }
    /* shaded box (axis-aligned, optional rotation about Y) */
    box(c, sz, col, alpha = 1, o = {}) {
      const [hx, hy, hz] = [sz[0] / 2, sz[1] / 2, sz[2] / 2];
      const ry = o.ry || 0, cr = Math.cos(ry), sr = Math.sin(ry);
      const T = (x, y, z) => [c[0] + x * cr + z * sr, c[1] + y, c[2] - x * sr + z * cr];
      const faces = [
        { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
        { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
        { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
        { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
        { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
        { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
      ];
      for (const f of faces) {
        const nw = [f.n[0] * cr + f.n[2] * sr, f.n[1], -f.n[0] * sr + f.n[2] * cr];
        const k = 0.5 + 0.6 * Math.max(0, nw[0] * this.L[0] + nw[1] * this.L[1] + nw[2] * this.L[2]);
        this.poly(f.v.map((p) => T(p[0], p[1], p[2])), shade(col, k), alpha, o.edge || null, 0.8, o.bias || 0);
      }
    }
    /* prism-approximated cylinder along an axis */
    cyl(c, r, h, col, alpha = 1, o = {}) {
      const axis = o.axis || 'y', n = o.seg || 18, caps = o.caps !== false;
      const map = (u, v, w) => axis === 'y' ? [c[0] + u, c[1] + w, c[2] + v] : axis === 'x' ? [c[0] + w, c[1] + u, c[2] + v] : [c[0] + u, c[1] + v, c[2] + w];
      const nrm = (u, v) => axis === 'y' ? [u, 0, v] : axis === 'x' ? [0, u, v] : [u, v, 0];
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
        const u0 = Math.cos(a0) * r, v0 = Math.sin(a0) * r, u1 = Math.cos(a1) * r, v1 = Math.sin(a1) * r;
        const nv = nrm(Math.cos(am), Math.sin(am));
        const k = 0.45 + 0.65 * Math.max(0, nv[0] * this.L[0] + nv[1] * this.L[1] + nv[2] * this.L[2]);
        this.poly([map(u0, v0, -h / 2), map(u1, v1, -h / 2), map(u1, v1, h / 2), map(u0, v0, h / 2)], shade(col, k), alpha, null, 1, o.bias || 0);
      }
      if (caps) for (const sgn of [-1, 1]) {
        const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push(map(Math.cos(a) * r, Math.sin(a) * r, sgn * h / 2)); }
        this.poly(pts, shade(col, 0.95), alpha, null);
      }
    }
    grid(y = 0, half = 6, step = 1, col = 'rgba(120,150,255,0.18)') {
      for (let i = -half; i <= half; i += step) {
        this.line([i, y, -half], [i, y, half], 0.012, col, 1, { bias: 1e4 });
        this.line([-half, y, i], [half, y, i], 0.012, col, 1, { bias: 1e4 });
      }
    }
  }

  global.Eng = { Scene, shade, mix, norm, hex2rgb };
})(window);

/* The 8 interactive 3D experiments */
(function (global) {
  const { shade, mix } = Eng;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;
  const MU0 = 4 * Math.PI * 1e-7;
  const f = (v, d = 2) => (Math.abs(v) < 1e-12 ? '0' : v.toFixed(d));

  function helix(c, axis, r, len, turns, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = u * turns * TAU, w = (u - 0.5) * len;
      const p = axis === 'y' ? [c[0] + Math.cos(a) * r, c[1] + w, c[2] + Math.sin(a) * r]
        : axis === 'x' ? [c[0] + w, c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r]
          : [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + w];
      pts.push(p);
    }
    return pts;
  }
  function plen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L; }
  function along(pts, s, closed) {
    const L = plen(pts); if (closed) s = ((s % L) + L) % L; else s = clamp(s, 0, L);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (acc + d >= s || i === pts.length - 1) { const t = d ? (s - acc) / d : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      acc += d;
    }
    return pts[0];
  }
  function flow(s, pts, phase, spacing, col, r, glow) {
    const L = plen(pts), n = Math.max(1, Math.floor(L / spacing));
    for (let k = 0; k < n; k++) s.sphere(along(pts, phase + k * (L / n), true), r, col, { glow });
  }
  function plot(g, x, y, w, h, o) {
    g.save(); g.direction = 'ltr';
    g.fillStyle = 'rgba(8,12,34,.72)'; g.strokeStyle = 'rgba(140,170,255,.35)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 10) : g.rect(x, y, w, h); g.fill(); g.stroke();
    const px = x + 34, py = y + 26, pw = w - 48, ph = h - 46;
    g.fillStyle = '#cdd8ff'; g.font = '700 12px Tajawal, Inter, sans-serif'; g.textAlign = 'left';
    g.fillText(o.title, x + 12, y + 16);
    g.strokeStyle = 'rgba(200,215,255,.5)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + ph); g.lineTo(px + pw, py + ph); g.stroke();
    g.font = '10px Inter, sans-serif'; g.fillStyle = '#9fb0e6';
    g.textAlign = 'right'; g.fillText(o.ymaxLabel || f(o.ymax, 1), px - 4, py + 6); g.fillText(o.yminLabel || f(o.ymin, 1), px - 4, py + ph);
    g.textAlign = 'center'; g.fillText(o.xLabel || '', px + pw / 2, y + h - 4);
    const X = (v) => px + (v - o.xmin) / (o.xmax - o.xmin) * pw, Y = (v) => py + ph - (v - o.ymin) / (o.ymax - o.ymin) * ph;
    for (const sr of o.series || []) {
      g.strokeStyle = sr.col; g.lineWidth = sr.w || 2; g.setLineDash(sr.dash || []);
      g.beginPath(); sr.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(clamp(p[1], o.ymin, o.ymax))) : g.moveTo(X(p[0]), Y(clamp(p[1], o.ymin, o.ymax))))); g.stroke(); g.setLineDash([]);
    }
    for (const d of o.dots || []) { g.fillStyle = d.col; g.beginPath(); g.arc(X(d.x), Y(clamp(d.y, o.ymin, o.ymax)), d.r || 4, 0, TAU); g.fill(); }
    for (const hl of o.hlines || []) { g.strokeStyle = hl.col; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(px, Y(hl.y)); g.lineTo(px + pw, Y(hl.y)); g.stroke(); g.setLineDash([]); g.fillStyle = hl.col; g.textAlign = 'left'; g.fillText(hl.label, px + 4, Y(hl.y) - 3); }
    g.restore();
  }
  const wireCol = '#7fa2ff', copper = '#e39445';

  /* ================= 1. JOULE ================= */
  const joule = {
    id: 1, color: '#ff8a3c', icon: '🔥',
    params: [
      { id: 'I', en: 'Current I', ar: 'التيار I', min: 0.5, max: 5, step: 0.1, val: 2.5, unit: 'A' },
      { id: 'V', en: 'Voltage V', ar: 'الجهد V', min: 1, max: 12, step: 0.1, val: 6, unit: 'V' },
      { id: 'loss', en: 'Heat loss to air', ar: 'الفقد الحراري للهواء', min: 0, max: 15, step: 1, val: 4, unit: '%' },
      { id: 'spd', en: 'Time speed', ar: 'سرعة الزمن', min: 5, max: 200, step: 5, val: 60, unit: '×' },
    ],
    buttons: [{ en: 'Reset', ar: 'إعادة', fn: (st) => { st.time = 0; st.hist = []; } }],
    view: [0.55, 0.28, 11.5, [-0.4, 0.1, 0]],
    init(st) { st.time = 0; st.hist = []; st.bub = []; st.acc = 0; },
    step(s, st, P, dt) {
      const m = 100;
      const W = P.I * P.V * st.time, Q = (W * (1 - P.loss / 100)) / 4.18;
      const T = Math.min(95, 20 + Q / m);
      if (T < 95) st.time += dt * P.spd;
      st.acc += dt; if (st.acc > 0.1) { st.acc = 0; st.hist.push([st.time / 60, T]); if (st.hist.length > 400) st.hist.shift(); }
      const heat = clamp((T - 20) / 75, 0, 1), power = P.I * P.V / 60;
      // table + equipment
      s.box([0, -1.5, 0], [10, 0.2, 5], '#1a2348', 1, { bias: 60 });
      s.cyl([0, -0.4, 0], 1.5, 1.9, mix('#2b8cff', '#ff5a3c', heat), 0.45, { seg: 28, caps: true });
      const top = s.ringPts([0, 0.9, 0], 1.5, 'y', 30), bot = s.ringPts([0, -1.3, 0], 1.5, 'y', 30);
      s.path(top, 0.02, '#d8e6ff', 0.7); s.path(bot, 0.02, '#d8e6ff', 0.5);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s.line([Math.cos(a) * 1.5, -1.3, Math.sin(a) * 1.5], [Math.cos(a) * 1.5, 1.3, Math.sin(a) * 1.5], 0.012, '#d8e6ff', 0.25); }
      s.path(s.ringPts([0, 1.3, 0], 1.5, 'y', 30), 0.03, '#eaf2ff', 0.8);
      const coil = helix([0, -0.35, 0], 'y', 0.75, 1.3, 6, 120);
      s.path(coil, 0.07, mix('#c8c8d8', '#ff7a1a', clamp(power * 1.4, 0, 1)), 1);
      if (power > 0.05) s.sphere([0, -0.35, 0], 0.5, '#ff8a2a', { alpha: 0.12 * Math.min(1, power * 2), glow: 0.6 });
      s.path([[0.75, -0.35 - 0.65, 0], [0.75, -1.25, 0], [-3.2, -1.25, 0.1], [-3.2, -0.95, 0.1]], 0.05, copper);
      s.path([[0.75, 0.3, 0], [0.75, 1.8, 0], [-3.4, 1.8, 0.1], [-3.4, 0.2, 0.1]], 0.05, copper);
      // supply
      s.box([-3.3, -0.4, 0.1], [1.5, 1.2, 1], '#25305e', 1, { edge: '#4a5aa0' });
      s.text([-3.3, 0.45, 0.62], 'DC', '#9fd0ff', 13);
      s.text([-3.3, -0.4, 0.62], `${f(P.V, 1)} V`, '#ffe08a', 15);
      s.text([-3.3, -0.85, 0.62], `${f(P.I, 1)} A`, '#8ff0c0', 15);
      // thermometer
      s.cyl([2.3, 0.1, 0], 0.13, 3.4, '#cfe3ff', 0.35, { seg: 12 });
      s.cyl([2.3, -0.2 + (heat * 2.4) / 2 - 0.5 + 0.5, 0], 0.07, Math.max(0.1, 0.2 + heat * 2.4), '#ff3b3b', 1, { seg: 10, caps: false });
      s.sphere([2.3, -1.45 + 0.1, 0], 0.22, '#ff3b3b');
      s.text([2.95, 0.1, 0], `${f(T, 1)}°C`, '#ffd9a0', 15, 'left');
      // bubbles
      if (T > 30 && Math.random() < 0.3 + heat * 0.7) st.bub.push([(Math.random() - 0.5) * 1.1, -0.6, (Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 0.6]);
      st.bub = st.bub.filter((b) => (b[1] += b[3] * dt * 1.6) < 0.85);
      for (const b of st.bub) s.sphere([b[0], b[1], b[2]], 0.05, '#cfe8ff', { alpha: 0.7 });
      // readouts
      const out = [
        ['Elapsed time', 'الزمن المنقضي', `${f(st.time / 60, 1)} min`],
        ['Electrical work W = I·V·t', 'الشغل الكهربي W = I·V·t', `${f(W, 0)} J`],
        ['Heat gained Q = m·c·ΔT', 'الحرارة المكتسبة Q', `${f(m * (T - 20), 0)} cal`],
        ['Temperature rise ΔT', 'الارتفاع في الحرارة ΔT', `${f(T - 20, 1)} °C`],
        ['J = W / Q', 'J = W / Q', Q > 5 ? `${f(W / (m * (T - 20)), 2)} J/cal` : '—'],
        ['Accepted value', 'القيمة المقبولة', '4.18 J/cal'],
      ];
      return out;
    },
    hud(g, W, H, st) {
      plot(g, 12, H - 142, 230, 130, { title: 'T vs time (min)', xmin: 0, xmax: Math.max(5, st.hist.length ? st.hist[st.hist.length - 1][0] * 1.1 : 5), ymin: 20, ymax: 100, series: [{ pts: st.hist, col: '#ff9a4c' }], xLabel: 'time (min)' });
    },
  };

  /* ================= 2. METER BRIDGE ================= */
  const bridge = {
    id: 2, color: '#4b8bff', icon: '📏',
    params: [
      { id: 'R', en: 'Known resistance R', ar: 'المقاومة المعلومة R', min: 1, max: 20, step: 0.5, val: 10, unit: 'Ω' },
      { id: 'X', en: 'Unknown resistance X', ar: 'المقاومة المجهولة X', min: 1, max: 20, step: 0.5, val: 15, unit: 'Ω' },
      { id: 'D', en: 'Jockey position D', ar: 'موضع المنزلق D', min: 0, max: 100, step: 0.5, val: 30, unit: 'cm' },
    ],
    buttons: [{ en: 'Auto-balance', ar: 'اتزان تلقائي', fn: (st, P, api) => api.set('D', Math.round(P.R / (P.R + P.X) * 1000) / 10) }],
    view: [0.3, 0.3, 15.5, [0, 1.3, 0]],
    init(st) { st.defl = 0; },
    step(s, st, P, dt) {
      const xAt = (cm) => -4 + 8 * cm / 100;
      const f0 = P.R / (P.R + P.X), fj = P.D / 100;
      const target = clamp((f0 - fj) * 9, -1, 1);
      st.defl += (target - st.defl) * Math.min(1, dt * 8);
      s.box([0, -0.2, 0.2], [9.4, 0.25, 1.4], '#5a3d26', 1, { edge: '#7b5636', bias: 8 });
      for (let c = 0; c <= 100; c += 10) {
        s.line([xAt(c), -0.07, 0.62], [xAt(c), -0.07, 0.9], 0.015, '#f4e5c8', 1);
        if (c % 20 === 0) s.text([xAt(c), -0.07, 1.15], String(c), '#f4e5c8', 11);
      }
      // slide wire with potential colouring
      const wc = (u) => mix('#ff6a6a', '#6aa2ff', u);
      const seg = 40; const wp = []; for (let i = 0; i <= seg; i++) wp.push([-4 + 8 * i / seg, 0.02, 0]);
      s.path(wp, 0.07, wc, 1, false, { bias: -2 });
      // gaps/strips
      s.path([[-4, 0.02, 0], [-4, 1.8, 0], [-3.6, 1.8, 0]], 0.09, copper);
      s.path([[-0.4, 1.8, 0], [0, 1.8, 0], [0.4, 1.8, 0]], 0.09, copper);
      s.path([[3.6, 1.8, 0], [4, 1.8, 0], [4, 0.02, 0]], 0.09, copper);
      s.box([-2, 1.8, 0], [3.2, 0.5, 0.6], '#2c3a74', 1, { edge: '#6c80d8' });
      s.box([2, 1.8, 0], [3.2, 0.5, 0.6], '#6a2f55', 1, { edge: '#d870b0' });
      s.text([-2, 1.8, 0.35], `R = ${f(P.R, 1)} Ω`, '#bcd0ff', 15);
      s.text([2, 1.8, 0.35], `X = ? Ω`, '#ffc0e4', 15);
      s.sphere([0, 1.8, 0], 0.13, '#ffe08a', { glow: 0.5 }); s.text([0, 2.1, 0], 'C', '#ffe08a', 13);
      s.text([-4, -0.45, 0], 'A', '#fff', 14); s.text([4, -0.45, 0], 'B', '#fff', 14);
      // battery
      s.path([[-4, 0.02, 0], [-4, -1.2, 0], [-1, -1.2, 0]], 0.05, copper); s.path([[1, -1.2, 0], [4, -1.2, 0], [4, 0.02, 0]], 0.05, copper);
      s.box([0, -1.2, 0], [2, 0.7, 0.7], '#243066', 1, { edge: '#4a5aa0' }); s.text([0, -1.2, 0.4], 'E  ⎓', '#ffe08a', 15);
      // galvanometer
      s.cyl([0, 3.6, 0], 0.95, 0.2, '#10173a', 1, { axis: 'z', seg: 30 });
      const gc = [0, 3.6, 0.12];
      s.path(s.ringPts(gc, 0.8, 'z', 40, -2.4 + 0.3, -0.74 - 0.3 + 0.4), 0.03, '#9fb0e6', 0.8);
      for (let k = -4; k <= 4; k++) { const a = Math.PI / 2 + k * 0.17; s.line([Math.cos(a) * 0.68, 3.6 + Math.sin(a) * 0.68, 0.14], [Math.cos(a) * 0.8, 3.6 + Math.sin(a) * 0.8, 0.14], 0.02, k === 0 ? '#ffe08a' : '#9fb0e6'); }
      const na = Math.PI / 2 - st.defl * 0.75;
      s.line(gc, [Math.cos(na) * 0.72, 3.6 + Math.sin(na) * 0.72, 0.16], 0.05, '#ff5a5a', 1, { bias: -1 });
      s.sphere(gc, 0.07, '#ddd'); s.text([0, 4.85, 0.1], 'G', '#cfe0ff', 15);
      s.path([[0, 1.8, 0], [0, 2.65, 0]], 0.05, copper);
      const jx = xAt(P.D);
      s.path([[jx, 0.1, 0], [jx, 1.2, 0], [jx * 0.5, 1.9 + 0.8, 0.5], [-0.65, 3.2, 0.2]], 0.045, '#ffd27a');
      // jockey
      s.box([jx, 0.3, 0], [0.18, 0.55, 0.18], '#ffd27a', 1); s.sphere([jx, 0.02, 0], 0.09, '#ffffff', { glow: 0.4 });
      s.line([jx, 0.55, 0], [jx, 0.55, 0], 0.01, '#fff');
      const out = [
        ['L₁ = AD', 'L₁ = AD', `${f(P.D, 1)} cm`],
        ['L₂ = DB', 'L₂ = DB', `${f(100 - P.D, 1)} cm`],
        ['Galvanometer', 'الجلفانومتر', Math.abs(st.defl) < 0.03 ? '0 (balanced ✓)' : (st.defl > 0 ? '→ right' : '← left')],
        ['X = R · L₂ / L₁', 'X = R · L₂ / L₁', P.D > 2 && P.D < 98 ? `${f(P.R * (100 - P.D) / P.D, 2)} Ω` : '—'],
        ['True X', 'X الحقيقية', `${f(P.X, 1)} Ω`],
        ['Balance point', 'نقطة الاتزان', `${f(f0 * 100, 1)} cm`],
      ];
      return out;
    },
  };

  /* ================= 3. LEAKAGE ================= */
  const leak = {
    id: 3, color: '#14b8d4', icon: '🔋',
    params: [
      { id: 'R', en: 'Resistance R', ar: 'المقاومة R', min: 10, max: 500, step: 10, val: 100, unit: 'kΩ' },
      { id: 'C', en: 'Capacitance C', ar: 'السعة C', min: 100, max: 1000, step: 10, val: 470, unit: 'μF' },
      { id: 'V0', en: 'Initial voltage V₀', ar: 'الجهد الابتدائي V₀', min: 4, max: 20, step: 1, val: 12, unit: 'V' },
      { id: 'spd', en: 'Time speed', ar: 'سرعة الزمن', min: 1, max: 40, step: 1, val: 10, unit: '×' },
    ],
    buttons: [{ en: 'Recharge', ar: 'إعادة الشحن', fn: (st) => { st.t = 0; } }],
    view: [0.5, 0.3, 11, [0, 0.3, 0]],
    init(st) { st.t = 0; st.ph = 0; },
    step(s, st, P, dt) {
      const tau = P.R * P.C * 1e-3, I0 = P.V0 / P.R * 1000; // μA
      st.t += dt * P.spd; if (st.t > 5.4 * tau) st.t = 0;
      const k = Math.exp(-st.t / tau), I = I0 * k;
      s.box([0, -1.9, 0], [10, 0.2, 5], '#1a2348', 1, { bias: 60 });
      const xs = 0.9;
      s.box([-xs, 0.5, 0], [0.12, 2.6, 2.6], '#bfc9e6', 0.4, { edge: '#fff' });
      s.box([xs, 0.5, 0], [0.12, 2.6, 2.6], '#bfc9e6', 0.4, { edge: '#fff' });
      s.box([0, 0.5, 0], [1.7, 2.45, 2.45], '#6fb8ff', 0.1);
      const nQ = Math.round(25 * k);
      let idx = 0;
      for (let iy = 0; iy < 5; iy++) for (let iz = 0; iz < 5; iz++) {
        const y = 0.5 + (iy - 2) * 0.5, z = (iz - 2) * 0.5;
        if (idx < nQ) { s.sphere([-xs + 0.2, y, z], 0.1, '#ff5a5a', { glow: 0.5 }); s.sphere([xs - 0.2, y, z], 0.1, '#5aa8ff', { glow: 0.5 }); }
        idx++;
      }
      s.text([-xs - 0.25, 2.1, 0], '+', '#ff8a8a', 22); s.text([xs + 0.25, 2.1, 0], '−', '#8ab8ff', 22);
      const path = [[-xs, -0.8, 0], [-xs, -1.5, 0], [-0.7, -1.5, 0], [0.7, -1.5, 0], [xs, -1.5, 0], [xs, -0.8, 0]];
      s.path(path, 0.05, copper);
      s.box([0, -1.5, 0], [1.4, 0.4, 0.5], '#8a5a2a', 1, { edge: '#c9a070' }); s.text([0, -1.5, 0.3], 'R', '#ffe0b0', 14);
      const loop = [[-xs, -0.8, 0], [-xs, -1.5, 0], [xs, -1.5, 0], [xs, -0.8, 0], [xs, 0.5, 0.0], [xs, -0.8, 0]];
      st.ph += I / I0 * dt * 2.4;
      const cp = [[-xs, -0.8, 0.3], [-xs, -1.5, 0.3], [xs, -1.5, 0.3], [xs, -0.8, 0.3]];
      for (let i = 0; i < 7; i++) s.sphere(along(cp, ((st.ph + i / 7 * plen(cp)) % plen(cp)), false), 0.07, '#ffe08a', { glow: 0.6, alpha: Math.min(1, k * 2) });
      s.text([0, 2.6, 0], `C = ${P.C} μF`, '#bfeaff', 14);
      const hud = { tau, I0 };
      st.hud = hud;
      return [
        ['Time constant τ = R·C', 'ثابت الزمن τ = R·C', `${f(tau, 1)} s`],
        ['Elapsed t', 'الزمن t', `${f(st.t, 1)} s  (${f(st.t / tau, 2)} τ)`],
        ['Current I = I₀ e^(−t/τ)', 'التيار I', `${f(I, 1)} μA`],
        ['Initial I₀ = V₀/R', 'التيار الابتدائي I₀', `${f(I0, 1)} μA`],
        ['Charge left', 'الشحنة المتبقية', `${f(k * 100, 1)} %`],
        ['At t = τ → 36.8 %', 'عند t = τ → 36.8%', `${f(I0 * 0.368, 1)} μA`],
      ];
    },
    hud(g, W, H, st, P) {
      const tau = P.R * P.C * 1e-3, pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * 5 * tau; pts.push([t, Math.exp(-t / tau)]); }
      const k = Math.exp(-st.t / tau);
      plot(g, 12, H - 142, 230, 130, { title: 'I / I₀ vs t', xmin: 0, xmax: 5 * tau, ymin: 0, ymax: 1, ymaxLabel: '1', yminLabel: '0', series: [{ pts, col: '#3fd6ee' }], dots: [{ x: st.t, y: k, col: '#ffe08a', r: 5 }], hlines: [{ y: 0.368, col: '#ff9a9a', label: '0.368' }], xLabel: 't  (0 → 5τ)' });
    },
  };

  /* ================= 4. KIRCHHOFF ================= */
  const kirch = {
    id: 4, color: '#a855f7', icon: '🔀',
    params: [
      { id: 'E', en: 'Battery E', ar: 'البطارية E', min: 1, max: 24, step: 0.5, val: 12, unit: 'V' },
      { id: 'R1', en: 'R₁ (main)', ar: 'R₁ (الرئيسية)', min: 1, max: 20, step: 0.5, val: 2, unit: 'Ω' },
      { id: 'R2', en: 'R₂ (branch 1)', ar: 'R₂ (الفرع 1)', min: 1, max: 20, step: 0.5, val: 6, unit: 'Ω' },
      { id: 'R3', en: 'R₃ (branch 2)', ar: 'R₃ (الفرع 2)', min: 1, max: 20, step: 0.5, val: 3, unit: 'Ω' },
    ],
    view: [0.2, 0.75, 12, [0, 0, 0]],
    init(st) { st.ph = [0, 0, 0]; },
    step(s, st, P, dt) {
      const Req = P.R1 + P.R2 * P.R3 / (P.R2 + P.R3), I1 = P.E / Req;
      const Vab = I1 * (P.R2 * P.R3 / (P.R2 + P.R3)), I2 = Vab / P.R2, I3 = Vab / P.R3;
      const main = [[-3.4, 0, -0.6], [-3.4, 0, -2], [0, 0, -2]];
      const b2 = [[0, 0, -2], [0, 0, 2]];
      const b3 = [[0, 0, -2], [3.4, 0, -2], [3.4, 0, 2], [0, 0, 2]];
      const ret = [[0, 0, 2], [-3.4, 0, 2], [-3.4, 0, 0.6]];
      s.box([0, -0.35, 0], [10, 0.15, 6], '#141c3e', 1, { bias: 60 });
      const paths = [[main, I1], [b2, I2], [b3, I3], [ret, I1]];
      paths.forEach(([p, I], i) => { s.path(p, 0.06, copper); });
      st.ph[0] += I1 * dt * 0.45; st.ph[1] += I2 * dt * 0.45; st.ph[2] += I3 * dt * 0.45;
      const dots = (p, I, ph, col) => { const L = plen(p), n = Math.max(2, Math.floor(L / 0.7)); for (let i = 0; i < n; i++) s.sphere(along(p, (ph + i * L / n) % L), 0.09, col, { glow: 0.7 }); };
      dots(main, I1, st.ph[0], '#ffe08a'); dots(ret, I1, st.ph[0], '#ffe08a'); dots(b2, I2, st.ph[1], '#7ff0c0'); dots(b3, I3, st.ph[2], '#ff9ad0');
      s.box([-3.4, 0.05, 0], [0.7, 0.5, 1.2], '#2a2a5a', 1, { edge: '#a0a0ff' });
      s.text([-3.4, 0.5, -0.9], '+', '#ff8a8a', 18); s.text([-3.4, 0.5, 0.9], '−', '#8ab8ff', 18); s.text([-4.2, 0.2, 0], `E=${f(P.E, 1)}V`, '#ffe08a', 14);
      const res = (c, ry, name, R, I, col) => { s.box(c, [1.3, 0.35, 0.45], mix('#334', col, clamp(I / 4, 0.2, 1)), 1, { ry, edge: col }); s.text([c[0], 0.55, c[2]], `${name}=${f(R, 1)}Ω`, col, 13, 'center', { bg: 'rgba(8,12,34,.55)' }); };
      res([-1.7, 0, -2], 0, 'R₁', P.R1, I1, '#ffe08a'); res([0, 0, 0], Math.PI / 2, 'R₂', P.R2, I2, '#7ff0c0'); res([3.4, 0, 0], Math.PI / 2, 'R₃', P.R3, I3, '#ff9ad0');
      for (const [p, n] of [[[0, 0, -2], 'A'], [[0, 0, 2], 'B']]) { s.sphere(p, 0.2, '#fff', { glow: 0.9 }); s.text([p[0], 0.45, p[2] + (n === 'A' ? -0.45 : 0.45)], n, '#fff', 16); }
      s.text([-1.8, 0.1, -3.0], `I₁=${f(I1, 2)}A`, '#ffe08a', 13); s.text([0.9, 0.1, 0.1], `I₂=${f(I2, 2)}A`, '#7ff0c0', 13, 'left'); s.text([2.5, 0.1, 0.1], `I₃=${f(I3, 2)}A`, '#ff9ad0', 13, 'right');
      const loop = P.E - I1 * P.R1 - I2 * P.R2;
      return [
        ['Total current I₁', 'التيار الكلي I₁', `${f(I1, 3)} A`],
        ['Branch I₂ / I₃', 'الفرعان I₂ / I₃', `${f(I2, 3)} / ${f(I3, 3)} A`],
        ['Junction: I₁ − (I₂+I₃)', 'قانون التفرع: I₁ − (I₂+I₃)', `${f(I1 - I2 - I3, 4)} A ✓`],
        ['Drops: I₁R₁ / I₂R₂', 'هبوط الجهد I₁R₁ / I₂R₂', `${f(I1 * P.R1, 2)} / ${f(I2 * P.R2, 2)} V`],
        ['Loop: E − ΣIR', 'قانون الحلقة: E − ΣIR', `${f(loop, 4)} V ✓`],
      ];
    },
  };

  /* ================= 5. TANGENT GALVANOMETER ================= */
  const tang = {
    id: 5, color: '#16c28a', icon: '🧭',
    params: [
      { id: 'I', en: 'Current I', ar: 'التيار I', min: -3, max: 3, step: 0.05, val: 1, unit: 'A' },
      { id: 'n', en: 'Turns n', ar: 'عدد اللفات n', min: 1, max: 10, step: 1, val: 5, unit: '' },
      { id: 'r', en: 'Coil radius r', ar: 'نصف قطر الملف r', min: 5, max: 15, step: 0.5, val: 10, unit: 'cm' },
    ],
    buttons: [{ en: 'Reverse current', ar: 'عكس التيار', fn: (st, P, api) => api.set('I', -P.I) }],
    view: [0.9, 0.5, 14, [0, 1.0, 0]],
    init(st) { st.th = 0; st.w = 0; },
    step(s, st, P, dt) {
      const He = 35e-6, Hc = MU0 * P.n * P.I / (2 * P.r / 100), tt = Math.atan2(Hc, He);
      st.w += (-(st.th - tt) * 60 - st.w * 5) * dt; st.th += st.w * dt;
      s.box([0, -0.2, 0], [7, 0.15, 7], '#16203f', 1, { bias: 60 });
      for (let a = 0; a < 360; a += 15) { const r1 = 1.05, r2 = a % 45 === 0 ? 1.3 : 1.2, rad = a * Math.PI / 180; s.line([Math.sin(rad) * r1, -0.1, -Math.cos(rad) * r1], [Math.sin(rad) * r2, -0.1, -Math.cos(rad) * r2], 0.02, a % 45 === 0 ? '#fff' : '#7d8fc8'); }
      s.cyl([0, -0.12, 0], 1.0, 0.06, '#0e1634', 1, { seg: 36 });
      s.text([0, -0.1, -1.7], 'N', '#ff8a8a', 18); s.text([0, -0.1, 1.7], 'S', '#8ab8ff', 18); s.text([1.7, -0.1, 0], 'E', '#cde', 14); s.text([-1.7, -0.1, 0], 'W', '#cde', 14);
      const R = 1.9, loops = Math.min(P.n, 10);
      for (let i = 0; i < loops; i++) s.path(s.ringPts([(i - (loops - 1) / 2) * 0.07, 1.9, 0], R * P.r / 10, 'x', 48), 0.03, copper, 1, false);
      s.text([0, 3.95 + (R * P.r / 10 - 1.9), 0], `n = ${P.n}`, '#9fe8cf', 13);
      const rr = R * P.r / 10; s.path(s.ringPts([0, 1.9, 0], rr, 'x', 48), 0.0001, copper, 0);
      s.sphere([0, 0, 0], 0.001, '#fff');
      // current dots in coil
      st.cph = (st.cph || 0) + P.I * dt * 1.4;
      const circ = s.ringPts([0, 1.9, 0], rr, 'x', 48);
      if (Math.abs(P.I) > 0.02) for (let i = 0; i < 12; i++) s.sphere(along(circ, (st.cph * rr + i * plen(circ) / 12), true), 0.07, '#ffe08a', { glow: 0.6 });
      // needle
      const nv = [Math.sin(st.th), 0, -Math.cos(st.th)], pv = [Math.cos(st.th), 0, Math.sin(st.th)];
      const tip = [nv[0] * 0.8, 0.05, nv[2] * 0.8], tail = [-nv[0] * 0.8, 0.05, -nv[2] * 0.8], sd = 0.1;
      s.poly([tip, [pv[0] * sd, 0.05, pv[2] * sd], [0, 0.05, 0], [-pv[0] * sd, 0.05, -pv[2] * sd]], '#ff4a4a', 1);
      s.poly([tail, [pv[0] * sd, 0.05, pv[2] * sd], [0, 0.05, 0], [-pv[0] * sd, 0.05, -pv[2] * sd]], '#e8eefc', 1);
      s.sphere([0, 0.08, 0], 0.07, '#ffd');
      // vectors
      const sc = 1.3 / 70e-6;
      s.arrow([0, 0.35, 0], [0, 0.35, -He * sc], '#6bd0ff', 0.05); s.text([0.2, 0.55, -He * sc - 0.2], 'Hₑ', '#6bd0ff', 14);
      s.arrow([0, 0.35, 0], [Hc * sc, 0.35, 0], '#ffe08a', 0.05); if (Math.abs(Hc) > 4e-6) s.text([Hc * sc, 0.6, 0.2], 'H𝒸', '#ffe08a', 14);
      s.arrow([0, 0.35, 0], [Hc * sc, 0.35, -He * sc], '#ff8ae0', 0.05); s.text([Hc * sc * 0.6, 0.65, -He * sc * 0.9], 'H', '#ff8ae0', 14);
      const deg = tt * 180 / Math.PI;
      return [
        ['Coil field H𝒸 = μ₀nI / 2r', 'مجال الملف H𝒸 = μ₀nI / 2r', `${f(Hc * 1e6, 1)} μT`],
        ['Earth field Hₑ (horizontal)', 'مجال الأرض الأفقي Hₑ', `${f(He * 1e6, 0)} μT`],
        ['Deflection θ', 'زاوية الانحراف θ', `${f(deg, 1)} °`],
        ['tan θ', 'tan θ', f(Math.tan(tt), 3)],
        ['I / tan θ  (should be constant)', 'I / tan θ (ثابت)', Math.abs(Math.tan(tt)) > 0.02 ? `${f(P.I / Math.tan(tt), 3)} A` : '—'],
        ['Hₑ from graph = μ₀n I /(2r tanθ)', 'Hₑ المحسوب', Math.abs(Math.tan(tt)) > 0.02 ? `${f(Hc / Math.tan(tt) * 1e6, 1)} μT` : '—'],
      ];
    },
  };

  /* ================= 6. MAGNETOMETER ================= */
  const magneto = {
    id: 6, color: '#ef5a5f', icon: '🧲',
    params: [
      { id: 'r', en: 'Distance from pole r', ar: 'البعد عن القطب r', min: 8, max: 40, step: 0.5, val: 15, unit: 'cm' },
    ],
    view: [0.55, 0.62, 13.5, [1.5, 0, 0]],
    init(st) { st.th = 0; st.w = 0; st.t = 0; },
    step(s, st, P, dt) {
      st.t += dt;
      const He = 35, K = 6000, B = K / (P.r * P.r), tt = Math.atan2(B, He);
      st.w += (-(st.th - tt) * 70 - st.w * 6) * dt; st.th += st.w * dt;
      s.box([2.5, -0.3, 0], [14, 0.12, 5.5], '#141c3e', 1, { bias: 60 });
      s.box([-0.5, 0, 0], [1, 0.5, 0.6], '#2d6bff', 1, { edge: '#9fc0ff' }); s.box([0.5, 0, 0], [1, 0.5, 0.6], '#ff3b3b', 1, { edge: '#ffb0b0' });
      s.text([-0.5, 0.35, 0], 'S', '#fff', 16); s.text([0.5, 0.35, 0], 'N', '#fff', 16);
      const Ls = [1.3, 2.0, 3.0, 4.2];
      Ls.forEach((L, li) => {
        for (let phi = 0; phi < 360; phi += 60) {
          const ph = phi * Math.PI / 180, pts = [];
          for (let i = 1; i < 40; i++) { const th = 0.12 + (Math.PI - 0.24) * i / 40, rr = L * Math.sin(th) ** 2; pts.push([rr * Math.cos(th), rr * Math.sin(th) * Math.cos(ph), rr * Math.sin(th) * Math.sin(ph)]); }
          s.path(pts, 0.018, '#ff8a8a', 0.5 - li * 0.06);
          if (li < 3 && phi % 120 === 0) { const q = along(pts, ((st.t * 1.6 + li * 3 + phi / 60) % 1) * plen(pts), false); s.sphere(q, 0.06, '#ffd0d0', { glow: 0.6 }); }
        }
      });
      const px = 1 + P.r / 5;
      s.line([1, 0, 0], [px, 0, 0], 0.012, 'rgba(255,255,255,.5)', 1, { dash: [6, 6] });
      s.text([(1 + px) / 2, 0.35, 0.3], `r = ${f(P.r, 0)} cm`, '#fff', 12);
      s.cyl([px, -0.2, 0], 0.7, 0.08, '#0e1634', 1, { seg: 30 });
      const nv = [Math.sin(st.th), 0, -Math.cos(st.th)], pv = [Math.cos(st.th), 0, Math.sin(st.th)], sd = 0.09;
      s.poly([[px + nv[0] * 0.6, -0.12, nv[2] * 0.6], [px + pv[0] * sd, -0.12, pv[2] * sd], [px, -0.12, 0], [px - pv[0] * sd, -0.12, -pv[2] * sd]], '#ff4a4a', 1);
      s.poly([[px - nv[0] * 0.6, -0.12, -nv[2] * 0.6], [px + pv[0] * sd, -0.12, pv[2] * sd], [px, -0.12, 0], [px - pv[0] * sd, -0.12, -pv[2] * sd]], '#e8eefc', 1);
      s.arrow([px, 0.1, 0], [px, 0.1, -0.9], '#6bd0ff', 0.04); s.text([px + 0.3, 0.2, -0.9], 'Hₑ', '#6bd0ff', 12);
      const bl = clamp(B / 140 * 2.2, 0.1, 2.5); s.arrow([px, 0.1, 0], [px + bl, 0.1, 0], '#ffe08a', 0.04); s.text([px + bl, 0.3, 0.25], 'B', '#ffe08a', 12);
      st.hudB = B;
      return [
        ['Field from pole B = K / r²', 'مجال القطب B = K / r²', `${f(B, 1)} μT`],
        ['Earth field Hₑ', 'مجال الأرض Hₑ', `${He} μT`],
        ['Deflection θ', 'زاوية الانحراف θ', `${f(tt * 180 / Math.PI, 1)} °`],
        ['B · r²  (constant!)', 'B · r² (ثابت!)', `${f(B * P.r * P.r, 0)} μT·cm²`],
        ['Double r → B becomes', 'ضاعف r ← B تصبح', `${f(B / 4, 1)} μT (÷4)`],
      ];
    },
    hud(g, W, H, st, P) {
      const pts = []; for (let r = 8; r <= 40; r += 1) pts.push([r, 6000 / (r * r)]);
      plot(g, 12, H - 142, 230, 130, { title: 'B vs r  (inverse-square)', xmin: 8, xmax: 40, ymin: 0, ymax: 100, series: [{ pts, col: '#ff8a8a' }], dots: [{ x: P.r, y: 6000 / (P.r * P.r), col: '#ffe08a', r: 5 }], xLabel: 'r (cm)', ymaxLabel: '100 μT' });
    },
  };

  /* ================= 7. MAGNETIC PENDULUM ================= */
  const pend = {
    id: 7, color: '#f5a524', icon: '🕰️',
    params: [
      { id: 'I', en: 'Solenoid current I', ar: 'تيار الملف I', min: 0, max: 5, step: 0.1, val: 2, unit: 'A' },
      { id: 'mp', en: 'Pole strength mₚ', ar: 'شدة القطب mₚ', min: 5, max: 40, step: 1, val: 20, unit: 'A·m' },
    ],
    buttons: [
      { en: 'Record point', ar: 'سجّل نقطة', fn: (st, P) => { const T = st.T; st.rec.push([P.I, 1 / (T * T)]); st.rec.sort((a, b) => a[0] - b[0]); } },
      { en: 'Clear points', ar: 'مسح النقاط', fn: (st) => { st.rec = []; } },
    ],
    view: [0.4, 0.2, 12, [0, 0.8, 0]],
    init(st) { st.t = 0; st.rec = []; st.T = 2; },
    step(s, st, P, dt) {
      const l = 1, m = 0.05, S = 0.15, Nn = 500, g = 9.8;
      const slope = P.mp * MU0 * Nn / (4 * Math.PI ** 2 * l * m * S), icpt = g / (4 * Math.PI ** 2 * l);
      const inv = slope * P.I + icpt, T = 1 / Math.sqrt(inv); st.T = T;
      st.t += dt; const phi = 0.42 * Math.cos(TAU / T * st.t);
      const piv = [0, 4.2, 0], L = 3, bob = [piv[0] + L * Math.sin(phi), piv[1] - L * Math.cos(phi), 0];
      s.box([0, -1.55, 0], [8, 0.2, 5], '#1a2348', 1, { bias: 60 });
      s.line([-1.6, 4.2, 0], [1.6, 4.2, 0], 0.1, '#b8c4ee'); s.line([-1.6, 4.2, 0], [-1.6, -1.45, 0], 0.07, '#8a96c8'); s.line([1.6, 4.2, 0], [1.6, -1.45, 0], 0.07, '#8a96c8');
      s.sphere(piv, 0.1, '#fff');
      s.line(piv, bob, 0.035, '#e6ecff');
      s.cyl([bob[0], bob[1] - 0.2, 0], 0.22, 0.4, '#ff3b3b', 1, { seg: 14 }); s.cyl([bob[0], bob[1] + 0.2, 0], 0.22, 0.4, '#2d6bff', 1, { seg: 14 });
      s.text([bob[0] + 0.5, bob[1] - 0.2, 0], 'N', '#ff9a9a', 13);
      const sc = [0, -0.55, 0], coil = helix(sc, 'y', 0.9, 1.3, 9, 160);
      const pw = P.I / 5; s.path(coil, 0.06, mix('#c8a070', '#ffdc6a', pw), 1);
      if (pw > 0.02) { s.sphere(sc, 1.0, '#ffd34a', { alpha: 0.1 + 0.1 * pw, glow: 0.8 }); for (let k = 0; k < 4; k++) s.arrow([0, -0.1 + k * 0.0, 0], [0, 0.9 + pw * 0.6, 0], 'rgba(255,220,120,.5)', 0.02, 0); }
      s.arrow([0, 0.35, 0], [0, 0.35 + 0.6 + pw * 0.9, 0], '#ffe08a', 0.04);
      s.text([1.6, -0.5, 0.2], `I = ${f(P.I, 1)} A`, '#ffe08a', 14, 'left');
      return [
        ['Period T', 'الزمن الدوري T', `${f(T, 3)} s`],
        ['1 / T²', '1 / T²', `${f(inv, 4)} s⁻²`],
        ['Slope = mₚμ₀N/(4π² l m S)', 'الميل', `${slope.toExponential(2)}`],
        ['Intercept = g / 4π²l', 'التقاطع g / 4π²l', `${f(icpt, 4)}`],
        ['g from intercept = 4π² l · icpt', 'g من التقاطع', `${f(icpt * 4 * Math.PI ** 2 * l, 2)} m/s²`],
        ['mₚ from slope', 'mₚ من الميل', `${f(slope * 4 * Math.PI ** 2 * l * m * S / (MU0 * Nn), 1)} A·m`],
      ];
    },
    hud(g, W, H, st, P) {
      const l = 1, m = 0.05, S = 0.15, Nn = 500, slope = P.mp * MU0 * Nn / (4 * Math.PI ** 2 * l * m * S), icpt = 9.8 / (4 * Math.PI ** 2 * l);
      const ymax = icpt + slope * 5 + 0.03;
      plot(g, 12, H - 150, 240, 138, { title: '1/T² vs I  (record points!)', xmin: 0, xmax: 5, ymin: 0, ymax, ymaxLabel: f(ymax, 2), series: [{ pts: [[0, icpt], [5, icpt + slope * 5]], col: '#ffc860', dash: [5, 4], w: 1.5 }], dots: [...st.rec.map((p) => ({ x: p[0], y: p[1], col: '#7ff0c0', r: 4 })), { x: P.I, y: slope * P.I + icpt, col: '#ffe08a', r: 5 }], xLabel: 'I (A)' });
    },
  };

  /* ================= 8. INDUCTANCE ================= */
  const induct = {
    id: 8, color: '#c026d3', icon: '🔄',
    params: [
      { id: 'f', en: 'Frequency f', ar: 'التردد f', min: 10, max: 500, step: 10, val: 50, unit: 'Hz' },
      { id: 'Ip', en: 'Primary current I₀', ar: 'تيار الابتدائي I₀', min: 0.5, max: 5, step: 0.1, val: 2, unit: 'A' },
      { id: 'N2', en: 'Secondary turns N₂', ar: 'لفات الثانوي N₂', min: 50, max: 500, step: 10, val: 200, unit: '' },
      { id: 'A', en: 'Coil area A', ar: 'مساحة الملف A', min: 5, max: 50, step: 1, val: 20, unit: 'cm²' },
    ],
    view: [0.25, 0.4, 16, [0, 0.4, 0]],
    init(st) { st.t = 0; st.hist = []; st.acc = 0; },
    step(s, st, P, dt) {
      const vis = P.f / 50 * 0.35; // slow-motion visual frequency (Hz)
      st.t += dt; const wv = TAU * vis, ph = Math.cos(wv * st.t), dph = -Math.sin(wv * st.t);
      const N1 = 100, lp = 0.2, B0 = MU0 * N1 * P.Ip / lp, Phi0 = B0 * P.A * 1e-4, w = TAU * P.f, em = P.N2 * Phi0 * w;
      st.acc += dt; if (st.acc > 0.04) { st.acc = 0; st.hist.push([st.t, ph, -dph]); if (st.hist.length > 160) st.hist.shift(); }
      s.box([0, -1.7, 0], [14, 0.2, 5], '#1a2348', 1, { bias: 60 });
      const pc = [-3.2, 0.4, 0], sc = [3.2, 0.4, 0];
      s.path(helix(pc, 'x', 1.0, 1.7, 14, 200), 0.05, '#ff9d4a'); s.path(helix(sc, 'x', 1.0, 1.7, Math.min(24, 8 + P.N2 / 30), 220), 0.05, '#6ad4ff');
      s.text([-3.2, 1.8, 0], 'Primary', '#ffb877', 13); s.text([3.2, 1.8, 0], 'Secondary', '#8adcff', 13);
      // field lines (dipole-like) between the coils
      const col = ph >= 0 ? '#ff8a5c' : '#5caaff', a = 0.2 + 0.7 * Math.abs(ph);
      [0.45, 1.3, 2.3, 3.3].forEach((bb, li) => {
        for (let phi = 0; phi < 180; phi += 60) {
          const p0 = phi * Math.PI / 180, pts = [];
          for (let i = 0; i <= 70; i++) { const u = i / 70 * TAU; pts.push([5.4 * Math.cos(u), 0.4 + bb * Math.sin(u) * Math.cos(p0), bb * Math.sin(u) * Math.sin(p0)]); }
          s.path(pts, 0.016, col, a * (1 - li * 0.14));
          const dir = ph >= 0 ? 1 : -1, L2 = plen(pts);
          for (let k = 0; k < 3; k++) s.sphere(along(pts, (((dir * st.t * (0.25 + vis * 0.6) + k / 3 + li * 0.13 + phi / 360) % 1) + 1) % 1 * L2, false), 0.06, '#fff', { glow: 0.5, alpha: Math.abs(ph) });
        }
      });
      // source + voltmeter
      s.path([[-4.4, 0.4, 0], [-4.6, -1.0, 0], [-1.9, -1.0, 0], [-2.0, 0.4, 0]], 0.04, copper);
      s.cyl([-3.2, -1.0, 0], 0.5, 0.15, '#2a3a7a', 1, { axis: 'z', seg: 24 }); s.text([-3.2, -1.0, 0.2], '∿', '#ffe08a', 22);
      s.path([[4.4, 0.4, 0], [4.6, -1.0, 0], [2.0, -1.0, 0], [2.0, 0.4, 0]], 0.04, copper);
      s.cyl([3.2, -1.0, 0], 0.6, 0.15, '#10173a', 1, { axis: 'z', seg: 24 }); s.text([3.2, -1.55, 0.2], 'V', '#cfe0ff', 13);
      const na = Math.PI / 2 - (-dph) * 0.9; s.line([3.2, -1.0, 0.12], [3.2 + Math.cos(na) * 0.5, -1.0 + Math.sin(na) * 0.5, 0.14], 0.045, '#ff5a5a');
      const emv = em;
      return [
        ['Field B₀ = μ₀N₁I₀ / l', 'المجال B₀ = μ₀N₁I₀ / l', `${f(B0 * 1e3, 2)} mT`],
        ['Max flux Φ₀ = B₀·A', 'أقصى فيض Φ₀ = B₀·A', `${f(Phi0 * 1e6, 2)} μWb`],
        ['ω = 2πf', 'ω = 2πf', `${f(w, 0)} rad/s`],
        ['Max emf ε = N₂·B₀·A·ω', 'أقصى ق.د.ك ε', emv >= 1 ? `${f(emv, 2)} V` : `${f(emv * 1000, 1)} mV`],
        ['μ₀ = B₀·l / (N₁ I₀)', 'μ₀ = B₀·l / (N₁I₀)', `${(B0 * lp / (N1 * P.Ip)).toExponential(3)} H/m`],
        ['Instant emf now', 'ق.د.ك اللحظية', `${f(-dph * emv, emv >= 1 ? 2 : 3)} ${emv >= 1 ? 'V' : 'V'}`],
      ];
    },
    hud(g, W, H, st) {
      if (st.hist.length < 2) return;
      const t0 = st.hist[0][0], t1 = st.hist[st.hist.length - 1][0] + 0.001;
      plot(g, 12, H - 150, 260, 138, { title: 'Flux Φ (blue)  &  emf ε (orange)', xmin: t0, xmax: t1, ymin: -1.1, ymax: 1.1, ymaxLabel: '+', yminLabel: '−', series: [{ pts: st.hist.map((h) => [h[0], h[1]]), col: '#5caaff' }, { pts: st.hist.map((h) => [h[0], h[2]]), col: '#ff9a4c' }], xLabel: 'time (slow motion)' });
    },
  };

  global.SIMS = [joule, bridge, leak, kirch, tang, magneto, pend, induct];
})(window);

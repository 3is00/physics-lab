/* App shell: routing, language, controls, render loop */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  let lang = 'ar';
  try { lang = localStorage.getItem('lang') || 'ar'; } catch (e) { }
  const app = $('#app');
  let raf = 0, current = null;

  const T = (en, ar) => (lang === 'ar' ? ar : en);
  const UI = {
    home: ['Home', 'الرئيسية'], start: ['Start exploring', 'ابدأ الاستكشاف'], drag: ['Drag to rotate · scroll to zoom', 'اسحب للتدوير · العجلة للتكبير'],
    reset: ['Reset view', 'إعادة المشهد'], pause: ['Pause', 'إيقاف'], play: ['Play', 'تشغيل'], controls: ['Controls', 'التحكم'], live: ['Live readings', 'القراءات المباشرة'],
    aim: ['Aim', 'الهدف'], steps: ['How it works', 'خطوات التجربة'], law: ['The law', 'القانون'], tip: ['Try this', 'جرّب ده'], prev: ['Previous', 'السابقة'], next: ['Next', 'التالية'],
    heroTitle: ['Physics Lab', 'معمل الفيزياء'], heroSub: ['8 interactive 3D experiments · PHYS 101 Electricity & Magnetism', '8 تجارب تفاعلية ثلاثية الأبعاد · فيزياء 101 كهربية ومغناطيسية'],
    note: ['Made by 3isa — first-year student, with help from AI models. Mistakes are possible — thank you!', 'تنبيه: هذا العمل تنفيذ 3isa من الفرقة الأولى وتم الاستعانة ببعض نماذج الـ AI ويبدو أنه هناك احتمال للخطأ وشكراً'],
    exps: ['The experiments', 'التجارب'], simNote: ['Educational simulation — numbers are illustrative.', 'محاكاة تعليمية — الأرقام توضيحية.'],
  };
  const u = (k) => T(UI[k][0], UI[k][1]);

  function setLang(l) { lang = l; try { localStorage.setItem('lang', l); } catch (e) { } document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; route(); }

  function topbar() {
    const b = el('header', 'top');
    const nav = el('nav', 'chips');
    nav.appendChild(el('a', 'brand', `<span class="logo">⚛</span><b>${u('heroTitle')}</b>`)); nav.firstChild.href = '#/';
    const row = el('div', 'chiprow');
    CONTENT.forEach((c, i) => { const a = el('a', 'chip', `<span>${SIMS[i].icon}</span><em>${i + 1}</em>`); a.href = `#/exp/${i + 1}`; a.title = T(c.en, c.ar); a.style.setProperty('--ac', SIMS[i].color); a.dataset.i = i + 1; row.appendChild(a); });
    nav.appendChild(row);
    const lb = el('button', 'lang', lang === 'ar' ? 'EN' : 'عربي'); lb.onclick = () => setLang(lang === 'ar' ? 'en' : 'ar');
    b.appendChild(nav); b.appendChild(lb); return b;
  }

  function stop() { cancelAnimationFrame(raf); current = null; window.onresize = null; }

  function home() {
    stop(); app.innerHTML = ''; app.appendChild(topbar());
    const hero = el('section', 'hero');
    hero.innerHTML = `<canvas id="hc"></canvas><div class="heroTxt"><h1>${u('heroTitle')}</h1><p>${u('heroSub')}</p><a class="cta" href="#/exp/1">${u('start')} →</a></div>`;
    app.appendChild(hero);
    const warn = el('div', 'note', '⚠ ' + u('note')); app.appendChild(warn);
    app.appendChild(el('h2', 'sect', u('exps')));
    const grid = el('section', 'grid');
    CONTENT.forEach((c, i) => {
      const a = el('a', 'card', `<div class="ic">${SIMS[i].icon}</div><div class="n">${String(i + 1).padStart(2, '0')}</div><h3>${T(c.en, c.ar)}</h3><p>${T(c.subEn, c.subAr)}</p><span class="go">3D ▸</span>`);
      a.href = `#/exp/${i + 1}`; a.style.setProperty('--ac', SIMS[i].color); grid.appendChild(a);
    });
    app.appendChild(grid);
    app.appendChild(el('footer', 'foot', 'PHYS 101 · Ain Shams University · ' + u('simNote')));
    // hero atom
    const cv = $('#hc'), sc = new Eng.Scene(cv); sc.setView(0.3, 0.35, 9, [0, 0, 0]);
    let t = 0, last = performance.now(); const orb = [[0, 0.9, 2.6, '#5aa8ff'], [1.05, 0.9, 2.6, '#ff8a5c'], [2.1, 0.9, 2.6, '#7ff0c0']];
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; sc.yaw += dt * 0.25;
      sc.begin();
      orb.forEach(([rot, a, b, col], k) => {
        const pts = []; for (let i = 0; i <= 80; i++) { const th = i / 80 * Math.PI * 2, x = Math.cos(th) * b, z = Math.sin(th) * a * 1.6; pts.push([x * Math.cos(rot) - z * Math.sin(rot), z * 0.0 + (k - 1) * 0.0 + Math.sin(rot * 2) * 0.0, x * Math.sin(rot) + z * Math.cos(rot)]); }
        const tilt = pts.map((p) => [p[0], p[2] * Math.sin(0.6 + k * 0.5) , p[2] * Math.cos(0.6 + k * 0.5)]);
        sc.path(tilt, 0.025, col, 0.55, true);
        const th = t * (1.2 + k * 0.3) + k * 2, x = Math.cos(th) * b, z = Math.sin(th) * a * 1.6;
        const p = [x * Math.cos(rot) - z * Math.sin(rot), 0, x * Math.sin(rot) + z * Math.cos(rot)];
        sc.sphere([p[0], p[2] * Math.sin(0.6 + k * 0.5), p[2] * Math.cos(0.6 + k * 0.5)], 0.17, col, { glow: 1 });
      });
      for (let i = 0; i < 7; i++) { const a = i * 2.4; sc.sphere([Math.cos(a) * 0.22, Math.sin(a * 1.3) * 0.22, Math.sin(a) * 0.22], 0.2, i % 2 ? '#ff6a6a' : '#7ab8ff', { glow: 0.2 }); }
      sc.render(); raf = requestAnimationFrame(loop);
    };
    window.onresize = () => sc.resize(); sc.resize(); raf = requestAnimationFrame(loop);
  }

  function exp(i) {
    stop(); const sim = SIMS[i - 1], C = CONTENT[i - 1]; app.innerHTML = ''; app.appendChild(topbar());
    app.style.setProperty('--ac', sim.color);
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', +c.dataset.i === i));
    const wrap = el('main', 'lab');
    wrap.innerHTML = `
      <section class="stage"><canvas id="cv"></canvas><div class="hint">${u('drag')}</div>
        <div class="tools"><button id="bReset">${u('reset')}</button><button id="bPause">${u('pause')}</button></div></section>
      <aside class="panel">
        <div class="ph"><span class="big">${sim.icon}</span><div><h2>${String(i).padStart(2, '0')} · ${T(C.en, C.ar)}</h2><small>${T(C.subEn, C.subAr)}</small></div></div>
        <div class="box"><h4>${u('controls')}</h4><div id="ctl"></div><div id="btns" class="btns"></div></div>
        <div class="box live"><h4>${u('live')}</h4><div id="out"></div></div>
        <div class="box"><h4>${u('law')}</h4><div class="formula">${C.formula}</div></div>
        <div class="box"><h4>${u('aim')}</h4><p>${T(C.aimEn, C.aimAr)}</p></div>
        <div class="box"><h4>${u('steps')}</h4><ol>${T(C.stepsEn, C.stepsAr).map((s) => `<li>${s}</li>`).join('')}</ol></div>
        <div class="box tip"><h4>💡 ${u('tip')}</h4><p>${T(C.tipEn, C.tipAr)}</p></div>
        <div class="pn">${i > 1 ? `<a href="#/exp/${i - 1}">${lang === 'ar' ? '→' : '←'} ${u('prev')}</a>` : '<span></span>'}${i < 8 ? `<a href="#/exp/${i + 1}">${u('next')} ${lang === 'ar' ? '←' : '→'}</a>` : '<span></span>'}</div>
      </aside>`;
    app.appendChild(wrap);
    const P = {}, st = {}; sim.params.forEach((p) => (P[p.id] = p.val));
    sim.init(st);
    const ctl = $('#ctl'), inputs = {};
    const api = { set(id, v) { P[id] = v; inputs[id].range.value = v; inputs[id].val.textContent = fmt(sim.params.find((p) => p.id === id), v); } };
    const fmt = (p, v) => `${(+v).toFixed(p.step < 1 ? (p.step < 0.1 ? 2 : 1) : 0)} ${p.unit}`;
    sim.params.forEach((p) => {
      const row = el('div', 'row'); const lab = el('label', '', T(p.en, p.ar)); const val = el('b', '', fmt(p, p.val));
      const rg = el('input'); rg.type = 'range'; rg.min = p.min; rg.max = p.max; rg.step = p.step; rg.value = p.val;
      rg.oninput = () => { P[p.id] = +rg.value; val.textContent = fmt(p, +rg.value); };
      const top = el('div', 'rt'); top.appendChild(lab); top.appendChild(val); row.appendChild(top); row.appendChild(rg); ctl.appendChild(row); inputs[p.id] = { range: rg, val };
    });
    (sim.buttons || []).forEach((b) => { const bt = el('button', 'act', T(b.en, b.ar)); bt.onclick = () => b.fn(st, P, api); $('#btns').appendChild(bt); });
    const cv = $('#cv'), scn = new Eng.Scene(cv); scn.setView(...sim.view);
    let paused = false, last = performance.now(), outAcc = 1;
    $('#bReset').onclick = () => scn.resetView();
    $('#bPause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? u('play') : u('pause'); };
    const outEl = $('#out'); let outRows = null;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      scn.begin();
      let out = []; try { out = sim.step(scn, st, P, paused ? 0 : dt) || []; } catch (e) { console.error(e); }
      scn.render();
      if (sim.hud) { try { sim.hud(scn.g, scn.W, scn.H, st, P); } catch (e) { console.error(e); } }
      outAcc += dt;
      if (outAcc > 0.1) {
        outAcc = 0;
        if (!outRows || outRows.length !== out.length) { outEl.innerHTML = ''; outRows = out.map(() => { const r = el('div', 'ro', '<span></span><b></b>'); outEl.appendChild(r); return r; }); }
        out.forEach((o, k) => { outRows[k].firstChild.textContent = T(o[0], o[1]); outRows[k].lastChild.textContent = o[2]; });
      }
      raf = requestAnimationFrame(loop);
    };
    window.onresize = () => scn.resize(); scn.resize(); raf = requestAnimationFrame(loop);
    window.scrollTo(0, 0);
  }

  function route() {
    const m = location.hash.match(/#\/exp\/(\d)/);
    if (m && +m[1] >= 1 && +m[1] <= 8) exp(+m[1]); else home();
  }
  window.addEventListener('hashchange', route);
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  route();
})();

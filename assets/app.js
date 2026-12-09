/* Interactive parts of the project page. No external libraries other than KaTeX (vendored). */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RED = '#8c1515', INK = '#1d1b1a', MUTED = '#5d5855', LINE = '#e7e0db';
  const COL = { uniform: '#6b7280', gat: '#8c1515', centred: '#7a4fa3', projected: '#1f6fb2' };
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  /* ---------- canvas helper: crisp on every screen, redraws when the container width changes ---------- */
  function mkCanvas(canvas, aspect, drawFn) {
    const o = { canvas, W: 0, H: 0, dpr: 1, drawFn };
    o.resize = function () {
      const w = Math.max(220, Math.floor(canvas.parentElement.clientWidth));
      const a = typeof aspect === 'function' ? aspect(w) : aspect;
      const h = Math.round(w / a);
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      o.W = w; o.H = h; o.dpr = dpr; o.draw();
    };
    o.draw = function () {
      const ctx = canvas.getContext('2d');
      ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
      ctx.clearRect(0, 0, o.W, o.H);
      o.drawFn(ctx, o.W, o.H);
    };
    if (window.ResizeObserver) {
      new ResizeObserver(function () { if (Math.abs(canvas.parentElement.clientWidth - o.W) > 1) o.resize(); }).observe(canvas.parentElement);
    } else window.addEventListener('resize', o.resize);
    o.resize();
    return o;
  }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function fmt(x, n) { return (Math.round(x * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n); }
  function onVisible(el, fn, margin) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver(function (es) { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin || '200px' });
    io.observe(el);
  }
  function text(ctx, s, x, y, size, color, align, weight, halo) {
    ctx.font = (weight || '400') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
    if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color || INK;
    ctx.fillText(s, x, y);
  }

  /* ---------- maths rendering ---------- */
  function renderMath() {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
      // Display equations scroll inside their own box on narrow screens.
      $$('.katex-display').forEach(function (e) { e.style.overflowX = 'auto'; e.style.overflowY = 'hidden'; });
    }
  }

  /* ---------- hero: drifting graph ---------- */
  function hero() {
    const c = $('#heroBg'); if (!c) return;
    let nodes = [], W = 0, H = 0, dpr = 1, raf = 0;
    function setup() {
      const r = c.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = W * dpr; c.height = H * dpr;
      const n = Math.max(18, Math.min(46, Math.round(W * H / 14000)));
      nodes = Array.from({ length: n }, function () { return { x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22, r: 1.6 + Math.random() * 2.2 }; });
    }
    function frame() {
      const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const R = Math.min(190, Math.max(110, W / 6));
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < R) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - dd / R)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      nodes.forEach(function (a) { ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.2832); ctx.fill(); });
      if (!reduceMotion) raf = requestAnimationFrame(frame);
    }
    setup(); frame();
    let t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { cancelAnimationFrame(raf); setup(); frame(); }, 200); });
  }

  /* ---------- scroll reveal and active navigation ---------- */
  function reveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(e => io.observe(e));
  }
  function activeNav() {
    const links = $$('.navlinks a'); const map = {};
    links.forEach(a => { map[a.getAttribute('href').slice(1)] = a; });
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && map[e.target.id]) {
          links.forEach(a => a.classList.remove('active')); map[e.target.id].classList.add('active');
          const a = map[e.target.id], box = a.parentElement;
          if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: a.offsetLeft - 40, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(map).forEach(id => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* =====================================================================================
     1. Demo: the messages of one attention layer
     ===================================================================================== */
  function demo() {
    const S = window.RankSim; if (!S) return;
    const root = $('#demoApp'); if (!root) return;
    const N = 2000, F = 32;
    const MODES = {
      uniform: { name: 'Uniform attention', text: 'Every node averages its neighbours with equal weights. The directions of the values stay spread out, so the stable rank stays close to the stable rank sr(W) of the weight matrix (Theorem 3.2).' },
      gat: { name: 'GAT', text: 'Each neighbour is weighted by a score computed from the same features that are averaged. The messages approach one line as the expected degree d grows, and the stable rank approaches 1 (Theorem 4.3).' },
      centred: { name: 'GAT, centred', text: 'The mean message is subtracted. The receiver-dependent part of the messages still lies along the same direction, so the stable rank still falls as d grows (Proposition 5.6).' },
      projected: { name: 'GAT, projected values', text: 'The values are projected off the two directions that the scores read, then averaged with the unchanged attention weights, then centred. On sparse graphs the stable rank stays near sr(W⊥) (Theorem 6.2).' }
    };
    const st = { seed: 11, mode: 'gat', v: 40, r: 1.5, model: null, ref: null, sample: null, busy: false };
    const dOf = v => 5 * Math.pow(16, v / 100);
    const cur = { xy: null, spec: new Float64Array(16), sr: 1 };
    let tgt = { xy: null, spec: new Float64Array(16), sr: 1 };
    let anim = 0, animStart = 0;
    let sweepData = null;

    const elD = $('#dSlider'), elR = $('#rSlider'), elDv = $('#dVal'), elRv = $('#rVal');
    const elSr = $('#srVal'), elWhat = $('#srWhat'), elRef = $('#srRef'), elDeg = $('#degVal');
    const cloud = mkCanvas($('#cloudCanvas'), w => (w < 520 ? 1.0 : 1.12), drawCloud);
    const bars = mkCanvas($('#barsCanvas'), w => (w < 520 ? 1.15 : 1.12), drawBars);
    const sweepC = mkCanvas($('#sweepCanvas'), w => (w < 520 ? 1.05 : 1.9), drawSweep);

    function normalise(xy) {
      const n = xy.length / 2, rad = new Float32Array(n);
      for (let i = 0; i < n; i++) rad[i] = Math.hypot(xy[2 * i], xy[2 * i + 1]);
      const sorted = Array.from(rad).sort((a, b) => a - b), L = sorted[Math.floor(0.995 * (n - 1))] || 1;
      // fix the sign of the first axis so that the cloud sits on the right, and of the second so that its skew is positive
      let mx = 0, sk = 0; for (let i = 0; i < n; i++) { mx += xy[2 * i]; }
      const sx = mx >= 0 ? 1 : -1;
      for (let i = 0; i < n; i++) { const y = xy[2 * i + 1]; sk += y * y * y; }
      const sy = sk >= 0 ? 1 : -1;
      const out = new Float32Array(2 * n);
      for (let i = 0; i < n; i++) { out[2 * i] = sx * xy[2 * i] / L; out[2 * i + 1] = sy * xy[2 * i + 1] / L; }
      return out;
    }
    function ensureModel() {
      if (st.model) return;
      st.model = S.makeModel(st.seed, { N, F });
      st.ref = S.referenceRanks(st.model);
    }
    function compute(animate) {
      ensureModel();
      const d = dOf(st.v);
      st.sample = S.makeSample(st.model, d, st.r);
      const M = S.messages(st.sample, st.mode, 0.2);
      const a = S.analyse(M, N, F);
      const xy = normalise(S.project2(M, N, F, a.vecs));
      const spec = new Float64Array(16); for (let i = 0; i < 16; i++) spec[i] = a.spec[i];
      tgt = { xy, spec, sr: a.sr };
      if (!cur.xy) { cur.xy = new Float32Array(xy); cur.spec.set(spec); cur.sr = a.sr; animate = false; }
      elDv.textContent = fmt(d, 1); elRv.textContent = fmt(st.r, 2);
      elDeg.textContent = fmt(st.sample.meanDegree, 1);
      elRef.textContent = 'sr(W) = ' + fmt(st.ref.srW, 2) + ', sr(W⊥) = ' + fmt(st.ref.srWperp, 2) + ' for this draw';
      elWhat.textContent = MODES[st.mode].text;
      if (animate && !reduceMotion) {
        const from = { xy: new Float32Array(cur.xy), spec: new Float64Array(cur.spec), sr: cur.sr };
        animStart = performance.now(); cancelAnimationFrame(anim);
        const step = function (now) {
          const t = Math.min(1, (now - animStart) / 520), k = ease(t);
          for (let i = 0; i < cur.xy.length; i++) cur.xy[i] = from.xy[i] + (tgt.xy[i] - from.xy[i]) * k;
          for (let i = 0; i < 16; i++) cur.spec[i] = from.spec[i] + (tgt.spec[i] - from.spec[i]) * k;
          cur.sr = from.sr + (tgt.sr - from.sr) * k;
          paint();
          if (t < 1) anim = requestAnimationFrame(step);
        };
        anim = requestAnimationFrame(step);
      } else {
        cur.xy.set(tgt.xy); cur.spec.set(tgt.spec); cur.sr = tgt.sr; paint();
      }
    }
    function paint() {
      elSr.textContent = fmt(cur.sr, 2);
      elSr.classList.toggle('low', cur.sr < 2);
      cloud.draw(); bars.draw();
    }

    function drawCloud(ctx, W, H) {
      const pad = 10, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - pad;
      ctx.strokeStyle = LINE; ctx.lineWidth = 1;
      [0.5, 1].forEach(function (f) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, 6.2832); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
      if (!cur.xy) { text(ctx, 'Computing…', cx, cy, 14, MUTED, 'center'); return; }
      ctx.fillStyle = COL[st.mode]; ctx.globalAlpha = 0.33;
      const n = cur.xy.length / 2, rr = W < 480 ? 2.0 : 2.4;
      for (let i = 0; i < n; i++) {
        ctx.beginPath(); ctx.arc(cx + cur.xy[2 * i] * R * 0.97, cy - cur.xy[2 * i + 1] * R * 0.97, rr, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 6.2832); ctx.fill();
      text(ctx, 'zero message', cx + 7, cy - 7, 11, MUTED, 'left', '400', true);
      // corner arrows naming the two axes
      const ax = 16, ay = H - 16;
      ctx.strokeStyle = MUTED; ctx.fillStyle = MUTED; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 34, ay); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax + 34, ay); ctx.lineTo(ax + 28, ay - 3.5); ctx.lineTo(ax + 28, ay + 3.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(ax, ay - 34); ctx.lineTo(ax - 3.5, ay - 28); ctx.lineTo(ax + 3.5, ay - 28); ctx.fill();
      text(ctx, 'strongest direction', ax + 40, ay + 4, 11, MUTED);
      text(ctx, '2nd', ax + 6, ay - 30, 11, MUTED);
    }
    function drawBars(ctx, W, H) {
      const L = 40, Rm = 10, T = 22, B = 34, pw = W - L - Rm, ph = H - T - B;
      text(ctx, 'bars add up to the stable rank', L, 13, 11.5, MUTED);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.fillStyle = MUTED;
      [0, 0.5, 1].forEach(function (v) {
        const y = T + ph * (1 - v);
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke();
        text(ctx, String(v), L - 6, y + 4, 11, MUTED, 'right');
      });
      const n = 16, gap = Math.max(2, pw / n * 0.22), bw = pw / n - gap;
      ctx.fillStyle = COL[st.mode];
      for (let i = 0; i < n; i++) {
        const h = Math.max(0, Math.min(1, cur.spec[i])) * ph, x = L + i * (pw / n) + gap / 2;
        ctx.fillRect(x, T + ph - h, bw, h);
        if (i % 3 === 0 || i === n - 1) text(ctx, String(i + 1), x + bw / 2, T + ph + 14, 11, MUTED, 'center');
      }
      text(ctx, 'direction, from strongest to weakest', L + pw / 2, H - 6, 11.5, MUTED, 'center');
      ctx.save(); ctx.translate(11, T + ph / 2); ctx.rotate(-Math.PI / 2);
      text(ctx, 'energy relative to direction 1', 0, 0, 11.5, MUTED, 'center'); ctx.restore();
    }

    /* sweep of the expected degree */
    function drawSweep(ctx, W, H) {
      const L = 46, Rm = W < 520 ? 70 : 104, T = 14, B = 44, pw = W - L - Rm, ph = H - T - B;
      const xlo = Math.log(5), xhi = Math.log(80), ylo = Math.log(1), yhi = Math.log(12);
      const X = d => L + pw * (Math.log(d) - xlo) / (xhi - xlo), Y = s => T + ph * (1 - (Math.log(Math.max(s, 1)) - ylo) / (yhi - ylo));
      ctx.strokeStyle = LINE; ctx.lineWidth = 1;
      [1, 2, 4, 8].forEach(function (s) { ctx.beginPath(); ctx.moveTo(L, Y(s)); ctx.lineTo(L + pw, Y(s)); ctx.stroke(); text(ctx, String(s), L - 6, Y(s) + 4, 11, MUTED, 'right'); });
      [5, 10, 20, 40, 80].forEach(function (d) { text(ctx, String(d), X(d), T + ph + 15, 11, MUTED, 'center'); ctx.beginPath(); ctx.moveTo(X(d), T + ph); ctx.lineTo(X(d), T + ph + 4); ctx.stroke(); });
      text(ctx, 'expected degree d (log scale)', L + pw / 2, H - 7, 11.5, MUTED, 'center');
      ctx.save(); ctx.translate(12, T + ph / 2); ctx.rotate(-Math.PI / 2); text(ctx, 'stable rank (log scale)', 0, 0, 11.5, MUTED, 'center'); ctx.restore();
      if (!sweepData) { text(ctx, 'Press “Plot stable rank against degree”', L + pw / 2, T + ph / 2, 13, MUTED, 'center'); return; }
      const shapes = { uniform: 'circle', gat: 'square', centred: 'triangle', projected: 'diamond' };
      const dash = { uniform: [], gat: [], centred: [5, 3], projected: [2, 3] };
      function mark(kind, x, y, s) {
        ctx.beginPath();
        if (kind === 'circle') ctx.arc(x, y, s, 0, 6.2832);
        else if (kind === 'square') ctx.rect(x - s, y - s, 2 * s, 2 * s);
        else if (kind === 'triangle') { ctx.moveTo(x, y - s * 1.2); ctx.lineTo(x + s * 1.1, y + s * .9); ctx.lineTo(x - s * 1.1, y + s * .9); ctx.closePath(); }
        else { ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x + s * 1.1, y); ctx.lineTo(x, y + s * 1.3); ctx.lineTo(x - s * 1.1, y); ctx.closePath(); }
        ctx.fill();
      }
      // reference ranks
      [['srW', COL.uniform, 'sr(W)'], ['srWperp', COL.projected, 'sr(W⊥)']].forEach(function (r, i) {
        const y = Y(sweepData[r[0]]);
        ctx.strokeStyle = r[1]; ctx.globalAlpha = 0.45; ctx.setLineDash([1, 4]); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        if (i === 0) text(ctx, r[2] + ' (limit, uniform)', L + 4, y - 5, 10.5, COL.uniform);
      });
      Object.keys(sweepData.series).forEach(function (m) {
        const pts = sweepData.series[m];
        ctx.strokeStyle = COL[m]; ctx.fillStyle = COL[m]; ctx.lineWidth = 2; ctx.setLineDash(dash[m]);
        ctx.beginPath(); pts.forEach(function (p, i) { const x = X(p.d), y = Y(p.sr); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
        pts.forEach(p => mark(shapes[m], X(p.d), Y(p.sr), 3.4));
        const last = pts[pts.length - 1];
        text(ctx, MODES[m].name.replace('GAT, projected values', 'GAT, projected'), X(last.d) + 9, Y(last.sr) + 4, 11.5, COL[m], 'left', '600');
      });
    }
    function runSweep() {
      const btn = $('#sweepBtn'), msg = $('#sweepMsg');
      if (st.busy) return; st.busy = true; btn.disabled = true;
      const ds = [5, 7, 10, 15, 22, 32, 48, 70], seeds = [101, 102, 103];
      const acc = {}; Object.keys(MODES).forEach(m => { acc[m] = ds.map(() => 0); });
      let srW = 0, srWp = 0, k = 0;
      function one() {
        if (k >= seeds.length) {
          const series = {}; Object.keys(MODES).forEach(m => { series[m] = ds.map((d, i) => ({ d: d, sr: acc[m][i] / seeds.length })); });
          sweepData = { series, srW: srW / seeds.length, srWperp: srWp / seeds.length };
          const g = series.gat.map(p => (p.sr - 1) * p.d), lo = Math.min.apply(null, g), hi = Math.max.apply(null, g);
          msg.textContent = 'For the GAT, (sr − 1)·d stays between ' + fmt(lo, 0) + ' and ' + fmt(hi, 0) + ' over this range, which is consistent with the 1/d rate of Theorem 4.3 (an upper bound, with a constant that depends on the draw). The projected stable rank drifts down at larger d because p = d/N then stops being small, which is the fixed-density regime of the report (Theorem G.3).';
          sweepC.draw(); btn.disabled = false; st.busy = false; btn.textContent = 'Plot again with new draws'; return;
        }
        msg.textContent = 'Computing draw ' + (k + 1) + ' of ' + seeds.length + '…';
        setTimeout(function () {
          const m = S.makeModel(seeds[k] + (sweepData ? 17 : 0), { N, F }), ref = S.referenceRanks(m);
          srW += ref.srW; srWp += ref.srWperp;
          ds.forEach(function (d, i) {
            const s = S.makeSample(m, d, st.r);
            Object.keys(MODES).forEach(function (mo) { acc[mo][i] += S.analyse(S.messages(s, mo, 0.2), N, F).sr; });
          });
          k++; one();
        }, 20);
      }
      one();
    }

    $$('.seg button', root).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.seg button', root).forEach(x => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true'); st.mode = b.dataset.mode; compute(true);
      });
    });
    elD.addEventListener('input', function () { st.v = +elD.value; compute(false); });
    elR.addEventListener('input', function () { st.r = +elR.value / 100; compute(false); });
    $('#newDraw').addEventListener('click', function () { st.seed = (st.seed * 7919 + 13) % 100003; st.model = null; compute(true); });
    $('#sweepBtn').addEventListener('click', runSweep);

    onVisible(root, function () { setTimeout(function () { compute(false); }, 30); }, '300px');
  }

  /* =====================================================================================
     2. Static attention: the query changes how concentrated the weights are, not their order
     ===================================================================================== */
  function staticAttention() {
    const svg = $('#staticSvg'); if (!svg) return;
    const keys = [-1.6, -0.7, 0.2, 0.9, 1.8], lam = 0.2;
    const ns = 'http://www.w3.org/2000/svg';
    const yy = [34, 82, 130, 178, 226], rx = 56, ry = 130, nx = 292;
    const el = (n, a) => { const e = document.createElementNS(ns, n); Object.keys(a || {}).forEach(k => e.setAttribute(k, a[k])); return e; };
    const edges = [], labs = [], ranks = [], wtxt = [];
    keys.forEach(function (k, j) {
      const e = el('line', { x1: rx + 24, y1: ry, x2: nx - 16, y2: yy[j], stroke: RED, 'stroke-linecap': 'round' }); svg.appendChild(e); edges.push(e);
    });
    const recv = el('circle', { cx: rx, cy: ry, r: 24, fill: '#fff', stroke: RED, 'stroke-width': 2.5 }); svg.appendChild(recv);
    const rt = el('text', { x: rx, y: ry + 5, 'text-anchor': 'middle', 'font-size': 15, fill: RED, 'font-family': FONT }); rt.textContent = 'i'; svg.appendChild(rt);
    const rq = el('text', { x: rx, y: ry + 46, 'text-anchor': 'middle', 'font-size': 12, fill: MUTED, 'font-family': FONT }); svg.appendChild(rq);
    keys.forEach(function (k, j) {
      svg.appendChild(el('circle', { cx: nx, cy: yy[j], r: 15, fill: '#fff', stroke: '#6b7280', 'stroke-width': 1.8 }));
      const t = el('text', { x: nx, y: yy[j] + 4.5, 'text-anchor': 'middle', 'font-size': 12, fill: INK, 'font-family': FONT }); t.textContent = 'j' + (j + 1); svg.appendChild(t);
      const kt = el('text', { x: nx + 24, y: yy[j] - 3, 'font-size': 11.5, fill: MUTED, 'font-family': FONT }); kt.textContent = 'key ' + (k > 0 ? '+' : '−') + Math.abs(k).toFixed(1); svg.appendChild(kt);
      const w = el('text', { x: nx + 24, y: yy[j] + 12, 'font-size': 12.5, 'font-weight': 600, fill: RED, 'font-family': FONT }); svg.appendChild(w); wtxt.push(w);
    });
    const slider = $('#staticQ'), out = $('#staticQv'), orderOut = $('#staticOrder'), concOut = $('#staticConc');
    function update() {
      const q = +slider.value;
      const e = keys.map(k => { const t = q + k; return t >= 0 ? t : lam * t; });
      const mx = Math.max.apply(null, e), ex = e.map(v => Math.exp(v - mx)), tot = ex.reduce((a, b) => a + b, 0), a = ex.map(v => v / tot);
      a.forEach(function (v, j) { edges[j].setAttribute('stroke-width', (1 + 15 * v).toFixed(2)); edges[j].setAttribute('stroke-opacity', (0.3 + 0.7 * Math.min(1, v * 2.2)).toFixed(2)); wtxt[j].textContent = 'weight ' + v.toFixed(2); });
      out.textContent = (q > 0 ? '+' : q < 0 ? '−' : '') + Math.abs(q).toFixed(1);
      rq.textContent = 'query ' + (q > 0 ? '+' : q < 0 ? '−' : '') + Math.abs(q).toFixed(1);
      const order = a.map((v, j) => [v, j + 1]).sort((x, y) => y[0] - x[0]).map(x => 'j' + x[1]).join(' > ');
      orderOut.textContent = order;
      const h = a.reduce((s, v) => s + (v > 0 ? -v * Math.log(v) : 0), 0);
      concOut.textContent = fmt(Math.exp(h), 2) + ' of 5';
    }
    slider.addEventListener('input', update); update();
  }

  /* =====================================================================================
     3. Sphere: the weighted mean of the senders lies on the key axis
     ===================================================================================== */
  function sphere() {
    const c = $('#sphereCanvas'); if (!c) return;
    const n = 1500, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    const rng = window.RankSim.mulberry32(5);
    for (let i = 0; i < n; i++) { let a, b, cc, s; do { a = 2 * rng() - 1; b = 2 * rng() - 1; cc = 2 * rng() - 1; s = a * a + b * b + cc * cc; } while (s > 1 || s < 1e-6); s = Math.sqrt(s); X[i] = a / s; Y[i] = b / s; Z[i] = cc / s; }
    const st = { q: 0, lam: 0.2, theta: 0.6, w: new Float32Array(n), m: [0, 0, 0] };
    const keyScale = 2.4, elev = 0.38;
    function weights() {
      let tot = 0, mx = -1e9; const e = new Float32Array(n);
      for (let i = 0; i < n; i++) { const t = st.q + keyScale * Z[i]; e[i] = t >= 0 ? t : st.lam * t; if (e[i] > mx) mx = e[i]; }
      let m0 = 0, m1 = 0, m2 = 0;
      for (let i = 0; i < n; i++) { st.w[i] = Math.exp(e[i] - mx); tot += st.w[i]; }
      for (let i = 0; i < n; i++) { st.w[i] *= n / tot; m0 += st.w[i] * X[i]; m1 += st.w[i] * Y[i]; m2 += st.w[i] * Z[i]; }
      st.m = [m0 / n, m1 / n, m2 / n];
      const ro = $('#sphereOut');
      ro.textContent = 'weighted mean of the senders = (' + fmt(st.m[0], 2) + ', ' + fmt(st.m[1], 2) + ', ' + fmt(st.m[2], 2) + '); the first two coordinates are sampling noise around 0, so the point lies on the key axis';
    }
    function proj(x, y, z, th) {
      const ct = Math.cos(th), s = Math.sin(th), x1 = x * ct - y * s, y1 = x * s + y * ct;
      const ce = Math.cos(elev), se = Math.sin(elev);
      return { sx: x1, sy: z * ce - y1 * se, depth: y1 * ce + z * se };
    }
    const cv = mkCanvas(c, w => (w < 520 ? 1.0 : 1.5), function (ctx, W, H) {
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36;
      const idx = new Uint16Array(n); const dep = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n);
      for (let i = 0; i < n; i++) { const p = proj(X[i], Y[i], Z[i], st.theta); dep[i] = p.depth; sx[i] = p.sx; sy[i] = p.sy; idx[i] = i; }
      const order = Array.from(idx).sort((a, b) => dep[b] - dep[a]);
      // axis behind the points
      const top = proj(0, 0, 1.35, st.theta), bot = proj(0, 0, -1.35, st.theta);
      ctx.strokeStyle = MUTED; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(cx + bot.sx * R, cy - bot.sy * R); ctx.lineTo(cx + top.sx * R, cy - top.sy * R); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'key direction b₂', cx + top.sx * R + 8, cy - top.sy * R + 4, 12, MUTED);
      for (let t = 0; t < n; t++) {
        const i = order[t], wn = st.w[i], k = Math.max(0, Math.min(1, 0.5 + Math.log2(Math.max(wn, 1e-3)) / 5));
        const r = Math.round(232 - (232 - 140) * k), g = Math.round(214 - (214 - 21) * k), b = Math.round(209 - (209 - 21) * k);
        ctx.globalAlpha = 0.45 + 0.4 * (1 - (dep[i] + 1) / 2);
        ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
        ctx.beginPath(); ctx.arc(cx + sx[i] * R, cy - sy[i] * R, (W < 480 ? 1.6 : 2) + 1.6 * Math.min(1, wn / 3), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const pm = proj(st.m[0], st.m[1], st.m[2], st.theta), px = cx + pm.sx * R, py = cy - pm.sy * R;
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 6.5, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 6.2832); ctx.fill();
      text(ctx, 'unweighted mean', cx - 8, cy + 20, 11.5, MUTED, 'right', '400', true);
      text(ctx, 'attention-weighted mean', px + 11, py + (pm.sy > 0.1 ? -8 : 16), 12, INK, 'left', '600', true);
      text(ctx, 'darker and larger points receive more attention', 10, H - 10, 11.5, MUTED);
    });
    $('#sphereQ').addEventListener('input', function (e) { st.q = +e.target.value; $('#sphereQv').textContent = (st.q > 0 ? '+' : st.q < 0 ? '−' : '') + Math.abs(st.q).toFixed(1); weights(); cv.draw(); });
    $('#sphereL').addEventListener('input', function (e) { st.lam = +e.target.value / 100; $('#sphereLv').textContent = st.lam.toFixed(2); weights(); cv.draw(); });
    weights();
    let last = 0, vis = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es.some(e => e.isIntersecting); if (vis) loop(performance.now()); }).observe(c); else vis = true;
    function loop(now) {
      if (!vis) return;
      if (!reduceMotion) { st.theta += (now - last) * 0.00035; }
      last = now; cv.draw();
      if (!reduceMotion) requestAnimationFrame(loop);
    }
    if (reduceMotion) cv.draw(); else requestAnimationFrame(loop);
  }

  /* =====================================================================================
     4. Example (13): uncorrelated, yet dependent
     ===================================================================================== */
  function example() {
    const c1 = $('#exCanvas1'); if (!c1) return;
    const n = 3000, rng = window.RankSim.mulberry32(21), k = new Float64Array(n), v = new Float64Array(n);
    for (let i = 0; i < n; i++) { k[i] = -2 + 4 * rng(); v[i] = 0.5 * k[i] * k[i] - 4 / 3 + (rng() - 0.5); }
    const st = { reg: 'affine', lam: 0.2, fit: null, res: null, w: null, corr: 0 };
    function solve(feat) {
      const p = feat.length, A = Array.from({ length: p }, () => new Float64Array(p)), b = new Float64Array(p);
      for (let i = 0; i < n; i++) { const f = feat.map(g => g(k[i])); for (let a = 0; a < p; a++) { b[a] += f[a] * v[i]; for (let c = 0; c < p; c++) A[a][c] += f[a] * f[c]; } }
      for (let i = 0; i < p; i++) { let piv = i; for (let r = i + 1; r < p; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;[A[i], A[piv]] = [A[piv], A[i]];[b[i], b[piv]] = [b[piv], b[i]];
        for (let r = i + 1; r < p; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < p; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
      const beta = new Float64Array(p); for (let i = p - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < p; c++) s -= A[i][c] * beta[c]; beta[i] = s / A[i][i]; }
      return x => feat.reduce((s, g, a) => s + beta[a] * g(x), 0);
    }
    const feats = { none: [], affine: [() => 1, x => x], quad: [() => 1, x => x, x => x * x] };
    function update() {
      const f = st.reg === 'none' ? (() => 0) : solve(feats[st.reg]);
      st.fit = f; st.res = new Float64Array(n); st.w = new Float64Array(n);
      const lam = st.lam;
      for (let i = 0; i < n; i++) { st.res[i] = v[i] - f(k[i]); st.w[i] = Math.exp(k[i] >= 0 ? k[i] : lam * k[i]); }
      let mr = 0, mw = 0; for (let i = 0; i < n; i++) { mr += st.res[i]; mw += st.w[i]; } mr /= n; mw /= n;
      let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const a = st.res[i] - mr, b = st.w[i] - mw; sxy += a * b; sxx += a * a; syy += b * b; }
      st.corr = sxy / Math.sqrt(sxx * syy);
      $('#exCorr').textContent = fmt(st.corr, 2);
      $('#exCorr').className = Math.abs(st.corr) < 0.08 ? 'sr' : 'sr low';
      $('#exLamV').textContent = st.lam.toFixed(2);
      cv1.draw(); cv2.draw();
    }
    function frame(ctx, W, H, xs, ys, xlo, xhi, ylo, yhi, xl, yl, colorFn, extra) {
      const L = 46, Rm = 10, T = 12, B = 38, pw = W - L - Rm, ph = H - T - B;
      const PX = x => L + pw * (x - xlo) / (xhi - xlo), PY = y => T + ph * (1 - (y - ylo) / (yhi - ylo));
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.strokeRect(L, T, pw, ph);
      if (ylo < 0 && yhi > 0) { ctx.beginPath(); ctx.moveTo(L, PY(0)); ctx.lineTo(L + pw, PY(0)); ctx.stroke(); }
      for (let t = 0; t < n; t += 2) { ctx.globalAlpha = 0.35; ctx.fillStyle = colorFn; ctx.beginPath(); ctx.arc(PX(xs[t]), PY(ys[t]), 1.9, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (extra) extra(ctx, PX, PY);
      text(ctx, xl, L + pw / 2, H - 8, 11.5, MUTED, 'center');
      ctx.save(); ctx.translate(12, T + ph / 2); ctx.rotate(-Math.PI / 2); text(ctx, yl, 0, 0, 11.5, MUTED, 'center'); ctx.restore();
      [xlo, (xlo + xhi) / 2, xhi].forEach(x => text(ctx, fmt(x, x % 1 ? 1 : 0), PX(x), T + ph + 14, 11, MUTED, 'center'));
      [ylo, yhi].forEach(y => text(ctx, fmt(y, 1), L - 6, PY(y) + 4, 11, MUTED, 'right'));
    }
    const cv1 = mkCanvas(c1, w => (w < 520 ? 1.2 : 1.35), function (ctx, W, H) {
      frame(ctx, W, H, k, v, -2, 2, -2, 2.4, 'key k', 'value v', '#6b7280', function (ctx, PX, PY) {
        ctx.strokeStyle = COL.projected; ctx.lineWidth = 2.4; ctx.beginPath();
        for (let i = 0; i <= 80; i++) { const x = -2 + 4 * i / 80, y = st.fit ? st.fit(x) : 0; if (i) ctx.lineTo(PX(x), PY(y)); else ctx.moveTo(PX(x), PY(y)); } ctx.stroke();
        text(ctx, st.reg === 'none' ? 'no regression' : st.reg === 'affine' ? 'affine fit (1, k)' : 'quadratic fit (1, k, k²)', PX(-1.9), PY(2.15), 11.5, COL.projected, 'left', '600');
      });
    });
    const cv2 = mkCanvas($('#exCanvas2'), w => (w < 520 ? 1.2 : 1.35), function (ctx, W, H) {
      const wmax = Math.exp(2);
      frame(ctx, W, H, st.w || k, st.res || v, 0, wmax, -2, 2.4, 'attention weight of the sender', 'residual of the value', COL.gat);
    });
    $$('#exSeg button').forEach(b => b.addEventListener('click', function () {
      $$('#exSeg button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); st.reg = b.dataset.reg; update();
    }));
    $('#exLam').addEventListener('input', function (e) { st.lam = +e.target.value / 100; update(); });
    onVisible(c1, update, '300px');
  }

  /* Example 7.7: a mean-independent residual can still collapse */
  function example77() {
    const s = $('#betaSlider'); if (!s) return;
    function upd() {
      const b = +s.value / 10, big = Math.exp(2 * b), small = Math.exp(-2 * b), sr = 1 + Math.exp(-4 * b);
      $('#betaV').textContent = b.toFixed(1);
      $('#betaSr').textContent = sr.toFixed(3);
      $('#bar1').style.width = '100%'; $('#bar2').style.width = (100 * small / big).toFixed(1) + '%';
    }
    s.addEventListener('input', upd); upd();
  }

  /* =====================================================================================
     5. Experiments: lead of centring and of two regressions over the first 20 epochs
     ===================================================================================== */
  function expChart() {
    const c = $('#expCanvas'); if (!c) return;
    const groups = ['Gaussian block model', 'Wiki-CS', 'roman-empire'];
    const series = [
      { name: 'centring', color: COL.centred, v: [7.6, 17.6, 10.8], e: [2.5, 0.9, 1.1] },
      { name: 'affine regression', color: COL.projected, v: [4.8, 17.4, 9.2], e: [3.0, 1.3, 2.0] },
      { name: 'centred attention kernel', color: '#b8700b', v: [4.7, 17.1, 8.5], e: [2.8, 1.3, 2.0] }
    ];
    mkCanvas(c, w => (w < 520 ? 0.95 : 1.9), function (ctx, W, H) {
      const L = 44, Rm = 8, T = 12, B = W < 520 ? 88 : 76, pw = W - L - Rm, ph = H - T - B, ymax = 22;
      const Y = v => T + ph * (1 - v / ymax);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1;
      [0, 5, 10, 15, 20].forEach(v => { ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke(); text(ctx, String(v), L - 6, Y(v) + 4, 11, MUTED, 'right'); });
      ctx.save(); ctx.translate(12, T + ph / 2); ctx.rotate(-Math.PI / 2); text(ctx, 'points of test accuracy gained', 0, 0, 11.5, MUTED, 'center'); ctx.restore();
      const gw = pw / groups.length, bw = Math.min(46, gw * 0.24), gap = 4;
      groups.forEach(function (g, gi) {
        const x0 = L + gi * gw + gw / 2 - (3 * bw + 2 * gap) / 2;
        series.forEach(function (s, si) {
          const x = x0 + si * (bw + gap), y = Y(s.v[gi]);
          ctx.fillStyle = s.color; ctx.fillRect(x, y, bw, Y(0) - y);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.4; const xm = x + bw / 2;
          ctx.beginPath(); ctx.moveTo(xm, Y(s.v[gi] - s.e[gi])); ctx.lineTo(xm, Y(s.v[gi] + s.e[gi])); ctx.moveTo(xm - 4, Y(s.v[gi] - s.e[gi])); ctx.lineTo(xm + 4, Y(s.v[gi] - s.e[gi])); ctx.moveTo(xm - 4, Y(s.v[gi] + s.e[gi])); ctx.lineTo(xm + 4, Y(s.v[gi] + s.e[gi])); ctx.stroke();
        });
        ctx.font = '12px ' + FONT;
        const cxg = L + gi * gw + gw / 2;
        if (ctx.measureText(g).width > gw - 6 && g.indexOf(' ') > 0) {
          const parts = g.split(' '), mid = Math.ceil(parts.length / 2);
          text(ctx, parts.slice(0, mid).join(' '), cxg, T + ph + 15, 12, INK, 'center');
          text(ctx, parts.slice(mid).join(' '), cxg, T + ph + 29, 12, INK, 'center');
        } else text(ctx, g, cxg, T + ph + 16, 12, INK, 'center');
      });
      // legend, swatch first
      let lx = L, ly = T + ph + 48;
      series.forEach(function (s) {
        ctx.font = '12px ' + FONT; const w = ctx.measureText(s.name).width + 26;
        if (lx + w > W - 4) { lx = L; ly += 16; }
        ctx.fillStyle = s.color; ctx.fillRect(lx, ly - 9, 12, 12); text(ctx, s.name, lx + 17, ly + 1, 12, MUTED); lx += w + 8;
      });
    });
  }

  function copyBib() {
    const b = $('#copyBib'); if (!b) return;
    b.addEventListener('click', function () {
      const t = $('#bibtex').textContent;
      const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy BibTeX'; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, done); else done();
    });
  }

  function init() {
    renderMath();
    hero(); reveal(); activeNav();
    demo(); staticAttention(); sphere(); example(); example77(); expChart(); copyBib();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

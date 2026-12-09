/* Simulation of one graph attention layer at initialisation (setting of the report, Case 2).
   Graph: Erdos-Renyi G(N,p) without self-loops, d = (N-1)p.
   Features: i.i.d. uniform on the sphere of radius r in R^F.
   Layer: e_ij = LeakyReLU(q_i + k_j), q_i = b1.h_i, k_j = b2.h_j, softmax over the neighbours,
   messages = rows of P V with V = H W^T.
   Modes: 'uniform' (P = D^-1 A), 'gat' (P V), 'centred' ((I-J) P V), 'projected' ((I-J) P (I-Pi) V).
   Pure functions, no DOM, so that the same file runs in the browser and in Node. */
(function (root) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* A model is a graph-independent draw: weights, features and one uniform variable per pair of nodes.
     The edge {i,j} is present when U_ij < p, so that raising p only adds edges. */
  function makeModel(seed, opts) {
    opts = opts || {};
    const N = opts.N || 1000, F = opts.F || 32, Fp = opts.Fp || F;
    const rng = mulberry32(seed);
    const W = new Float64Array(Fp * F);       // F' x F, entries N(0, 1/F')
    for (let i = 0; i < W.length; i++) W[i] = gauss(rng) / Math.sqrt(Fp);
    const a1 = new Float64Array(Fp), a2 = new Float64Array(Fp);
    for (let i = 0; i < Fp; i++) { a1[i] = gauss(rng); a2[i] = gauss(rng); }
    const b1 = new Float64Array(F), b2 = new Float64Array(F);   // b = W^T a
    for (let j = 0; j < F; j++) {
      let s1 = 0, s2 = 0;
      for (let i = 0; i < Fp; i++) { s1 += W[i * F + j] * a1[i]; s2 += W[i * F + j] * a2[i]; }
      b1[j] = s1; b2[j] = s2;
    }
    const Hunit = new Float64Array(N * F);    // unit vectors, scaled by r when a sample is drawn
    for (let i = 0; i < N; i++) {
      let nrm = 0;
      for (let j = 0; j < F; j++) { const g = gauss(rng); Hunit[i * F + j] = g; nrm += g * g; }
      nrm = Math.sqrt(nrm);
      for (let j = 0; j < F; j++) Hunit[i * F + j] /= nrm;
    }
    const U = new Float32Array(N * (N - 1) / 2);
    for (let i = 0; i < U.length; i++) U[i] = rng();
    return { N, F, Fp, W, a1, a2, b1, b2, Hunit, U };
  }

  /* A sample fixes the expected degree d and the radius r of the features. */
  function makeSample(model, d, r) {
    const { N, F, Fp, W, b1, b2, Hunit, U } = model;
    const p = Math.min(1, d / (N - 1));
    const H = new Float64Array(N * F), V = new Float64Array(N * Fp);
    const q = new Float64Array(N), k = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let qi = 0, ki = 0;
      for (let j = 0; j < F; j++) {
        const h = r * Hunit[i * F + j];
        H[i * F + j] = h; qi += b1[j] * h; ki += b2[j] * h;
      }
      q[i] = qi; k[i] = ki;
      for (let c = 0; c < Fp; c++) {
        let s = 0;
        for (let j = 0; j < F; j++) s += W[c * F + j] * H[i * F + j];
        V[i * Fp + c] = s;
      }
    }
    const nb = new Array(N);
    for (let i = 0; i < N; i++) nb[i] = [];
    let idx = 0;
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++, idx++) {
        if (U[idx] < p) { nb[i].push(j); nb[j].push(i); }
      }
    }
    let edges = 0;
    for (let i = 0; i < N; i++) edges += nb[i].length;
    return { N, F, Fp, d, p, r, V, q, k, nb, meanDegree: edges / N };
  }

  function leaky(t, lam) { return t >= 0 ? t : lam * t; }

  /* Rows of P applied to a matrix X (N x Fp). mode 'uniform' gives D^-1 A. */
  function applyP(s, X, uniform, lam) {
    const { N, Fp, nb, q, k } = s;
    const out = new Float64Array(N * Fp);
    const w = [];
    for (let i = 0; i < N; i++) {
      const ni = nb[i], di = ni.length;
      if (di === 0) continue;
      let tot = 0;
      if (uniform) {
        for (let t = 0; t < di; t++) w[t] = 1;
        tot = di;
      } else {
        let mx = -Infinity;
        for (let t = 0; t < di; t++) { const e = leaky(q[i] + k[ni[t]], lam); w[t] = e; if (e > mx) mx = e; }
        for (let t = 0; t < di; t++) { w[t] = Math.exp(w[t] - mx); tot += w[t]; }
      }
      for (let t = 0; t < di; t++) {
        const a = w[t] / tot, j = ni[t];
        for (let c = 0; c < Fp; c++) out[i * Fp + c] += a * X[j * Fp + c];
      }
    }
    return out;
  }

  function centreColumns(M, N, Fp) {
    for (let c = 0; c < Fp; c++) {
      let m = 0;
      for (let i = 0; i < N; i++) m += M[i * Fp + c];
      m /= N;
      for (let i = 0; i < N; i++) M[i * Fp + c] -= m;
    }
    return M;
  }

  /* Residual of the columns of V after least squares on the design [1, q, k] across the nodes. */
  function residualOnScores(s) {
    const { N, Fp, V, q, k } = s;
    const X = [new Float64Array(N).fill(1), q, k];
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { let t = 0; for (let i = 0; i < N; i++) t += X[a][i] * X[b][i]; A[a][b] = t; }
    const inv = inv3(A);
    const R = new Float64Array(V);
    for (let c = 0; c < Fp; c++) {
      const rhs = [0, 0, 0];
      for (let a = 0; a < 3; a++) { let t = 0; for (let i = 0; i < N; i++) t += X[a][i] * V[i * Fp + c]; rhs[a] = t; }
      const beta = [0, 0, 0];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) beta[a] += inv[a][b] * rhs[b];
      for (let i = 0; i < N; i++) R[i * Fp + c] -= beta[0] + beta[1] * q[i] + beta[2] * k[i];
    }
    return R;
  }
  function inv3(m) {
    const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
            [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
            [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  }

  function messages(s, mode, lam) {
    lam = lam === undefined ? 0.2 : lam;
    const { N, Fp, V } = s;
    if (mode === 'uniform') return applyP(s, V, true, lam);
    if (mode === 'gat') return applyP(s, V, false, lam);
    if (mode === 'centred') return centreColumns(applyP(s, V, false, lam), N, Fp);
    if (mode === 'projected') return centreColumns(applyP(s, residualOnScores(s), false, lam), N, Fp);
    throw new Error('mode');
  }

  /* Jacobi eigenvalue algorithm for a symmetric matrix (n x n, row-major). Eigenvalues in decreasing order. */
  function eigSym(Ain, n) {
    const A = new Float64Array(Ain);
    const Vv = new Float64Array(n * n);
    for (let i = 0; i < n; i++) Vv[i * n + i] = 1;
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i * n + j] * A[i * n + j];
      if (off < 1e-22) break;
      for (let p = 0; p < n - 1; p++) {
        for (let qq = p + 1; qq < n; qq++) {
          const apq = A[p * n + qq];
          if (Math.abs(apq) < 1e-300) continue;
          const theta = (A[qq * n + qq] - A[p * n + p]) / (2 * apq);
          const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
          const c = 1 / Math.sqrt(t * t + 1), sn = t * c;
          for (let kk = 0; kk < n; kk++) {
            const akp = A[kk * n + p], akq = A[kk * n + qq];
            A[kk * n + p] = c * akp - sn * akq; A[kk * n + qq] = sn * akp + c * akq;
          }
          for (let kk = 0; kk < n; kk++) {
            const apk = A[p * n + kk], aqk = A[qq * n + kk];
            A[p * n + kk] = c * apk - sn * aqk; A[qq * n + kk] = sn * apk + c * aqk;
          }
          for (let kk = 0; kk < n; kk++) {
            const vkp = Vv[kk * n + p], vkq = Vv[kk * n + qq];
            Vv[kk * n + p] = c * vkp - sn * vkq; Vv[kk * n + qq] = sn * vkp + c * vkq;
          }
        }
      }
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[b * n + b] - A[a * n + a]);
    const vals = order.map(i => Math.max(0, A[i * n + i]));
    const vecs = order.map(i => { const v = new Float64Array(n); for (let r = 0; r < n; r++) v[r] = Vv[r * n + i]; return v; });
    return { vals, vecs };
  }

  /* Stable rank of M (N x Fp): ||M||_F^2 / ||M||^2 = (sum of squared singular values) / (largest one). */
  function analyse(M, N, Fp) {
    const G = new Float64Array(Fp * Fp);
    for (let i = 0; i < N; i++) {
      const row = i * Fp;
      for (let a = 0; a < Fp; a++) {
        const x = M[row + a];
        if (x === 0) continue;
        for (let b = a; b < Fp; b++) G[a * Fp + b] += x * M[row + b];
      }
    }
    for (let a = 0; a < Fp; a++) for (let b = 0; b < a; b++) G[a * Fp + b] = G[b * Fp + a];
    const { vals, vecs } = eigSym(G, Fp);
    const tr = vals.reduce((u, v) => u + v, 0);
    const sr = vals[0] > 0 ? tr / vals[0] : NaN;
    const spec = vals.map(v => (vals[0] > 0 ? v / vals[0] : 0));   // s_l^2 / s_1^2, sums to sr
    return { sr, spec, vecs, vals };
  }

  /* Coordinates of the rows of M on the two leading right singular vectors. */
  function project2(M, N, Fp, vecs) {
    const xy = new Float32Array(2 * N);
    for (let i = 0; i < N; i++) {
      let x = 0, y = 0;
      for (let c = 0; c < Fp; c++) { x += M[i * Fp + c] * vecs[0][c]; y += M[i * Fp + c] * vecs[1][c]; }
      xy[2 * i] = x; xy[2 * i + 1] = y;
    }
    return xy;
  }


  /* Reference stable ranks: sr(W) and sr(W_perp), W_perp = W (I - Pi_B) with Pi_B the projector onto span{b1, b2}. */
  function referenceRanks(model) {
    const { F, Fp, W, b1, b2 } = model;
    const n1 = Math.hypot.apply(null, Array.from(b1));
    const e1 = Array.from(b1, x => x / n1);
    let dot = 0; for (let j = 0; j < F; j++) dot += e1[j] * b2[j];
    const r2 = Array.from(b2, (x, j) => x - dot * e1[j]);
    const n2 = Math.hypot.apply(null, r2);
    const e2 = r2.map(x => x / n2);
    const Wp = new Float64Array(Fp * F);
    for (let c = 0; c < Fp; c++) {
      let a = 0, b = 0;
      for (let j = 0; j < F; j++) { a += W[c * F + j] * e1[j]; b += W[c * F + j] * e2[j]; }
      for (let j = 0; j < F; j++) Wp[c * F + j] = W[c * F + j] - a * e1[j] - b * e2[j];
    }
    // sr of a matrix with Fp rows and F columns: use its Gram matrix over the F columns
    return { srW: analyse(W, Fp, F).sr, srWperp: analyse(Wp, Fp, F).sr };
  }

  const api = { referenceRanks, mulberry32, gauss, makeModel, makeSample, messages, analyse, project2, residualOnScores, leaky };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RankSim = api;
})(typeof window !== 'undefined' ? window : globalThis);

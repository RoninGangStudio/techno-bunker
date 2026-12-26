/* ───────────── TECHNO BUNKER · audio: original techno + band analysis ───────────── */
const SR = 44100;
const TRACKS = [ // one original track per work
  { bpm: 132, root: 36.71, seed: 3, kick: [1,0,0,0], stab: [0,0,0,1,0,0,1,0,0,0,0,1,0,0,0,0], notes: [0,0,1,0], q: 7, met: .5 },
  { bpm: 136, root: 41.20, seed: 8, kick: [1,0,0,0], stab: [0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0], notes: [0,3,0,-2], q: 12, met: .8 },
  { bpm: 126, root: 32.70, seed: 5, kick: [1,0,0,0], stab: [0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0], notes: [0,1,0,6], q: 5, met: 1 }
];
async function synth(k) {
  const t = TRACKS[k], bars = 32, s16 = 60 / t.bpm / 4, dur = bars * 16 * s16, X = new OfflineAudioContext(2, Math.round(dur * SR), SR);
  let sd = t.seed * 7919; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const nb = X.createBuffer(1, SR * 2, SR), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const irL = 2.8, ir = X.createBuffer(2, SR * irL, SR); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let lp = 0; for (let i = 0; i < a.length; i++) { const u = i / a.length; lp += (rnd() * 2 - 1 - lp) * (.5 - .42 * u); a[i] = lp * Math.pow(1 - u, 3.2); } }
  const out = X.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 5; out.attack.value = .004; out.release.value = .13; const mg = X.createGain(); mg.gain.value = .92; out.connect(mg).connect(X.destination);
  const G = (v, to = out) => { const g = X.createGain(); g.gain.value = v; g.connect(to); return g; };
  const rev = X.createConvolver(); rev.buffer = ir; rev.connect(G(.55)); const duck = G(1), wet = G(.5, rev);
  const F = (ty, f, q, to) => { const b = X.createBiquadFilter(); b.type = ty; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const env = (g, at, a, v, d) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + a); g.gain.exponentialRampToValueAtTime(.0004, at + a + d); };
  const noise = (at, d, v, ty, f, q, to, off = 0) => { const s = X.createBufferSource(); s.buffer = nb; s.loop = true; const g = G(0, to); s.connect(F(ty, f, q, g)); env(g, at, .001, v, d); s.start(at, off); s.stop(at + d + .05); };
  const sh = X.createWaveShaper(); { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.tanh((i / 512 - 1) * 3.2); sh.curve = c; sh.connect(G(.82)); }
  /* rumble: kick → reverb → low-pass, ducked by the kick */
  const rum = X.createConvolver(); rum.buffer = ir; const rs = X.createWaveShaper(); rs.curve = sh.curve; rum.connect(F('lowpass', 105, 1.2, rs)); const rg = G(.85, duck); rs.connect(F('highpass', 32, .7, rg));
  /* drone */
  for (const [m, v] of [[1, .1], [1.006, .1], [2.003, .035]]) { const o = X.createOscillator(); o.type = 'sawtooth'; o.frequency.value = t.root * m; const f = F('lowpass', 140, 3, G(v, duck)); f.frequency.setValueAtTime(110, 0); f.frequency.linearRampToValueAtTime(420, dur * .5); f.frequency.linearRampToValueAtTime(110, dur); o.connect(f); o.start(0); o.stop(dur); }
  for (let i = 0; i < bars * 16; i++) {
    const at = i * s16, bar = i >> 4, st = i & 15, sec = bar >> 3, brk = bar >= 20 && bar < 24, fill = (bar & 7) === 7 && st >= 12;
    if (t.kick[st & 3] && !brk && !(fill && st === 12)) {
      const o = X.createOscillator(), g = G(0, sh); o.frequency.setValueAtTime(230, at); o.frequency.exponentialRampToValueAtTime(58, at + .045); o.frequency.exponentialRampToValueAtTime(42, at + .28); env(g, at, .001, 1, .33); o.connect(g); g.connect(rum); o.start(at); o.stop(at + .4);
      noise(at, .012, .3, 'highpass', 3000, .7, out); duck.gain.setValueAtTime(.12, at); duck.gain.linearRampToValueAtTime(1, at + s16 * 3);
    }
    if (bar >= 2 && (st & 3) === 2) { noise(at, .07 + .05 * rnd(), .2, 'highpass', 8200, .8, out, rnd()); }
    if (bar >= 8 && (st & 1) && !brk) noise(at, .022, .06 + .05 * rnd(), 'highpass', 10500, .9, out, rnd());
    if ((bar >= 4 && !brk && (st === 4 || st === 12)) || fill && rnd() > .4) { noise(at, .15, .32, 'bandpass', 1900, 1.1, out, rnd()); noise(at + .011, .11, .2, 'bandpass', 2600, 1.3, wet, rnd()); }
    if (t.stab[st] && bar >= 6) { // FM metal hit
      const n = t.root * 4 * 2 ** (t.notes[(bar + (st >> 2)) & 3] / 12), c = X.createOscillator(), m = X.createOscillator(), mg = X.createGain(), g = G(0, wet), f = F('bandpass', 500 + 1500 * (.5 + .5 * Math.sin(bar * .8 + st)), t.q * .3, g); g.connect(G(.55));
      c.frequency.value = n; m.frequency.value = n * 1.414; mg.gain.setValueAtTime(n * 5 * t.met, at); mg.gain.exponentialRampToValueAtTime(1, at + .2); m.connect(mg).connect(c.frequency); c.connect(f); env(g, at, .002, .34, .22); c.start(at); m.start(at); c.stop(at + .35); m.stop(at + .35);
    }
    if (rnd() > .93 && bar >= 4) { const o = X.createOscillator(), g = G(0, wet); o.type = 'square'; o.frequency.value = 900 + rnd() * 3200; env(g, at, .001, .05, .05); o.connect(g); o.start(at); o.stop(at + .1); }
    if (st === 0 && (bar & 7) === 6) { const s = X.createBufferSource(); s.buffer = nb; s.loop = true; const g = G(0, wet), f = F('bandpass', 300, 2, g); f.frequency.setValueAtTime(300, at); f.frequency.exponentialRampToValueAtTime(7000, at + s16 * 32); g.gain.setValueAtTime(.0005, at); g.gain.exponentialRampToValueAtTime(.2, at + s16 * 31); g.gain.linearRampToValueAtTime(0, at + s16 * 32); s.connect(f); s.start(at); s.stop(at + s16 * 32); }
  }
  const b = await X.startRendering(); b.bpm = t.bpm; return b;
}
/* Analysis: 60 readings per second, identical live and on export */
function analyze(buf) {
  const N = 1024, FP = 60, sr = buf.sampleRate, n = Math.max(2, Math.floor(buf.duration * FP)), L = buf.getChannelData(0), R = buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0);
  const re = new Float32Array(N), im = new Float32Array(N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), cs = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sn = Float32Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N)), rv = new Uint16Array(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 10; b++) r |= ((i >> b) & 1) << (9 - b); rv[i] = r; }
  const bands = [[20, 130], [250, 2000], [5000, 14000], [20, 100], [1300, 4200], [7500, 16000]].map(b => b.map(f => Math.max(1, Math.round(f * N / sr)))), E = bands.map(() => new Float32Array(n)), pm = new Float32Array(N / 2), fl = [0, 1, 2].map(() => new Float32Array(n));
  for (let k = 0; k < n; k++) {
    const o = Math.floor(k * sr / FP) - N / 2 | 0; for (let i = 0; i < N; i++) { const j = o + i; re[rv[i]] = j >= 0 && j < L.length ? (L[j] + R[j]) * .5 * win[i] : 0; im[i] = 0; }
    for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const a = i + j, b = a + h, c = cs[j * st], d = -sn[j * st], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
    bands.forEach(([a, b], q) => { let s = 0, f = 0; for (let i = a; i <= b; i++) { const m = Math.sqrt(re[i] * re[i] + im[i] * im[i]); s += m; if (q > 2) f += Math.max(0, m - pm[i]); } E[q][k] = s / (b - a + 1); if (q > 2) fl[q - 3][k] = f / (b - a + 1); });
    for (let i = 0; i < N / 2; i++) pm[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
  }
  const norm = (a, p) => { const s = Float32Array.from(a).sort(), v = s[Math.floor(s.length * p)] || 1e-6; return a.map(x => Math.min(1, x / Math.max(v, 1e-6))); };
  const fol = (a, up, dn) => { let v = 0; return a.map(x => v += (x - v) * (x > v ? up : dn)); };
  const hit = (a, dec, p) => { const x = norm(a, p); let v = 0; return x.map(y => { y = y > .42 ? (y - .42) / .58 : 0; v = Math.max(y, v * dec); return v; }); };
  const lo = fol(norm(E[0], .95), .6, .16), mi = fol(norm(E[1], .97), .5, .12), hi = fol(norm(E[2], .97), .8, .3), ki = hit(fl[0], .86, .97), sn_ = hit(fl[1], .84, .985), ht = hit(fl[2], .7, .97);
  const cum = (a, g) => { const o = new Float64Array(n + 1); for (let i = 0; i < n; i++) o[i + 1] = o[i] + a[i] * g / FP; return o; };
  /* tempo from kick autocorrelation */
  let bpm = buf.bpm; if (!bpm) { let best = 0; const M = Math.min(n, 60 * 60); for (let b = 84; b < 168; b += .5) { const lag = 60 / b * FP; let s = 0; for (let i = 0; i < M - lag * 4 - 1; i++) for (const m of [1, 2, 4]) { const q = i + lag * m, z = q | 0; s += fl[0][i] * (fl[0][z] + (fl[0][z + 1] - fl[0][z]) * (q - z)); } if (s > best) { best = s; bpm = b; } } bpm = bpm || 128; }
  return { n, FP, dur: n / FP, bpm, a: [lo, mi, hi, ki, sn_, ht], k: [cum(ki, 1.6), cum(mi, 1)] };
}
function feat(an, T) { // interpolated values + accumulators that stay continuous across loops
  if (!an) return { A: [.3, .3, .2, 0], B: [0, 0, .3, 0], K: [T * .4, T * .3, T * 2.2, 0] };
  T = Math.max(T, 0); const loops = Math.floor(T / an.dur), x = (T - loops * an.dur) * an.FP, i = Math.min(x | 0, an.n - 1), f = x - i, j = (i + 1) % an.n, g = a => a[i] + (a[j] - a[i]) * f, c = a => loops * a[an.n] + a[i] + (a[i + 1] - a[i]) * f;
  const v = an.a.map(g), be = T * an.bpm / 60; return { A: [v[0], v[1], v[2], v[3]], B: [v[4], v[5], (v[0] + v[1] + v[2]) / 3, be % 1], K: [c(an.k[0]), c(an.k[1]), be, 0] };
}

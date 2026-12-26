/* ───────────── TECHNO BUNKER · direction, interface and export ───────────── */
{
const $ = i => document.getElementById(i), V = { sub: (a, b) => a.map((x, i) => x - b[i]), cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); } };
const WORKS = [
  { id: 'reliquary', name: 'Reliquary', text: 'A reactor of steel ribs beats underground. The kick ignites its core and the flooded hall repeats it.', exp: 1.25, env: 1, aper: 7, tint: [.90, 1.0, 1.08] },
  { id: 'airlock', name: 'Airlock', text: 'Gates that open just before you arrive. Each one is less industrial and more impossible.', exp: 1.35, env: 1, aper: 5, tint: [1.0, 1.0, .98] },
  { id: 'watcher', name: 'Watcher', text: 'A face cut into metal sheets looks at you. The snare breaks it and silence rebuilds it, never completely.', exp: 1.3, env: 1, aper: 7, tint: [.90, 1.05, 1.0] }
];
const hi = true, SCALE_MIN = .6, SCALE_MAX = 1; // always Ultra: only the internal resolution adapts, and never below 60%
let cur = 0, eng, an = [], bufs = [], user = null, T = 0, playing = false, paused = matchMedia('(prefers-reduced-motion:reduce)').matches, ctx, src, t0 = 0, gainN, drag = [0, 0], dragT = [0, 0], scale = SCALE_MAX, busy = true, prev = null, exporting = false, saver = null;
const still = location.search.includes('still');

/* camera: orthonormal basis + focal length */
function look(p, t, z, roll, focus) { const f = V.n(V.sub(t, p)); let r = V.n(V.cross(f, [Math.sin(roll), Math.cos(roll), 0])); return { p, f, r, u: V.cross(r, f), z, focus: focus || Math.hypot(...V.sub(t, p)) }; }
function camera(k, T, f, asp, dg) {
  const s = Math.sin, tall = asp < 1 ? 1 : 0;
  if (k === 0) { const a = .6 + T * .045 + dg[0] * 2.2, r = (tall ? 9.7 : 9) + .6 * s(T * .11), y = 1.75 + .85 * s(T * .083) + dg[1] * 3; return look([Math.cos(a) * r, Math.max(.45, Math.min(y, 5)), Math.sin(a) * r], [0, tall ? 5.1 : 4.5 + .3 * s(T * .07), 0], tall ? .74 : .76, .02 * s(T * .13), r - 1.8); }
  if (k === 1) { const z = 2 + f.K[2] / 8 * 9 + f.K[0] * .22, zz = z % 108, w = .5 - .5 * Math.cos(2 * Math.PI * zz / 108); const c = look([.35 * s(T * .31) + dg[0] * .8, -.35 + .22 * s(T * .23) + dg[1] * .6, zz], [.3 * s(T * .19) + dg[0] * 4, -.15 + dg[1] * 3, zz + 6], tall ? .62 : .72, .07 * s(T * .17) + w * .25 * s(T * .11), 6.5); c.wz = zz; return c; }
  const a = Math.PI / 2 + .5 * s(T * .085) + .2 + dg[0] * 2.2, r = tall ? 9.3 : 7.9 + .5 * s(T * .061); return look([Math.cos(a) * r, .5 + 1.35 * s(T * .071 + 1.) + dg[1] * 4, Math.sin(a) * r], [0, tall ? -.3 : -.35, 0], tall ? .86 : 1.06, .025 * s(T * .1), r - 1.7);
}
function state(k, T, asp, dg = [0, 0]) { const f = feat(user ? user.an : an[k], T), o = WORKS[k]; return { scene: k, T, f, cam: camera(k, T, f, asp, dg), exp: o.exp, envGain: o.env, aper: o.aper, tint: o.tint, envRot: 0 }; }
function link(s, p) { if (!p || p.scene !== s.scene) p = s; if (s.scene === 1 && p.cam.p[2] > s.cam.p[2] + 50) p = { ...p, cam: { ...p.cam, p: [p.cam.p[0], p.cam.p[1], p.cam.p[2] - 108] } }; s.prev = { T: p.T, cam: p.cam, f: p.f }; return s; }

/* interface */
$('works').innerHTML = WORKS.map((o, i) => `<button id="o-${o.id}" data-i="${i}">${o.name}</button>`).join('');
const say = (t, p) => { $('msg').textContent = t || ''; $('load').hidden = !t; $('bar').style.width = (p || 0) * 100 + '%'; };
const fail = e => { console.error(e); busy = true; say(e.message.slice(0, 220)); $('load').classList.add('err'); };
function title(i) { const o = WORKS[i]; $('name').textContent = o.name; $('text').textContent = o.text; document.querySelectorAll('#works button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
async function go(i) {
  if (exporting) return; cur = i; busy = true; title(i); prev = null;
  try {
    if (!an[i]) { say('Composing the track for ' + WORKS[i].name, .15); await tick(); bufs[i] = await synth(i); an[i] = analyze(bufs[i]); }
    say('Compiling the ' + WORKS[i].name + ' shaders. The first time can take a minute.', .55); await tick();
    await eng.load(i, hi); if (cur !== i) return; eng.reset = true; if (!user) { T = 0; if (playing) play(); } say(''); busy = false;
    try { if (location.hash.slice(1) !== WORKS[i].id) location.hash = WORKS[i].id; } catch { }
  } catch (e) { fail(e); }
}
const tick = () => new Promise(r => setTimeout(r, 30));
$('works').onclick = e => { const b = e.target.closest('button'); if (b && +b.dataset.i !== cur) go(+b.dataset.i); };
addEventListener('hashchange', () => { const i = WORKS.findIndex(o => o.id === location.hash.slice(1)); if (i >= 0 && i !== cur) go(i); });

/* audio */
const buffer = () => user ? user.buf : bufs[cur];
function stop() { if (src) { try { src.stop(); } catch { } src = null; } }
function play() {
  if (!ctx) { ctx = new AudioContext(); gainN = ctx.createGain(); gainN.gain.value = .85; gainN.connect(ctx.destination); } ctx.resume(); stop(); if (!buffer()) return;
  src = ctx.createBufferSource(); src.buffer = buffer(); src.loop = true; src.connect(gainN); src.start(ctx.currentTime + .03, T % buffer().duration); t0 = ctx.currentTime + .03 - T; playing = true; paused = false; $('snd').textContent = 'Mute'; $('pause').textContent = 'Pause';
}
$('snd').onclick = () => { if (playing) { stop(); playing = false; $('snd').textContent = 'Sound on'; } else play(); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; if (playing) { if (paused) stop(); else play(); } };
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = ''; const was = busy; busy = true; say('Analyzing ' + f.name, .5); await tick();
  try { const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await f.arrayBuffer()); user = { buf: b, an: analyze(b), name: f.name }; T = 0; prev = null; eng.reset = true; $('track').textContent = `${f.name} · ${Math.round(user.an.bpm)} BPM`; $('own').hidden = false; play(); say(''); }
  catch { say(''); $('track').textContent = 'That file could not be read. Try an MP3 or WAV.'; } busy = was;
};
$('own').onclick = () => { user = null; $('own').hidden = true; $('track').textContent = 'Original track for each work'; go(cur); };
$('hdr').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = '';
  try { eng.buildEnv('user', 0, parseHDR(await f.arrayBuffer())); eng.reset = true; $('hdrn').textContent = f.name; $('hdrx').hidden = false; } catch (x) { $('hdrn').textContent = x.message; }
};
$('hdrx').onclick = () => { eng.gl.deleteTexture(eng.env.user); delete eng.env.user; $('hdrn').textContent = 'Built-in studio for each work'; $('hdrx').hidden = true; };

/* panel */
const FX = { taa: 'Temporal anti-aliasing', mb: 'Velocity motion blur', dof: 'Depth of field', bloom: 'Bloom', ca: 'Lens aberration' };
$('fx').innerHTML = Object.entries(FX).map(([k, v]) => `<label><input type="checkbox" id="fx-${k}" checked>${v}</label>`).join('');
$('fx').onchange = e => { eng.fx[e.target.id.slice(3)] = e.target.checked; };
$('exp').oninput = e => { eng.exposure = 2 ** +e.target.value; };
const panel = v => { $('panel').hidden = !v; $('open').setAttribute('aria-expanded', v); };
$('open').onclick = () => panel($('panel').hidden); $('close').onclick = () => { panel(false); $('open').focus(); };
$('hide').onclick = () => { document.body.classList.add('clean'); }; $('gl').addEventListener('click', () => document.body.classList.remove('clean'));
$('full').onclick = () => { document.documentElement.requestFullscreen?.().catch(() => { }); };
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || exporting) return; const k = e.key.toLowerCase();
  if (k === 'h') document.body.classList.toggle('clean'); else if (k === 'escape') { panel(false); document.body.classList.remove('clean'); } else if (k === 'm') $('snd').click(); else if (k === 'f') $('full').click(); else if ('123'.includes(k) && +k - 1 !== cur) go(+k - 1); else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('pause').click(); }
});
{ let d = null; const c = $('gl'); c.onpointerdown = e => { d = [e.clientX, e.clientY, ...dragT]; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (d) dragT = [d[2] + (e.clientX - d[0]) / innerWidth, Math.max(-.6, Math.min(.6, d[3] + (e.clientY - d[1]) / innerHeight))]; }; c.onpointerup = c.onpointercancel = () => d = null; }

/* live loop with adaptive resolution */
let last = 0, acc = 0, cnt = 0, warm = 0;
async function loop(now) {
  const raw = (now - last) / 1000, dt = Math.min(raw, .1); last = now;
  if (!busy && !exporting && !document.hidden) {
    if (!paused) T = playing && src ? Math.max(0, ctx.currentTime - t0) : T + dt;
    drag = drag.map((x, i) => x + (dragT[i] - x) * Math.min(1, dt * 5));
    const pr = Math.min(devicePixelRatio || 1, 2), W = innerWidth * pr, H = innerHeight * pr, m = Math.min(1, 1080 / Math.min(W, H)), ow = Math.round(W * m), oh = Math.round(H * m);
    eng.size(Math.round(ow * scale) & ~1, Math.round(oh * scale) & ~1, ow, oh);
    const s = link(state(cur, T, ow / oh, drag), prev);
    try { await eng.render(s, { hi, tiles: 3, mb: .55 * Math.min(1, .0167 / Math.max(dt, .004) * 1.6) }); } catch (e) { return fail(e); }
    prev = s; if (raw < 5) { acc += raw; cnt++; }
    if (acc > 1.2) { const ms = acc / cnt * 1000; if (++warm > 1) { if (ms > 34 && scale > SCALE_MIN) { scale = Math.max(SCALE_MIN, scale * (ms > 60 ? .72 : .86)); prev = null; } else if (ms < 18.5 && scale < SCALE_MAX && warm > 3) { scale = Math.min(SCALE_MAX, scale * 1.1); warm = 0; } } $('fps').textContent = `${ms > 200 ? (1000 / ms).toFixed(1) : Math.round(1000 / ms)} fps · Ultra · ${eng.iw}×${eng.ih}`; acc = cnt = 0; }
  }
  if (!still) requestAnimationFrame(loop);
}

/* save: uses the host download inside Claude, the browser download everywhere else */
async function save(blob, name) {
  if (saver) return saver.save({ filename: name, data: blob });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
const FMT = { h: [1920, 1080], v: [1080, 1920], s: [1080, 1080] }; let cancel = false, ready = null;
async function offline(W, H, start, frames, fps, sub, onFrame, tiles = 4) { // frame by frame, maximum quality
  await eng.load(cur, true); eng.size(W, H, W, H); eng.reset = true; eng.frame = 0; let p = null; const d = 1 / fps / sub;
  for (let i = -10; i < frames * sub && !cancel; i++) {
    const s = link(state(cur, start + Math.max(i, -10) * d, W / H, drag), p), show = i >= 0 && i % sub === sub - 1;
    await eng.render(s, { hi: true, tiles, present: show, mb: .5 * sub, blend: .11 }); p = s; if (show) await onFrame((i / sub) | 0);
  }
}
async function exportVideo() {
  if (exporting || busy) return; const [W, H] = FMT[$('fmt').value], fps = +$('rate').value, secs = +$('secs').value, frames = secs * fps, m = $('xmsg');
  if (!window.VideoEncoder) { m.textContent = 'This browser cannot encode video. Open the page in an up-to-date Chrome or Edge.'; return; }
  const bitrate = fps > 30 ? 36e6 : 24e6; let vc = null;
  for (const [codec, mux] of [['avc1.64002a', 'avc'], ['avc1.4d002a', 'avc'], ['avc1.42002a', 'avc'], ['vp09.00.41.08', 'vp9']]) { const c = { codec, width: W, height: H, bitrate, framerate: fps }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { vc = { c, mux }; break; } } catch { } }
  if (!vc) { m.textContent = 'No compatible video encoder was found on this computer.'; return; }
  const B = buffer(), sr = B.sampleRate; let ac = null;
  if (window.AudioEncoder) for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: sr, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) { ac = { c, mux }; break; } } catch { } }
  exporting = true; cancel = false; ready = null; $('save').hidden = true; const wasPlay = playing; stop(); playing = false; $('snd').textContent = 'Sound on'; document.body.classList.add('exp'); $('go').textContent = 'Cancel'; m.textContent = 'Preparing maximum quality…';
  try {
    const target = new Mp4Muxer.ArrayBufferTarget(), mx = new Mp4Muxer.Muxer({ target, fastStart: 'in-memory', video: { codec: vc.mux, width: W, height: H, frameRate: fps }, ...(ac ? { audio: { codec: ac.mux, numberOfChannels: 2, sampleRate: sr } } : {}) }); let err = null;
    const ve = new VideoEncoder({ output: (c, x) => mx.addVideoChunk(c, x), error: e => err = e }); ve.configure(vc.c);
    if (ac) {
      const ae = new AudioEncoder({ output: (c, x) => mx.addAudioChunk(c, x), error: e => err = e }); ae.configure(ac.c); const n = Math.round(secs * sr), ch = [B.getChannelData(0), B.getChannelData(B.numberOfChannels > 1 ? 1 : 0)], fd = sr * .35;
      for (let o = 0; o < n; o += 4096) { const k = Math.min(4096, n - o), d = new Float32Array(k * 2); for (let c = 0; c < 2; c++) for (let i = 0; i < k; i++) d[c * k + i] = ch[c][(o + i) % B.length] * Math.min(1, (n - o - i) / fd); const a = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(o / sr * 1e6), data: d }); ae.encode(a); a.close(); }
      await ae.flush(); ae.close();
    }
    const t1 = performance.now();
    await offline(W, H, 0, frames, fps, +$('sub').value, async i => {
      if (err) throw err; const f = new VideoFrame(eng.cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); while (ve.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 4));
      const el = (performance.now() - t1) / 1000, left = el / (i + 1) * (frames - i - 1); m.textContent = `Frame ${i + 1} of ${frames}` + (i > 3 ? `. Time left: ${left > 90 ? Math.round(left / 60) + ' min' : Math.round(left) + ' s'}` : ''); $('xbar').style.width = (i + 1) / frames * 100 + '%';
    });
    if (cancel) { ve.close(); m.textContent = 'Export cancelled.'; }
    else { await ve.flush(); if (err) throw err; ve.close(); mx.finalize(); ready = [new Blob([target.buffer], { type: 'video/mp4' }), 'Ronin Gang Studio.mp4']; m.textContent = `Done: ${W}×${H}, ${secs} s, ${(ready[0].size / 1e6).toFixed(0)} MB.` + (ac ? '' : ' This browser could not add the audio.'); $('save').hidden = false; }
  } catch (e) { console.error(e); m.textContent = 'Export failed: ' + e.message.slice(0, 160); }
  exporting = false; $('go').textContent = 'Export MP4'; $('xbar').style.width = 0; document.body.classList.remove('exp'); prev = null; eng.reset = true; busy = true; await eng.load(cur, hi); busy = false; if (wasPlay) play();
}
$('go').onclick = () => { if (exporting) { cancel = true; $('xmsg').textContent = 'Cancelling…'; } else exportVideo(); };
$('save').onclick = () => { if (ready) save(...ready).catch(() => { $('xmsg').textContent = 'Not saved. Press Save file again.'; }); };
$('img').onclick = async () => {
  if (exporting || busy) return; exporting = true; cancel = false; document.body.classList.add('exp'); const [W, H] = FMT[$('fmt').value], m = $('xmsg'); m.textContent = 'Rendering the image…'; await tick(); let blob;
  try { await offline(W, H, T, 1, 60, 24, async () => { blob = await new Promise(r => eng.cv.toBlob(r, 'image/png')); }); m.textContent = 'Image ready.'; ready = [blob, 'Ronin Gang Studio ' + WORKS[cur].name + '.png']; $('save').hidden = false; await save(...ready).catch(() => { }); } catch (e) { m.textContent = 'The image could not be made: ' + e.message.slice(0, 140); }
  exporting = false; document.body.classList.remove('exp'); prev = null; eng.reset = true;
};

/* start */
(async () => {
  try {
    say('Casting concrete, steel and light', .05); await tick(); eng = new Engine($('gl')); eng.init();
    $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); fail(new Error('The graphics card was reset. Reload the page to start again.')); });
    window.claude?.use?.('downloads').then(d => { saver = d; });
    window.BUNKER = { eng, FMT, analyze, go, state, link, offline, exportVideo, get an() { return an; }, set T(v) { T = v; }, set cur(v) { cur = v; } };
    if (still) { say(''); window.READY = true; return; }
    const i = WORKS.findIndex(o => o.id === location.hash.slice(1)); await go(i < 0 ? 0 : i); $('pause').textContent = paused ? 'Resume' : 'Pause'; if (paused) { paused = false; setTimeout(() => paused = true, 1500); } requestAnimationFrame(loop);
  } catch (e) { fail(e); }
})();
}

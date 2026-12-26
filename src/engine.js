/* ───────────── TECHNO BUNKER · WebGL2 ───────────── */
class Engine {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This graphics card does not support floating-point HDR rendering.');
    gl.getExtension('OES_texture_float_linear');
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.cv = canvas; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.main = {}; this.env = {}; this.frame = 0; this.reset = true; this.flip = 0; this.T = {}; this.key = '';
    this.fx = { taa: true, bloom: true, mb: true, dof: true, ca: true };
    this.fbo = gl.createFramebuffer(); this.exposure = 1;
  }
  /* compilation */
  start(fs) {
    const gl = this.gl, p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; };
    const a = mk(gl.VERTEX_SHADER, VS), b = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p); return { p, a, b, u: {} };
  }
  finish(o) {
    const gl = this.gl;
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getShaderInfoLog(o.b) || gl.getProgramInfoLog(o.p)));
    const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i); o.u[a.name] = { l: gl.getUniformLocation(o.p, a.name), t: a.type }; }
    o.ok = true; return o;
  }
  prog(fs) { return this.finish(this.start(fs)); }
  async progAsync(fs) {
    const o = this.start(fs);
    if (this.par) while (!this.gl.getProgramParameter(o.p, this.par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 40));
    return this.finish(o);
  }
  set(o, v) {
    const gl = this.gl; gl.useProgram(o.p); let unit = 0;
    for (const k in v) {
      const u = o.u[k], x = v[k]; if (!u) continue;
      switch (u.t) {
        case gl.FLOAT: gl.uniform1f(u.l, x); break; case gl.INT: gl.uniform1i(u.l, x); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, x); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, x); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, x); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u.l, unit++); break;
        case gl.SAMPLER_2D_ARRAY: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, x); gl.uniform1i(u.l, unit++); break;
      }
    }
  }
  tex(w, h, f = 'RGBA16F', filt = 'LINEAR', levels = 1) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, gl[f], w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl[filt]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filt]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); t.w = w; t.h = h; return t;
  }
  into(texs, w, h, attach) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, texs ? this.fbo : null);
    if (texs) {
      if (attach) attach(); else for (let i = 0; i < 2; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texs[i] || null, 0);
      gl.drawBuffers(texs[1] ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]);
    }
    gl.viewport(0, 0, w, h);
  }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  /* material maps and fixed programs */
  init() {
    const gl = this.gl, N = 1024, L = 4;
    const ph = this.prog(FS_HEIGHT), pn = this.prog(FS_NORMAL), tmp = this.tex(N, N, 'RGBA16F', 'NEAREST');
    const arr = this.mats = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, N, N, L);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (let i = 0; i < L; i++) {
      this.into([tmp], N, N); this.set(ph, { uLayer: i }); this.draw();
      this.into([1], N, N, () => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, arr, 0, i); });
      this.set(pn, { uT: tmp, uLayer: i }); this.draw();
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteTexture(tmp);
    this.pTaa = this.prog(FS_TAA); this.pDof = this.prog(FS_DOF); this.pDown = this.prog(FS_DOWN); this.pUp = this.prog(FS_UP); this.pFin = this.prog(FS_FINAL);
    this.pEnv = this.prog(FS_ENV); this.pPref = this.prog(FS_PREF);
  }
  /* HDRI: procedural or loaded (.hdr), prefiltered by roughness */
  buildEnv(key, scene, data) {
    const gl = this.gl; let base;
    if (data) {
      const lv = Math.floor(Math.log2(Math.max(data.w, data.h))) + 1; base = this.tex(data.w, data.h, 'RGBA16F', 'LINEAR', lv);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, data.w, data.h, gl.RGBA, gl.FLOAT, data.px);
    } else { base = this.tex(512, 256, 'RGBA16F', 'LINEAR', 10); this.into([base], 512, 256); this.set(this.pEnv, { uScene: scene }); this.draw(); }
    gl.bindTexture(gl.TEXTURE_2D, base); gl.generateMipmap(gl.TEXTURE_2D);
    const out = this.tex(512, 256, 'RGBA16F', 'LINEAR', 7); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_2D, base); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    for (let m = 0; m < 7; m++) {
      const w = 512 >> m, h = 256 >> m;
      this.into([1], w, h, () => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, m); });
      this.set(this.pPref, { uT: base, uRough: Math.min(m / 5, 1), uRes: [w, h] }); this.draw();
    }
    gl.deleteTexture(base); if (this.env[key]) gl.deleteTexture(this.env[key]); this.env[key] = out;
  }
  async load(scene, hi) { const k = scene + (hi ? 'h' : 'l'); if (!this.main[k]) this.main[k] = this.progAsync(FS_MAIN(scene, hi)); this.main[k] = await this.main[k]; if (!this.env[scene]) this.buildEnv(scene, scene); return this.main[k]; }

  size(iw, ih, ow, oh) {
    const k = [iw, ih, ow, oh].join(); if (k === this.key) return; this.key = k; const gl = this.gl;
    for (const a of Object.values(this.T)) for (const t of [].concat(a)) gl.deleteTexture(t);
    const T = this.T = { col: this.tex(iw, ih), vel: this.tex(iw, ih, 'RGBA16F', 'NEAREST'), h: [this.tex(iw, ih), this.tex(iw, ih)], dof: this.tex(iw, ih), dn: [], up: [] };
    let w = iw, h = ih; for (let i = 0; i < 6 && Math.min(w, h) > 8; i++) { w = Math.max(w >> 1, 2); h = Math.max(h >> 1, 2); T.dn.push(this.tex(w, h)); T.up.push(this.tex(w, h)); }
    this.iw = iw; this.ih = ih; this.ow = ow; this.oh = oh; this.cv.width = ow; this.cv.height = oh; this.reset = true;
  }
  /* one pipeline step. s: state; present=false accumulates without showing */
  async render(s, { hi = false, tiles = 0, present = true, mb = .55, blend = .08 } = {}) {
    const gl = this.gl, T = this.T, w = this.iw, h = this.ih, res = [w, h]; this.frame++;
    const hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; }, ji = this.frame % 16 + 1;
    const jit = this.fx.taa ? [hal(ji, 2) - .5, hal(ji, 3) - .5] : [0, 0];
    const p = this.main[s.scene + (hi ? 'h' : 'l')], c = s.cam, q = s.prev.cam, a = s.f, b = s.prev.f;
    this.into([T.col, T.vel], w, h);
    this.set(p, { uRes: res, uJit: jit, uT: s.T, uTP: s.prev.T, uCP: c.p, uCR: c.r, uCU: c.u, uCF: c.f, uPP: q.p, uPR: q.r, uPU: q.u, uPF: q.f, uFoc: c.z, uFocP: q.z,
      uA: a.A, uB: a.B, uK: a.K, uAP: b.A, uBP: b.B, uKP: b.K, uFrame: this.frame % 1024, uMat: this.mats, uEnv: this.env.user || this.env[s.scene], uEnvRot: s.envRot || 0, uEnvGain: s.envGain, ZERO: 0 });
    if (tiles) { // drawn in tiles so long frames do not stall the graphics card
      gl.enable(gl.SCISSOR_TEST); const n = tiles;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const x0 = w * x / n | 0, y0 = h * y / n | 0; gl.scissor(x0, y0, (w * (x + 1) / n | 0) - x0, (h * (y + 1) / n | 0) - y0); this.draw(); gl.flush();
      }
      gl.disable(gl.SCISSOR_TEST);
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 2)); gl.deleteSync(f);
    } else this.draw();
    const H0 = T.h[this.flip], H1 = T.h[this.flip ^= 1];
    this.into([H1], w, h); this.set(this.pTaa, { uC: T.col, uV: T.vel, uH: H0, uRes: res, uReset: this.reset || !this.fx.taa ? 1 : 0, uBlend: blend }); this.draw(); this.reset = false;
    if (!present) return;
    this.into([T.dof], w, h); this.set(this.pDof, { uC: H1, uV: T.vel, uRes: res, uFocus: c.focus, uAper: this.fx.dof ? s.aper : 0, uMB: this.fx.mb ? mb : 0, uFrame: this.frame % 64 }); this.draw();
    let src = T.dof;
    T.dn.forEach((t, i) => { this.into([t], t.w, t.h); this.set(this.pDown, { uC: src, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); this.draw(); src = t; });
    /* upsample chain: each level adds a fraction (energy-conserving bloom) */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = T.dn.length - 1; i > 0; i--) { const d = T.dn[i - 1]; this.into([d], d.w, d.h); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, .58); this.set(this.pUp, { uC: T.dn[i], uRes: [d.w, d.h], uW: 1 }); this.draw(); }
    gl.disable(gl.BLEND);
    this.into(null, this.ow, this.oh);
    this.set(this.pFin, { uC: T.dof, uB: T.dn[0], uRes: [this.ow, this.oh], uExp: s.exp * this.exposure, uBloom: this.fx.bloom ? .085 : 0, uFrame: this.frame % 512, uCA: this.fx.ca ? 1 : 0, uSharp: this.iw < this.ow ? .55 : .3, uTint: s.tint }); this.draw();
  }
}
/* Radiance HDRI reader (.hdr) */
function parseHDR(buf) {
  const d = new Uint8Array(buf); let p = 0; const line = () => { let s = ''; while (p < d.length && d[p] !== 10) s += String.fromCharCode(d[p++]); p++; return s; };
  if (!line().startsWith('#?')) throw new Error('Not a valid .hdr file'); let l; while (p < d.length && (l = line()) !== '');
  const m = line().match(/-Y (\d+) \+X (\d+)/); if (!m) throw new Error('Unsupported .hdr orientation'); const H = +m[1], W = +m[2];
  const step = Math.max(1, Math.ceil(W / 2048)), w = W / step | 0, h = H / step | 0, px = new Float32Array(w * h * 4), row = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    if (d[p] === 2 && d[p + 1] === 2 && d[p + 2] < 128 && W >= 8) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < W;) { let n = d[p++]; if (n > 128) { n -= 128; const v = d[p++]; while (n--) row[x++ * 4 + c] = v; } else while (n--) row[x++ * 4 + c] = d[p++]; } }
    else { row.set(d.subarray(p, p + W * 4)); p += W * 4; }
    if (y % step || (y / step | 0) >= h) continue; const o = (h - 1 - y / step) * w;
    for (let x = 0; x < w; x++) { const i = x * step * 4, e = row[i + 3] ? 2 ** (row[i + 3] - 136) : 0, j = (o + x) * 4; for (let c = 0; c < 3; c++) px[j + c] = Math.min(row[i + c] * e, 500); px[j + 3] = 1; }
  }
  let s = 0; for (let i = 0; i < px.length; i += 4) s += Math.min(px[i] * .21 + px[i + 1] * .72 + px[i + 2] * .07, 20); s /= w * h; const g = .06 / Math.max(s, 1e-4); for (let i = 0; i < px.length; i++) if (i % 4 < 3) px[i] *= g;
  return { w, h, px };
}

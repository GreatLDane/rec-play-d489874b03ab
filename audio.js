// Everything is made here, in A minor. The band joins in as your chain grows, and a loop plays a run as long as its catch.
const BPM = 122, S16 = 60 / BPM / 4, m2f = m => 440 * 2 ** ((m - 69) / 12);
const CH = [[45, 57, 60, 64, 71], [41, 57, 60, 65, 69], [48, 55, 60, 64, 71], [43, 55, 59, 62, 69]], PENTA = [69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100, 103, 105];
export function makeSound() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  let A = null, G = {}, step16 = 0, next = 0, level = 0, want = 0, duck = 0, muted = false, pick = 0, pickAt = 0, last = {}, bossy = 0;
  const gain = (v, to) => { const n = A.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  function build() {
    A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); const lim = A.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .16; const soft = A.createWaveShaper(), cu = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, y = Math.abs(x); cu[i] = Math.sign(x) * (y < .6 ? y : .6 + .32 * Math.tanh((y - .6) / .32)); } soft.curve = cu; lim.connect(soft); soft.connect(A.destination);
    G.out = gain(.9, lim); G.mf = A.createBiquadFilter(); G.mf.type = 'lowpass'; G.mf.frequency.value = 900; G.mf.connect(G.out); G.music = gain(.55, G.mf); G.pump = gain(1, G.music); G.fx = gain(.8, G.out);
    const L = A.sampleRate, nb = A.createBuffer(1, L, L), d = nb.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1; G.noise = nb;
    const ir = A.createBuffer(2, L * 2.4 | 0, L); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let q = 0; for (let i = 0; i < b.length; i++) { const k = i / b.length; q += (Math.random() * 2 - 1 - q) * (.7 - .5 * k); b[i] = q * (1 - k) ** 3; } } const cv = A.createConvolver(); cv.buffer = ir; cv.connect(gain(.55, G.out)); G.room = cv;
    const dl = A.createDelay(1), fb = gain(.34); dl.delayTime.value = S16 * 3; dl.connect(fb); fb.connect(dl); dl.connect(gain(.3, G.music)); G.echo = dl; next = A.currentTime + .1;
  }
  function tone(f, t, dur, o = {}) {
    const e = A.createGain(), q = o.lp ? A.createBiquadFilter() : null; if (q) { q.type = 'lowpass'; q.Q.value = o.q ?? 1; q.frequency.setValueAtTime(o.lp, t); if (o.lp2) q.frequency.exponentialRampToValueAtTime(o.lp2, t + dur); q.connect(e); }
    const p = A.createStereoPanner && o.pan ? A.createStereoPanner() : null; if (p) { p.pan.value = Math.max(-1, Math.min(1, o.pan)); e.connect(p); } const out = p || e; out.connect(o.to || G.fx); if (o.wet) out.connect(gain(o.wet, G.room)); if (o.echo) out.connect(gain(o.echo, G.echo));
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(o.v ?? .1, t + (o.at ?? .004)); e.gain.exponentialRampToValueAtTime(.0004, t + dur);
    for (const k of o.det || [1]) { const s = A.createOscillator(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(f * k, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2 * k, t + (o.ft || dur)); s.connect(q || e); s.start(t); s.stop(t + dur + .03); }
  }
  function hiss(t, dur, o) { const s = A.createBufferSource(), q = A.createBiquadFilter(), e = A.createGain(); s.buffer = G.noise; s.loop = true; q.type = o.type || 'bandpass'; q.Q.value = o.q ?? .8; q.frequency.setValueAtTime(o.f, t); if (o.f2) q.frequency.exponentialRampToValueAtTime(o.f2, t + dur); s.connect(q); q.connect(e); e.connect(o.to || G.fx); if (o.wet) e.connect(gain(o.wet, G.room)); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(o.v, t + (o.at ?? .003)); e.gain.exponentialRampToValueAtTime(.0004, t + dur); s.start(t, Math.random()); s.stop(t + dur + .03); }
  function beat(i, t) {
    const bar = i >> 4, s = i & 15, c = CH[(bar >> 1) % 4], x = level, M = G.pump;
    if (s === 0 && !(bar & 1)) for (const [k, n] of c.slice(1).entries()) tone(m2f(n), t, S16 * 33, { w: 'sawtooth', v: .032 + x * .012, at: .5, lp: 420 + x * 1500, det: [1, 1.006, .994], to: M, wet: .25, pan: (k - 1.5) * .4 });
    if (x > .12 && (bossy ? s % 2 === 0 : [0, 3, 6, 8, 11, 14].includes(s))) tone(m2f(c[0] - (s === 14 ? 0 : 12)) * (s === 11 ? 2 : 1), t, S16 * 1.8, { w: 'sawtooth', v: .20, lp: 260 + x * 900, lp2: 120, q: 5, to: M });
    if (x > .2 && s % 4 === 0) { tone(150, t, .28, { f2: 44, ft: .1, v: .62, to: G.music }); G.pump.gain.cancelScheduledValues(t); G.pump.gain.setValueAtTime(.45, t); G.pump.gain.linearRampToValueAtTime(1, t + S16 * 3); }
    if (x > .36 && s % 4 === 2) hiss(t, .07, { f: 8500, type: 'highpass', v: .10, to: M }); if (x > .55 && s % 2) hiss(t, .03, { f: 10000, type: 'highpass', v: .045, to: M });
    if (x > .42 && s % 8 === 4) { hiss(t, .17, { f: 1900, q: .6, v: .22, to: M, wet: .2 }); tone(210, t, .1, { f2: 150, v: .12, to: M }); }
    if (x > .26) { const n = c[1 + (i * 3 + (bar & 1)) % 4] + (s % 4 === 3 ? 24 : 12); if (x > .6 || s % 2 === 0) tone(m2f(n), t, S16 * 1.6, { w: 'square', v: .030 + x * .022, lp: 1100 + x * 3000, lp2: 500, to: M, echo: .5, pan: Math.sin(i) * .5 }); }
    if (x > .72) { const mel = [76, 0, 0, 79, 0, 0, 81, 0, 84, 0, 83, 0, 79, 0, 76, 0][s]; if (mel && bar % 4 < 3) tone(m2f(mel + (bar % 8 > 3 ? 0 : -0)), t, S16 * 3, { w: 'sawtooth', v: .05, lp: 3200, lp2: 900, det: [1, 1.007], to: M, echo: .5, wet: .2 }); }
  }
  const ok = (k, gap) => { const n = A.currentTime; if (n - (last[k] || -9) < gap) return false; last[k] = n; return true; };
  return {
    wake() { if (!A) build(); if (A.state !== 'running') A.resume().catch(() => { }); }, sleep() { A?.suspend(); }, mute() { muted = !muted; if (A) G.out.gain.value = muted ? 0 : .9; return muted; },
    event(e, g) {
      if (!A || A.state !== 'running') return; const t = A.currentTime + .005, px = 'x' in e ? Math.max(-.8, Math.min(.8, (e.x - g.x) / 600)) : 0;
      if (e.k === 'shot' && ok('shot', .06)) tone(1250 + Math.random() * 90, t, .06, { f2: 420, w: 'triangle', v: .035 });
      if (e.k === 'kill' && e.loop) { const n = Math.min(PENTA.length - 1, e.i % 16 + (e.i > 15 ? 3 : 0)); tone(m2f(PENTA[n]), t, .34, { v: .13, det: [1, 2.01], wet: .35, pan: px }); tone(m2f(PENTA[n] + 12), t, .09, { w: 'triangle', v: .07, pan: px }); }
      else if (e.k === 'kill' && ok('kill', .045)) { hiss(t, .12, { f: 1500, f2: 300, v: .15 }); tone(300 + Math.random() * 60, t, .1, { f2: 90, w: 'triangle', v: .12, pan: px }); }
      if (e.k === 'loop') {
        const n = e.n; if (!n) { tone(330, t, .12, { f2: 250, w: 'triangle', v: .05 }); return; } const p = Math.min(1, n / 18);
        tone(230 - p * 90, t, .22 + p * .6, { f2: 38, ft: .14 + p * .25, v: .34 + p * .4 }); hiss(t, .16 + p * .5, { f: 500, f2: 5200, v: .10 + p * .16, at: .1 + p * .1, wet: .3 });
        if (n >= 6) { const end = t + .07 + n * Math.min(.045, .75 / n); for (const k of [57, 64, 69, 76]) tone(m2f(k), end, .7 + p, { w: 'sawtooth', v: .05 + p * .045, lp: 3500, lp2: 400, wet: .5, det: [1, 1.005] }); tone(90, end, .5 + p * .6, { f2: 32, v: .4 + p * .35 }); } if (n >= 5) duck = .25 + p * .5;
        if (e.round && g.cards.round) tone(m2f(93), t, .9, { v: .1, det: [1, 1.5], wet: .6 });
      }
      if (e.k === 'shard') { const n = A.currentTime; pick = n - pickAt < .35 ? Math.min(13, pick + .34) : 0; pickAt = n; if (ok('shard', .03)) tone(m2f(PENTA[pick | 0] + 12), t, .11, { v: .038, det: [1, 3] }); }
      if (e.k === 'ouch') { duck = 1; hiss(t, .5, { f: 3200, f2: 120, type: 'lowpass', v: .6, wet: .3 }); tone(170, t, .7, { f2: 30, w: 'sawtooth', v: .4, lp: 900 }); }
      if (e.k === 'dead') { duck = 1; for (const [i, n] of [69, 64, 60, 57, 45].entries()) tone(m2f(n), t + .25 + i * .22, 1.6, { w: 'triangle', v: .13, wet: .6 }); }
      if (e.k === 'aim' && ok('aim', .08)) tone(520, t, .58, { f2: 1650, w: 'sawtooth', v: .055, lp: 2600, at: .35, pan: px }); if (e.k === 'spit' && ok('spit', .1)) tone(620, t, .22, { f2: 190, w: 'square', v: .05, lp: 1800, pan: px });
      if (e.k === 'cut' && ok('cut', .1)) { hiss(t, .1, { f: 4800, v: .22, q: 3 }); tone(900, t, .2, { f2: 200, w: 'square', v: .06, lp: 2500 }); } if (e.k === 'block' && ok('block', .07)) tone(2300, t, .05, { v: .045, w: 'square', lp: 4000 });
      if (e.k === 'level') for (let i = 0; i < 4; i++) tone(m2f([69, 76, 81, 88][i]), t + i * .055, .4, { v: .09, det: [1, 2], wet: .4 }); if (e.k === 'pick') for (const n of [57, 64, 69, 73 - 1, 81]) tone(m2f(n), t, .8, { w: 'triangle', v: .08, wet: .5 });
      if (e.k === 'heal') for (let i = 0; i < 3; i++) tone(m2f([81, 88, 93][i]), t + .5 + i * .09, .6, { v: .1, det: [1, 2], wet: .5 });
      if (e.k === 'vaultin') for (let i = 0; i < 3; i++) tone(m2f([88, 93, 100][i]), t + i * .12, .7, { v: .06, wet: .7, pan: px }); if (e.k === 'vault') for (let i = 0; i < 8; i++) tone(m2f(PENTA[i + 3]), t + i * .05, .6, { v: .09, det: [1, 2], wet: .5 });
      if (e.k === 'boss') { duck = .8; tone(55, t, 2.6, { f2: 41, w: 'sawtooth', v: .4, lp: 200, lp2: 1400, at: 1.2, det: [1, 1.01, 1.5], wet: .5 }); } if (e.k === 'fold') { duck = 1; tone(60, t + .8, 2.1, { f2: 1900, w: 'sawtooth', v: .16, lp: 500, lp2: 7000, at: 1.6, det: [1, 1.01, 2], wet: .6 }); tone(120, t, 1.2, { f2: 28, v: .8 }); } if (e.k === 'depth') { tone(110, t, 1.4, { f2: 30, v: .8 }); hiss(t, 1.4, { f: 6000, f2: 200, v: .3, wet: .5 }); }
    },
    frame(g, o) {
      if (!A || A.state !== 'running') return; bossy = g.phase === 'boss' ? 1 : 0; const crowd = Math.min(1, g.foes.length / 90);
      want = !o.play ? .16 : g.phase === 'dead' ? 0 : g.phase === 'fold' ? .1 : Math.min(1, .2 + Math.min(.16, g.t / 220) + crowd * .2 + Math.min(.45, g.chain * .06) + bossy * .28); level += (want - level) * (want > level ? .03 : .007); duck = Math.max(0, duck - 1 / 50);
      const paused = g.phase === 'draft' || o.paused; G.mf.frequency.setTargetAtTime(paused ? 480 : (g.phase === 'dead' ? 300 : 1200 + level * 13000) * (1 - duck * .9), A.currentTime, .06); G.music.gain.setTargetAtTime((paused ? .4 : .58) * (1 - duck * .4), A.currentTime, .05);
      if (next < A.currentTime - .3) next = A.currentTime + .05; while (next < A.currentTime + .12) { beat(step16++, next); next += S16; }
    },
  };
}

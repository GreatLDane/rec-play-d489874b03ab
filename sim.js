// Rules only. No drawing, sound or browser, so bots can play it.
export const A = 900;               // arena half size
export const STEP = 1 / 60, FIGHT = 62, LAST = 5; // seconds before each serpent; depths to the bottom
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), hyp = Math.hypot;

//           hp  speed radius xp cost
export const KIND = {
  drifter: { hp: 2, v: 112, r: 15, xp: 1, cost: .8 },
  mini: { hp: 1, v: 176, r: 10, xp: 1, cost: .5 },
  dart: { hp: 3, v: 72, r: 16, xp: 2, cost: 2.2 },
  splitter: { hp: 4, v: 88, r: 22, xp: 2, cost: 2.6 },
  weaver: { hp: 2, v: 172, r: 15, xp: 2, cost: 2.2 },
  shell: { hp: 9, v: 78, r: 24, xp: 4, cost: 4.5 },
  cutter: { hp: 4, v: 205, r: 14, xp: 3, cost: 3 },
  turret: { hp: 12, v: 26, r: 24, xp: 5, cost: 6 },
  seg: { hp: 9, v: 0, r: 21, xp: 2, cost: 0 },
  head: { hp: 24, v: 268, r: 30, xp: 12, cost: 0 },
};
// What each depth adds. One new question at a time.
const ROSTER = [
  [0, 0, 'drifter', 10], [1, 20, 'dart', 3], [1, 40, 'splitter', 2.4], [2, 0, 'weaver', 3], [2, 24, 'shell', 1.6], [3, 0, 'cutter', 2], [3, 25, 'turret', 1.5],
];

export const CARDS = {
  thread: { n: 'Long Thread', d: 'Your thread lasts 30% longer', max: 3, f: 'line' },
  wire: { n: 'Live Wire', d: 'Your thread burns whatever touches it', max: 3, f: 'line' },
  slip: { n: 'Slipstream', d: 'Fly 12% faster', max: 3, f: 'line' },
  tar: { n: 'Snare', d: 'Enemies crossing your thread are slowed by half', max: 1, f: 'line' },
  knot: { n: 'Tight Knot', d: 'Loops hit 60% harder', max: 3, f: 'ring' },
  again: { n: 'Recursion', d: 'Every loop closes again a moment later', max: 2, f: 'ring', rare: 1 },
  blast: { n: 'Implosion', d: 'Loops drag in and hurt enemies just outside', max: 3, f: 'ring' },
  hole: { n: 'Event Horizon', d: 'Loops that catch 8 or more leave a black hole', max: 2, f: 'ring', rare: 1 },
  shrap: { n: 'Shrapnel', d: 'Every enemy you catch throws a hunting spark', max: 3, f: 'ring' },
  round: { n: 'Perfect Circle', d: 'Round loops hit twice as hard and pay double', max: 1, f: 'ring', rare: 1 },
  mirror: { n: 'Mirror', d: 'Each loop also closes on the opposite side of the arena', max: 1, f: 'ring', rare: 1 },
  split: { n: 'Split Shot', d: '+1 bullet per volley', max: 3, f: 'spark' },
  rapid: { n: 'Quick Hands', d: 'Fire 30% faster', max: 3, f: 'spark' },
  pierce: { n: 'Needle', d: 'Bullets pass through one more enemy and hit harder', max: 2, f: 'spark' },
  over: { n: 'Overcharge', d: 'After a catch, fire three times as fast for 2 seconds', max: 2, f: 'spark' },
  orbit: { n: 'Moons', d: '+1 moon that circles you and grinds enemies', max: 4, f: 'spark' },
  phase: { n: 'Ghost Step', d: 'Closing a loop makes you untouchable for longer', max: 2, f: 'self' },
  hull: { n: 'Second Skin', d: '+1 hull, and repair one', max: 3, f: 'self' },
  magnet: { n: 'Hunger', d: 'Pull in shards from much farther away', max: 2, f: 'self' },
  greed: { n: 'Compound', d: 'Your chain lasts longer and climbs faster', max: 2, f: 'self' },
  glass: { n: 'Glass Heart', d: 'Everything you do hits twice as hard. Hull drops to 1', max: 1, f: 'self', rare: 1 },
};
export const STARTERS = ['thread', 'wire', 'slip', 'knot', 'blast', 'shrap', 'again', 'split', 'rapid', 'orbit', 'hull', 'magnet', 'phase'];
export const UNLOCKS = ['hole', 'over', 'round', 'greed', 'pierce', 'tar', 'mirror', 'glass'];

export function create(seed = 1, deck = STARTERS) {
  let a = seed >>> 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {
    rnd, deck, t: 0, dt: 0, depth: 1, phase: 'fight', foldT: 0, x: 0, y: 0, vx: 0, vy: 0, ang: -Math.PI / 2, hp: 3, maxhp: 3, inv: 1.2,
    trail: [], foes: [], shots: [], bolts: [], shards: [], holes: [], echoes: [], vault: null, vaultT: 28, boss: null, preview: null,
    cards: {}, lvl: 1, xp: 0, need: 5, drafts: 0, offer: null, score: 0, chain: 0, chainT: 0, bestCatch: 0, loops: 0, kills: 0, loopKills: 0,
    fire: 0, over: 0, budget: 3, wave: 1.2, orb: 0, ev: [], id: 1, slow: 0, hitBy: '',
  };
}
const has = (g, k) => g.cards[k] || 0;
export const threadLife = g => 3.3 * (1 + .3 * has(g, 'thread'));
const power = g => has(g, 'glass') ? 2 : 1;
export const mult = g => 1 + g.chain * .5;

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const p = poly[i], q = poly[j]; if ((p.y > y) !== (q.y > y) && x < (q.x - p.x) * (y - p.y) / (q.y - p.y) + p.x) c = !c; }
  return c;
}
function shape(poly) {
  let a = 0, cx = 0, cy = 0, per = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const p = poly[j], q = poly[i], k = p.x * q.y - q.x * p.y; a += k; cx += (p.x + q.x) * k; cy += (p.y + q.y) * k; per += hyp(q.x - p.x, q.y - p.y); }
  a /= 2; const area = Math.abs(a); return { area, x: cx / (6 * a || 1), y: cy / (6 * a || 1), round: 4 * Math.PI * area / (per * per || 1) };
}
function cross(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, k = rx * sy - ry * sx; if (Math.abs(k) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / k, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}

// Whatever you leave alive gets hotter and faster. Running only buys time.
export const rage = f => clamp(((f.age || 0) - 9) / 24, 0, 1);

export function addFoe(g, k, x, y, o = {}) {
  const K = KIND[k], s = 1 + .32 * (g.depth - 1);
  const f = { id: g.id++, k, x: clamp(x, -A + 20, A - 20), y: clamp(y, -A + 20, A - 20), vx: 0, vy: 0, hp: K.hp * s, max: K.hp * s, r: K.r, born: o.born ?? .75, a: g.rnd() * TAU, t: g.rnd() * 3, st: 0, hurt: 0, doom: 0, slow: 0, ...o };
  g.foes.push(f); return f;
}
function kill(g, f, loop) {
  if (f.dead) return; f.dead = true; g.kills++; if (loop) g.loopKills++;
  // Catches feed you. Bullets barely do.
  const n = loop ? Math.ceil(KIND[f.k].xp * 1.5) : f.k === 'head' || g.rnd() < .5 ? KIND[f.k].xp : 0;
  for (let i = 0; i < n; i++) { if (g.shards.length > 260) { g.shards[(g.rnd() * 260) | 0].v++; continue; } const a = g.rnd() * TAU, v = 40 + g.rnd() * 120; g.shards.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 1, home: loop ? .25 + g.rnd() * .2 : 0, t: 0 }); }
  if (!loop) { g.score += Math.round(10 * mult(g)); if (f.k === 'splitter') for (let i = 0; i < 3; i++) { const a = f.a + i * TAU / 3; addFoe(g, 'mini', f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, { born: .12 }); } }
  g.ev.push({ k: 'kill', kind: f.k, x: f.x, y: f.y, loop, i: f.popI || 0, n: f.popN || 0 });
}
function hurt(g, f, d, loop) {
  if (f.dead || f.doom) return; if (f.k === 'head' && g.boss && g.boss.segs.length > 5) d *= .12;
  f.hp -= d * power(g); f.hurt = .12; if (f.hp <= 0) kill(g, f, loop);
}

function collapse(g, poly, echo) {
  const s = shape(poly); if (s.area < 2600) return false;
  const round = s.round > .84, k = round && has(g, 'round') ? 2 : 1, dmg = 13 * (1 + .3 * (g.depth - 1)) * (1 + .6 * has(g, 'knot')) * k * power(g) * (echo ? .7 : 1);
  const caught = g.foes.filter(f => !f.dead && !f.doom && f.born <= .25 && inside(poly, f.x, f.y));
  caught.sort((a, b) => Math.atan2(a.y - s.y, a.x - s.x) - Math.atan2(b.y - s.y, b.x - s.x));
  let n = 0; const gap = Math.min(.045, .75 / (caught.length || 1));
  for (const f of caught) { if (f.k === 'head' && g.boss?.segs.length > 5) { f.hurt = .3; continue; } f.hp -= dmg; f.hurt = .2; if (f.hp <= 0) { f.doom = .07 + n * gap; f.popI = n; n++; f.cx = s.x; f.cy = s.y; } }
  for (const f of caught) f.popN = n;
  g.bolts = g.bolts.filter(b => !inside(poly, b.x, b.y));
  if (n) {
    if (n >= 3 || echo) { g.chain += 1 + has(g, 'greed') * .5; g.chainT = 5.5 + has(g, 'greed') * 2; }
    g.score += Math.round(12 * n * n * mult(g) * k); g.bestCatch = Math.max(g.bestCatch, n); if (has(g, 'over')) g.over = 2 * has(g, 'over');
  }
  if (!echo) { g.loops++; g.inv = Math.max(g.inv, .2 + Math.min(.6, n * .07) + has(g, 'phase') * .5); }
  if (has(g, 'blast') && caught.length) { const R = 90 + Math.sqrt(s.area / Math.PI) + has(g, 'blast') * 45; for (const f of g.foes) { if (f.dead || f.doom || f.k === 'head' || f.k === 'seg') continue; const dx = s.x - f.x, dy = s.y - f.y, d = hyp(dx, dy); if (d < R) { f.vx += dx / d * 420; f.vy += dy / d * 420; f.stun = .35; hurt(g, f, 2 * has(g, 'blast'), true); } } }
  if (has(g, 'shrap')) for (let i = 0; i < Math.min(26, n * has(g, 'shrap')); i++) { const a = g.rnd() * TAU; g.shots.push({ x: s.x, y: s.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, d: 2, pierce: 0, l: 1.3, seek: 1, hit: [] }); }
  if (has(g, 'hole') && n >= 8) g.holes.push({ x: s.x, y: s.y, l: 1.6 + has(g, 'hole') * 1.1 });
  if (!echo && caught.length && has(g, 'again')) for (let i = 1; i <= has(g, 'again'); i++) g.echoes.push({ poly, t: .6 * i });
  if (!echo && has(g, 'mirror')) g.echoes.push({ poly: poly.map(p => ({ x: -p.x, y: -p.y })), t: .12 });
  if (g.vault && !echo && inside(poly, g.vault.x, g.vault.y)) { g.ev.push({ k: 'vault', x: g.vault.x, y: g.vault.y }); g.vault = null; g.vaultT = 45; g.drafts++; }
  g.ev.push({ k: 'loop', poly, x: s.x, y: s.y, area: s.area, n, hit: caught.length, round, echo: !!echo, chain: g.chain });
  if (n >= 12 && g.hp < g.maxhp) { g.hp++; g.ev.push({ k: 'heal' }); }
  if (n >= 4) g.slow = Math.min(.5, .1 + n * .018);
  return true;
}

function spawn(g, dt) {
  const T = g.t, d = g.depth, r = g.rnd, boss = g.phase === 'boss';
  g.budget += dt * (boss ? .8 + d * .2 : 1.9 + T * .052 + (d - 1) * 1.2); g.wave -= dt;
  if (g.wave > 0 || g.foes.length > 230) return;
  const pool = ROSTER.filter(q => d > q[0] || (d === q[0] && T >= q[1]) || q[0] === 0), sum = pool.reduce((a, q) => a + q[3], 0);
  let w = r() * sum, kind = 'drifter'; for (const q of pool) { w -= q[3]; if (w <= 0) { kind = q[2]; break; } }
  if (kind === 'turret' && g.foes.filter(f => f.k === 'turret').length >= 3) kind = 'drifter';
  const cost = KIND[kind].cost, spend = kind === 'turret' ? cost : Math.min(g.budget, kind === 'drifter' ? 10 + T * .12 + d * 3 : 7 + d * 2.5), n = Math.max(1, Math.floor(spend / cost)); if (g.budget < cost) { g.wave = .5; return; }
  g.budget -= n * cost; g.wave = 1.5 + r() * 1.6 - Math.min(.6, d * .12);
  const form = r(); let px, py, tries = 0; do { const a = r() * TAU, R = 430 + r() * 230; px = g.x + Math.cos(a) * R; py = g.y + Math.sin(a) * R; } while ((Math.abs(px) > A - 60 || Math.abs(py) > A - 60) && ++tries < 24);
  if (kind === 'drifter' && form < .2 && n >= 10 && T > 20) { for (let i = 0; i < n; i++) { const a = i / n * TAU; addFoe(g, kind, g.x + Math.cos(a) * 400, g.y + Math.sin(a) * 400, { born: 1.15 }); } }
  else if (form < .45) { const a = Math.atan2(g.y - py, g.x - px) + Math.PI / 2; for (let i = 0; i < n; i++) addFoe(g, kind, px + Math.cos(a) * (i - n / 2) * 42, py + Math.sin(a) * (i - n / 2) * 42); }
  else for (let i = 0; i < n; i++) { const a = r() * TAU, R = Math.sqrt(r()) * (30 + n * 7); addFoe(g, kind, px + Math.cos(a) * R, py + Math.sin(a) * R); }
}
function startBoss(g) {
  // The field empties. A breath, then the serpent.
  for (const f of g.foes) if (!f.dead && !f.doom) { f.doom = .1 + g.rnd() * .8; f.cx = f.x; f.cy = f.y; f.popI = g.rnd() * 6 | 0; } g.bolts = []; g.budget = 0; g.wave = 4;
  g.phase = 'boss'; const x = g.x > 0 ? -A + 120 : A - 120, y = g.y > 0 ? -A + 120 : A - 120, n = 15 + g.depth * 3;
  const head = addFoe(g, 'head', x, y, { born: 1.4 }), segs = []; for (let i = 0; i < n; i++) segs.push(addFoe(g, 'seg', x, y, { born: 1.4 }));
  g.boss = { head, segs, path: [{ x, y }], a: Math.atan2(-y, -x), t: 0, total: n, dir: g.rnd() < .5 ? -1 : 1 }; g.ev.push({ k: 'boss', x, y });
}
// The serpent uses your own trick: it circles you, tightening, then lets go.
function boss(g, dt) {
  const b = g.boss, h = b.head; b.t += dt; const c = b.t % 10.5, dx = g.x - h.x, dy = g.y - h.y, d = hyp(dx, dy), to = Math.atan2(dy, dx); let want;
  if (c < 7.4) { const R = 330 - 190 * clamp((c - 1.5) / 5.6, 0, 1); want = to + b.dir * (Math.PI / 2) * clamp(1 - (d - R) / 260, -.2, 1.35); }
  else { if (!b.flip) { b.flip = true; b.dir *= -1; } want = Math.atan2(-h.y, -h.x) + Math.sin(b.t * 2) * .9; } if (c < 1) b.flip = false;
  let da = ((want - b.a + Math.PI * 3) % TAU) - Math.PI; b.a += clamp(da, -3.1 * dt, 3.1 * dt);
  const v = KIND.head.v * (1 + .05 * g.depth + Math.max(0, b.t - 40) * .012) * (h.born > 0 ? 0 : b.segs.length <= 5 ? .62 : 1); h.x = clamp(h.x + Math.cos(b.a) * v * dt, -A + 30, A - 30); h.y = clamp(h.y + Math.sin(b.a) * v * dt, -A + 30, A - 30); h.a = b.a;
  const q = b.path; if (hyp(h.x - q[0].x, h.y - q[0].y) > 6) q.unshift({ x: h.x, y: h.y }); b.segs = b.segs.filter(s => !s.dead); if (q.length > b.segs.length * 7 + 20) q.length = b.segs.length * 7 + 20;
  b.segs.forEach((s, i) => { if (s.doom) return; const p = q[Math.min(q.length - 1, (i + 1) * 6)]; const k = 1 - Math.exp(-16 * dt); s.x += (p.x - s.x) * k; s.y += (p.y - s.y) * k; });
  if (h.dead) {
    g.phase = 'fold'; g.foldT = 0; g.boss = null; g.score += Math.round(1500 * g.depth * mult(g)); g.ev.push({ k: 'fold', x: h.x, y: h.y, depth: g.depth });
    for (const f of g.foes) if (!f.dead && !f.doom) { f.doom = .1 + g.rnd() * .7; f.cx = f.x; f.cy = f.y; } g.bolts = []; g.vault = null;
  }
}

function look(g) { // What would close if you kept going?
  const n = g.trail.length; g.preview = null; if (n < 14) return; const sp = hyp(g.vx, g.vy); if (sp < 60) return;
  const p = { x: g.x, y: g.y }, q = { x: g.x + g.vx / sp * 150, y: g.y + g.vy / sp * 150 };
  for (let j = n - 8; j > 0; j--) { const c = cross(p, q, g.trail[j - 1], g.trail[j]); if (c) { const poly = g.trail.slice(j).concat([p, c]); if (shape(poly).area < 2600) return; g.preview = { poly, n: 0, d: hyp(c.x - g.x, c.y - g.y) / 150 }; for (const f of g.foes) { f.marked = !f.dead && f.born <= .25 && inside(poly, f.x, f.y); if (f.marked) g.preview.n++; } return; } }
}

export function step(g, ix, iy) {
  const dt = STEP; g.dt = dt; if (g.phase === 'dead' || g.phase === 'draft' || g.phase === 'won') return;
  const r = g.rnd; g.t += dt; g.inv -= dt; g.over -= dt; g.slow = Math.max(0, g.slow - dt);
  // Ship
  const l = hyp(ix, iy), sp = 335 * (1 + .12 * has(g, 'slip')); if (l > 1) { ix /= l; iy /= l; }
  const k = 1 - Math.exp(-13 * dt); g.vx += (ix * sp - g.vx) * k; g.vy += (iy * sp - g.vy) * k; const ox = g.x, oy = g.y;
  g.x = clamp(g.x + g.vx * dt, -A + 16, A - 16); g.y = clamp(g.y + g.vy * dt, -A + 16, A - 16);
  if (hyp(g.vx, g.vy) > 30) { let d = ((Math.atan2(g.vy, g.vx) - g.ang + Math.PI * 3) % TAU) - Math.PI; g.ang += d * (1 - Math.exp(-18 * dt)); }
  // Thread, and closing it
  const tr = g.trail, life = threadLife(g); for (const p of tr) p.t += dt; while (tr.length && tr[0].t > life) tr.shift();
  const last = tr.at(-1); if (!last || hyp(g.x - last.x, g.y - last.y) > 9) {
    const p = { x: g.x, y: g.y, t: 0 }; if (last && hyp(p.x - last.x, p.y - last.y) < 60) for (let j = tr.length - 6; j > 0; j--) { const near = j < tr.length - 16 && hyp(p.x - tr[j].x, p.y - tr[j].y) < 20, c = cross(last, p, tr[j - 1], tr[j]) || (near && { x: p.x, y: p.y }); if (c) { const poly = tr.slice(j).map(q => ({ x: q.x, y: q.y })); poly.push(c); if (collapse(g, poly)) { tr.length = 0; break; } if (!near) break; } }
    tr.push(p);
  }
  for (const f of g.foes) f.marked = false; look(g);
  for (let i = g.echoes.length - 1; i >= 0; i--) { const e = g.echoes[i]; e.t -= dt; if (e.t <= 0) { g.echoes.splice(i, 1); collapse(g, e.poly, true); } }
  if (g.chainT > 0 && (g.chainT -= dt) <= 0) { g.chain = 0; g.ev.push({ k: 'unchain' }); }
  // Pace
  if (g.phase === 'fight') { spawn(g, dt); if (g.t > FIGHT) startBoss(g); g.vaultT -= dt; if (g.vaultT <= 0 && !g.vault) { let x, y; do { x = (r() - .5) * 1.5 * A; y = (r() - .5) * 1.5 * A; } while (hyp(x - g.x, y - g.y) < 380); g.vault = { x, y, l: 22 }; g.ev.push({ k: 'vaultin', x, y }); } if (g.vault && (g.vault.l -= dt) <= 0) { g.vault = null; g.vaultT = 30; } }
  else if (g.phase === 'boss') { spawn(g, dt); boss(g, dt); }
  else if (g.phase === 'fold') { g.foldT += dt; g.inv = 1; if (g.foldT > 2.7 && g.depth === LAST && !g.won) { g.won = true; g.phase = 'won'; g.score += 25000; g.ev.push({ k: 'won' }); } else if (g.foldT > 2.7) { g.phase = 'fight'; g.depth++; g.t = 0; g.budget = 6; g.wave = 1.4; g.vaultT = 24; g.x *= .2; g.y *= .2; g.trail = []; g.inv = 2; g.hp = Math.min(g.maxhp, g.hp + 2); g.drafts++; g.rare = true; g.ev.push({ k: 'depth', depth: g.depth }); } }

  // Foes, with a coarse grid so they jostle and do not stack
  const cell = new Map(), key = (x, y) => ((x + 2000) / 48 | 0) * 1000 + ((y + 2000) / 48 | 0);
  for (const f of g.foes) if (f.born <= 0 && !f.dead) { const q = key(f.x, f.y); (cell.get(q) || cell.set(q, []).get(q)).push(f); }
  g.cell = cell; const fast = Math.min(1.45, 1 + .07 * (g.depth - 1));
  for (const f of g.foes) {
    if (f.dead) continue; f.hurt -= dt; if (f.doom) { f.doom -= dt; const q = 1 - Math.exp(-7 * dt); f.x += (f.cx - f.x) * q * .5; f.y += (f.cy - f.y) * q * .5; if (f.doom <= 0) { f.doom = 0; kill(g, f, true); } continue; }
    if (f.born > 0) { f.born -= dt; continue; }
    const K = KIND[f.k]; if (f.k !== 'seg' && f.k !== 'head') {
      f.t += dt; f.age = (f.age || 0) + dt; const dx = g.x - f.x, dy = g.y - f.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d; let tx = ux, ty = uy, v = K.v * fast * (1 + rage(f) * 1.25), turn = 5;
      if (f.k === 'drifter' || f.k === 'mini') { const w = Math.sin(f.t * 2 + f.id) * .35; tx = ux - uy * w; ty = uy + ux * w; }
      if (f.k === 'dart') { if (f.st === 0 && f.t > 2.6 && d < 560) { f.st = 1; f.t = 0; f.a = Math.atan2(dy, dx); g.ev.push({ k: 'aim', x: f.x, y: f.y }); } if (f.st === 1) { v = 0; if (f.t > .62) { f.st = 2; f.t = 0; f.vx = Math.cos(f.a) * 640; f.vy = Math.sin(f.a) * 640; } } else if (f.st === 2) { turn = 0; if (f.t > .55) { f.st = 0; f.t = 0; } } else f.a = Math.atan2(dy, dx); }
      if (f.k === 'weaver') for (const s of g.shots) { const sx = f.x - s.x, sy = f.y - s.y, q = hyp(sx, sy); if (q < 85) { const side = sx * -s.vy + sy * s.vx > 0 ? 1 : -1, m = hyp(s.vx, s.vy) || 1; f.vx += -s.vy / m * side * 1500 * dt; f.vy += s.vx / m * side * 1500 * dt; } }
      if (f.k === 'cutter' && tr.length > 10) { const q = tr[tr.length >> 1], ex = q.x - f.x, ey = q.y - f.y, m = hyp(ex, ey) || 1; tx = ex / m; ty = ey / m; }
      if (f.k === 'shell') f.a = Math.atan2(dy, dx); else if (f.k !== 'dart') f.a += dt * (f.k === 'turret' ? .6 : 1.6);
      if (f.k === 'turret' && f.t > 3.6) { f.t = 0; const n = 6 + g.depth; for (let i = 0; i < n; i++) { const a = f.a + i / n * TAU; g.bolts.push({ x: f.x, y: f.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, l: 6 }); } g.ev.push({ k: 'spit', x: f.x, y: f.y }); }
      f.slow -= dt; if (f.slow > 0) v *= .5; if (f.stun > 0) { f.stun -= dt; turn = 0; }
      const q = 1 - Math.exp(-turn * dt); f.vx += (tx * v - f.vx) * q; f.vy += (ty * v - f.vy) * q;
      const cx = (f.x + 2000) / 48 | 0, cy = (f.y + 2000) / 48 | 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = cell.get((cx + i) * 1000 + cy + j); if (c) for (const o of c) if (o !== f && o.k !== 'seg') { const sx = f.x - o.x, sy = f.y - o.y, m = hyp(sx, sy), R = (f.r + o.r) * .95; if (m < R && m > .01) { f.x += sx / m * (R - m) * .18; f.y += sy / m * (R - m) * .18; } } }
      f.x = clamp(f.x + f.vx * dt, -A + f.r, A - f.r); f.y = clamp(f.y + f.vy * dt, -A + f.r, A - f.r);
    }
    if (hyp(f.x - g.x, f.y - g.y) < f.r * .78 + 8 && g.inv <= 0) ouch(g, f.k);
    if ((has(g, 'wire') || has(g, 'tar') || f.k === 'cutter') && tr.length > 4) for (let i = 0; i < tr.length - 3; i += 2) if (Math.abs(tr[i].x - f.x) < f.r + 5 && Math.abs(tr[i].y - f.y) < f.r + 5) { if (has(g, 'tar')) f.slow = .5; if (f.k === 'cutter') { tr.splice(0, i + 1); g.ev.push({ k: 'cut', x: f.x, y: f.y }); } if (has(g, 'wire')) hurt(g, f, 4.5 * has(g, 'wire') * dt, false); break; }
  }
  // Gun: thins the crowd, never enough alone
  g.fire -= dt * (g.over > 0 ? 3 : 1); if (g.fire <= 0) {
    let best = null, bd = 430; for (const f of g.foes) if (!f.dead && !f.doom && f.born <= 0) { const d = hyp(f.x - g.x, f.y - g.y); if (d < bd) { bd = d; best = f; } }
    if (best) { g.fire = .46 / (1 + .3 * has(g, 'rapid')); const n = 1 + has(g, 'split'), a = Math.atan2(best.y + best.vy * bd / 760 - g.y, best.x + best.vx * bd / 760 - g.x); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .13; g.shots.push({ x: g.x, y: g.y, vx: Math.cos(b) * 760, vy: Math.sin(b) * 760, d: 1 + .5 * has(g, 'pierce'), pierce: has(g, 'pierce'), l: .7, hit: [] }); } g.ev.push({ k: 'shot' }); } else g.fire = .05;
  }
  for (const s of g.shots) {
    s.l -= dt; if (s.seek) { let b = null, bd = 300; for (const f of g.foes) if (!f.dead && !f.doom && f.born <= 0) { const d = hyp(f.x - s.x, f.y - s.y); if (d < bd) { bd = d; b = f; } } if (b) { const q = 1 - Math.exp(-9 * dt); s.vx += ((b.x - s.x) / bd * 560 - s.vx) * q; s.vy += ((b.y - s.y) / bd * 560 - s.vy) * q; } }
    s.x += s.vx * dt; s.y += s.vy * dt; if (Math.abs(s.x) > A || Math.abs(s.y) > A) s.l = 0;
    const cx = (s.x + 2000) / 48 | 0, cy = (s.y + 2000) / 48 | 0; out: for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = cell.get((cx + i) * 1000 + cy + j); if (c) for (const f of c) if (!f.dead && !f.doom && hyp(f.x - s.x, f.y - s.y) < f.r + 5 && !s.hit.includes(f.id)) { if (f.k === 'shell' && Math.cos(Math.atan2(-s.vy, -s.vx) - f.a) > .2) { s.l = 0; g.ev.push({ k: 'block', x: s.x, y: s.y }); break out; } hurt(g, f, s.d, false); s.hit.push(f.id); g.ev.push({ k: 'hit', x: s.x, y: s.y }); if (s.pierce-- <= 0) { s.l = 0; break out; } } }
  }
  g.shots = g.shots.filter(s => s.l > 0);
  if (has(g, 'orbit')) { g.orb += dt * 2.7; const n = has(g, 'orbit'); for (let i = 0; i < n; i++) { const a = g.orb + i / n * TAU, x = g.x + Math.cos(a) * 82, y = g.y + Math.sin(a) * 82; for (const f of g.foes) if (!f.dead && f.born <= 0 && hyp(f.x - x, f.y - y) < f.r + 13) hurt(g, f, 13 * dt, false); } }
  for (const h of g.holes) { h.l -= dt; for (const f of g.foes) { if (f.dead || f.doom || f.k === 'seg' || f.k === 'head') continue; const dx = h.x - f.x, dy = h.y - f.y, d = hyp(dx, dy); if (d < 260) { f.x += dx / (d || 1) * 150 * dt; f.y += dy / (d || 1) * 150 * dt; if (d < 46) hurt(g, f, 22 * dt, true); } } } g.holes = g.holes.filter(h => h.l > 0);
  for (const b of g.bolts) { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; if (Math.abs(b.x) > A || Math.abs(b.y) > A) b.l = 0; else if (g.inv <= 0 && hyp(b.x - g.x, b.y - g.y) < 13) { b.l = 0; ouch(g, 'bullet'); } } g.bolts = g.bolts.filter(b => b.l > 0);
  // Shards
  const R = 115 * (1 + .8 * has(g, 'magnet')); let got = 0;
  for (const s of g.shards) { s.t += dt; if (s.home > 0 && (s.home -= dt) <= 0) s.pull = 1; const dx = g.x - s.x, dy = g.y - s.y, d = hyp(dx, dy) || 1; if (d < R || g.phase === 'fold') s.pull = 1; if (s.pull) { s.pv = Math.min(1150, (s.pv || 120) + 1500 * dt); s.x += dx / d * Math.min(d, s.pv * dt); s.y += dy / d * Math.min(d, s.pv * dt); if (d < 20) { s.got = 1; got++; g.xp += s.v; g.score += Math.round(2 * s.v * mult(g)); g.ev.push({ k: 'shard', x: s.x, y: s.y }); } } else { s.x = clamp(s.x + s.vx * dt, -A, A); s.y = clamp(s.y + s.vy * dt, -A, A); s.vx *= 1 - 3 * dt; s.vy *= 1 - 3 * dt; } }
  if (got) g.shards = g.shards.filter(s => !s.got);
  g.foes = g.foes.filter(f => !f.dead);
  while (g.xp >= g.need) { g.xp -= g.need; g.lvl++; g.need = Math.round(5 + g.lvl * 4.5 + g.lvl * g.lvl * .55); g.drafts++; g.ev.push({ k: 'level' }); }
  if (g.drafts > 0 && g.phase !== 'fold' && g.phase !== 'dead' && !g.foes.some(f => f.doom)) draft(g);
}
export const onward = g => { if (g.phase === 'won') { g.phase = 'fold'; g.foldT = 2.7; } };
function ouch(g, by) {
  g.hp--; g.hitBy = by; g.chain = 0; g.chainT = 0; g.trail = []; g.inv = 1.7; g.ev.push({ k: 'ouch', by, hp: g.hp });
  for (const f of g.foes) { const dx = f.x - g.x, dy = f.y - g.y, d = hyp(dx, dy) || 1; if (d < 250 && f.k !== 'seg' && f.k !== 'head') { f.vx = dx / d * 620; f.vy = dy / d * 620; f.stun = .45; hurt(g, f, 2, false); } }
  g.bolts = g.bolts.filter(b => hyp(b.x - g.x, b.y - g.y) > 280); if (g.hp <= 0) { g.phase = 'dead'; g.ev.push({ k: 'dead', by }); }
}
function draft(g) {
  const pool = g.deck.filter(k => has(g, k) < CARDS[k].max && !(k === 'hull' && has(g, 'glass'))), pick = [];
  while (pick.length < 3 && pool.length) { const w = pool.map(k => CARDS[k].rare ? (g.rare ? 3 : .55) : g.rare ? .8 : 1 + .5 * !!has(g, k)); let q = g.rnd() * w.reduce((a, b) => a + b, 0), i = 0; while ((q -= w[i]) > 0 && i < w.length - 1) i++; pick.push(pool.splice(i, 1)[0]); }
  g.drafts--; g.rare = false; if (!pick.length) { g.hp = Math.min(g.maxhp, g.hp + 1); return; } g.back = g.phase; g.phase = 'draft'; g.offer = pick; g.ev.push({ k: 'draft' });
}
export function choose(g, i) {
  const k = g.offer?.[i]; if (!k) return; g.cards[k] = has(g, k) + 1; if (k === 'hull') { g.maxhp++; g.hp = Math.min(g.maxhp, g.hp + 1); } if (k === 'glass') { g.maxhp = 1; g.hp = 1; }
  g.offer = null; g.phase = g.back; g.inv = Math.max(g.inv, .9); g.ev.push({ k: 'pick', card: k });
}

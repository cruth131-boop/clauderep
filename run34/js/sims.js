// „Daheim“ – kleines Lebens-Sim nach dem Roadtrip: ein Haus im Querschnitt, Bedürfnisse, Mitbewohner
// und Besuch mit kleinen Aufgaben. Wer klingelt und was gesagt wird, kommt aus der privaten Config (sims.episodes).
import { drawCharacter, drawPerson, drawCat, drawFaceOn, roundRect, drawWaffleCup } from './character.js';
import { assets } from './assets.js';
import { emoji } from './emoji.js';
import { sfx, playMusic } from './audio.js';

const TAU = Math.PI * 2;
const VW = 600, VH = 320;
const HX = 112, RW = 160;                 // Haus beginnt bei x=112, drei Zimmer à 160
const FY = [290, 172];                    // Fußboden unten / oben
const STAIR = [{ x: 498 }, { x: 552 }];   // Treppenende unten / oben
const DOOR_X = 578;
const SC = 0.56;                          // Figurengröße
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;

// Bedürfnisse (0..100) mit Verfall pro Sekunde
const NEEDS = [['hunger', '🍕', 0.34], ['energy', '😴', 0.22], ['fun', '🎉', 0.3], ['hygiene', '🚿', 0.24], ['social', '💬', 0.28]];

// Möbel & Aktionen: Position, Etage (0 unten, 1 oben), Dauer, Wirkung
const OBJ = {
  fridge: { x: 128, f: 0, w: 30, h: 64, dur: 2.6, need: { hunger: 45 }, say: 'Mmmh! 🧀', label: 'Kühlschrank' },
  stove: { x: 168, f: 0, w: 30, h: 36, dur: 4.5, need: { hunger: 75, fun: 5 }, say: 'Selbst gekocht! 🍲', label: 'Herd' },
  bar: { x: 208, f: 0, w: 30, h: 60, dur: 2.4, need: { fun: 22, social: 8 }, say: 'Prost! 🥂', label: 'Bar' },
  bowl: { x: 250, f: 0, w: 22, h: 14, dur: 1.6, need: {}, say: 'Napf ist voll! 🐟', label: 'Napf' },
  sofa: { x: 325, f: 0, w: 70, h: 34, dur: 4, need: { fun: 50, energy: 8 }, say: 'Herrlich! 📺', label: 'Sofa' },
  stereo: { x: 410, f: 0, w: 26, h: 40, dur: 3.5, need: { fun: 35 }, say: 'Lauter! 🎶', label: 'Musik' },
  bed: { x: 190, f: 1, w: 86, h: 30, dur: 5.5, need: { energy: 85 }, say: 'Ausgeschlafen! ☀️', label: 'Bett' },
  shower: { x: 305, f: 1, w: 40, h: 78, dur: 3.6, need: { hygiene: 95 }, say: 'Frisch geduscht! ✨', label: 'Dusche' },
  desk: { x: 470, f: 1, w: 56, h: 36, dur: 4, need: { fun: -12 }, taler: 8, say: 'Feierabend! 💻', label: 'Schreibtisch' },
};

// Platzhalter-Geschichte (die echte steht in der privaten Config)
const DEFAULT_EPISODES = [
  { who: ['him'], line: 'Endlich wieder daheim! Ab aufs Sofa. 🛋️', goal: 'Entspann dich auf dem Sofa', steps: ['sofa'], done: 'So lässt es sich leben!', reward: 10 },
  { who: ['fips'], line: 'Miau!! (Der Napf ist leer)', goal: 'Fülle den Napf', steps: ['bowl'], done: 'Schnurr… 🐾', reward: 10 },
  { who: ['cameo1'], line: 'Hier wurde ja ewig nicht gesaugt!', goal: 'Sauge 3 Flecken weg', steps: ['dirt', 'dirt', 'dirt'], dirt: 3, done: 'Blitzblank! ✨', reward: 20 },
  { who: ['cameo1', 'cameo2'], line: 'Hausparty?!', goal: 'Mach Musik an', steps: ['stereo'], done: 'PARTY! 🎉', reward: 30, party: true },
];

// ---------------------------------------------------------------------------
// Bewegung durchs Haus (mit Treppe)
// ---------------------------------------------------------------------------
function goTo(m, x, f) {
  m.path = [];
  const cur = m.climb ? m.climb.to : m.f; // mitten auf der Treppe: erst zu Ende steigen
  if (f !== cur) { m.path.push({ x: STAIR[cur].x, f: cur }, { climbTo: f }); }
  m.path.push({ x, f });
}
function stepMover(m, dt, speed) {
  if (m.climb) {
    m.climb.k += dt / 0.9; m.moving = true;
    const a = STAIR[m.climb.from], b = STAIR[m.climb.to], k = Math.min(1, m.climb.k);
    m.x = lerp(a.x, b.x, k); m.yOff = lerp(FY[m.climb.from], FY[m.climb.to], k) - FY[m.f];
    m.dir = b.x > a.x ? 1 : -1;
    if (k >= 1) { m.f = m.climb.to; m.yOff = 0; m.climb = null; }
    return false;
  }
  const wp = m.path[0];
  if (!wp) { m.moving = false; return true; }
  if (wp.climbTo != null) { m.climb = { from: m.f, to: wp.climbTo, k: 0 }; m.path.shift(); return false; }
  const dx = wp.x - m.x;
  if (Math.abs(dx) < 2) { m.x = wp.x; m.path.shift(); m.moving = m.path.length > 0; return m.path.length === 0; }
  m.dir = dx > 0 ? 1 : -1; m.x += m.dir * Math.min(Math.abs(dx), speed * dt); m.moving = true; m.phase = (m.phase || 0) + dt * 11;
  return false;
}
const footY = (m) => FY[m.f] + (m.yOff || 0);
const mover = (x, f) => ({ x, f, yOff: 0, path: [], climb: null, dir: 1, phase: 0, moving: false });

// ---------------------------------------------------------------------------
export class SimsScene {
  constructor({ state, outfit, onExit, onSave, onTaler, toast } = {}) {
    this.o = { onExit, onSave, onTaler, toast };
    this.outfit = outfit;
    this.cfg = assets.config.sims || {};
    this.eps = this.cfg.episodes?.length ? this.cfg.episodes : DEFAULT_EPISODES;
    const st = state || {};
    this.needs = { hunger: 70, energy: 75, fun: 55, hygiene: 70, social: 50, ...(st.needs || {}) };
    this.epIdx = st.ep || 0; this.storyDone = !!st.done;
    this.t = 0; this.pops = []; this.parts = []; this.dirt = [];
    this.kim = mover(440, 0); this.act = null; this.target = null;
    this.him = { ...mover(180, 0), wait: 2, doing: null };
    this.cat = { ...mover(380, 0), wait: 1, sit: true };
    this.visitors = []; this.ep = null; this.epState = 'gap'; this.epT = this.epIdx === 0 && !this.storyDone ? 2 : 5;
    this.party = 0; this.bubble = null; this.catFed = 0; this.exitHint = 0;
    this.titleT = 3;
    playMusic('minuet');
  }

  // Bildschirm -> Haus-Koordinaten
  layout(V) { const s = Math.min(V.w / VW, V.h / VH); this.s = s; this.ox = (V.w - VW * s) / 2; this.oy = (V.h - VH * s) / 2; }

  persist() { this.o.onSave?.({ ep: this.epIdx, done: this.storyDone, needs: Object.fromEntries(Object.entries(this.needs).map(([k, v]) => [k, Math.round(v)])) }); }
  pop(x, y, text, color = '#fff', size = 12) { this.pops.push({ x, y, text, color, size, t: 0 }); }
  hearts(x, y, n = 6, e = '❤️') { for (let i = 0; i < n; i++) this.parts.push({ e, x: x + rand(-14, 14), y: y - rand(0, 20), vx: rand(-14, 14), vy: -rand(26, 60), t: 0, life: rand(1, 1.8), s: rand(9, 14) }); }

  // ------------------------------------------------------------------ Eingabe
  tap(sx, sy, V) {
    this.layout(V);
    const x = (sx - this.ox) / this.s, y = (sy - this.oy) / this.s;
    if (x < 100 && y > VH - 36) { this.persist(); this.o.onExit?.(); return; } // Zurück-Knopf
    if (x < HX - 6) return;
    const k = this.kim;
    if (this.act && this.act.t < this.act.dur) { this.act = null; } // Aktion abbrechen
    const f = y < FY[1] + 4 ? 1 : 0;
    const near = (px, py, r) => Math.hypot(x - px, y - py) < r;
    // Flecken
    for (const d of this.dirt) if (near(d.x, FY[d.f] - 4, 18)) { this.setTarget({ kind: 'dirt', dirt: d, x: d.x - 14, f: d.f }); return; }
    // Besuch, Partner, Katze
    for (const v of this.visitors) if (!v.leaving && near(v.x, footY(v) - 36, 24)) { this.setTarget({ kind: 'talk', who: v, x: v.x - 26, f: v.f }); return; }
    if (near(this.him.x, footY(this.him) - 36, 22)) { this.setTarget({ kind: 'him', x: this.him.x - 22, f: this.him.f }); return; }
    if (near(this.cat.x, footY(this.cat) - 10, 20)) { this.setTarget({ kind: 'cat', x: this.cat.x - 20, f: this.cat.f }); return; }
    // Möbel
    for (const [id, ob] of Object.entries(OBJ)) {
      if (ob.f === f && Math.abs(x - ob.x) < ob.w / 2 + 6 && y > FY[f] - ob.h - 10 && y < FY[f] + 6) { this.setTarget({ kind: 'obj', id, x: ob.x + (id === 'bowl' ? -12 : 0), f }); return; }
    }
    if (f === 0 && Math.abs(x - 455) < 14 && y > FY[0] - 60) { this.o.toast?.(this.cfg.vacHint || '🧹 Tippe auf einen Fleck, dann wird er weggesaugt!'); return; }
    if (y > 44) { this.setTarget({ kind: 'walk', x: clamp(x, HX + 12, DOOR_X - 12), f }); sfx('tap', 2); }
    void k;
  }
  setTarget(tg) { this.target = tg; goTo(this.kim, tg.x, tg.f); sfx('tap', 4); }

  // ------------------------------------------------------------------ Geschichte
  stepDone(kind) {
    const ep = this.ep; if (!ep || this.epState !== 'active') return;
    if (ep.steps[ep.i] !== kind) return;
    ep.i++;
    sfx('collect');
    if (ep.i >= ep.steps.length) this.finishEpisode();
  }
  startEpisode() {
    const src = this.storyDone ? pick(this.eps.filter((e) => !e.party)) : this.eps[this.epIdx];
    if (!src) { this.storyDone = true; this.epT = 8; return; }
    const ep = this.ep = { ...src, i: 0, steps: src.steps || [] };
    this.epState = 'arrive'; this.epT = 0;
    const who = (ep.who || []).map((w) => (typeof w === 'string' ? { face: w } : w));
    ep.speaker = null;
    const guests = who.filter((w) => w.face !== 'him' && w.face !== 'fips');
    if (guests.length) { sfx('beep'); this.pop(DOOR_X - 10, FY[0] - 70, '🔔 Ding dong!', '#ffd23f', 12); }
    guests.forEach((w, i) => {
      const slot = 452 - i * (guests.length > 4 ? 22 : 30);
      const v = { ...mover(DOOR_X + 18 + i * 16, 0), ...w, slot, col: w.color || pick(['#5b7bd5', '#d55b8f', '#3ea37a', '#d58a3e', '#8e5aa8']), arrived: false };
      goTo(v, Math.max(HX + 150, slot), 0); this.visitors.push(v);
    });
    ep.speaker = who[0]?.face === 'him' ? this.him : who[0]?.face === 'fips' ? this.cat : this.visitors[this.visitors.length - guests.length] || null;
    for (let i = 0; i < (ep.dirt || 0); i++) this.addDirt();
    if (ep.flee) { const fl = { ...mover(DOOR_X - 30, 0), face: ep.flee.face, col: '#1f7a3a', suit: 'track', fleeing: true, line: ep.flee.line, hide: ep.flee.hide }; goTo(fl, OBJ.shower.x, 1); this.visitors.push(fl); } // flüchtet nach oben und versteckt sich in der Dusche
  }
  finishEpisode() {
    const ep = this.ep; this.epState = 'done'; this.epT = 0;
    sfx('fanfare');
    const sp = ep.speaker || this.kim;
    this.bubble = { m: sp, text: ep.done || 'Danke! ❤️', t: 0, dur: 3.6 };
    if (ep.kimi) this.kimSay = { text: ep.kimi, t: 0 };
    this.hearts(sp.x, footY(sp) - 60, 8, ep.party ? '🎉' : '❤️');
    const n = this.o.onTaler?.(ep.reward || 10) ?? 0; if (n) this.pop(this.kim.x, footY(this.kim) - 84, `+${n} 🪙`, '#ffd23f', 13);
    if (ep.party) { this.party = 14; playMusic('bday30'); }
    if (!this.storyDone) { this.epIdx++; if (this.epIdx >= this.eps.length) { this.storyDone = true; this.o.toast?.(this.cfg.endToast || '🏠 Geschichte geschafft – ab jetzt freies Spiel!'); } }
    for (const k of Object.keys(this.needs)) this.needs[k] = clamp(this.needs[k] + 6, 0, 100);
    this.needs.social = clamp(this.needs.social + 25, 0, 100);
    this.persist();
  }
  addDirt() {
    if (this.dirt.length >= 5) return;
    const f = Math.random() < 0.7 ? 0 : 1;
    this.dirt.push({ x: rand(HX + 30, f ? 520 : 470), f, e: pick(['💩', '🍂', '🧦', '🕸️', '🍕']), t: 0 });
  }

  // ------------------------------------------------------------------ Update
  update(dt) {
    this.t += dt; this.titleT -= dt;
    const k = this.kim, N = this.needs;
    for (const [key, , rate] of NEEDS) N[key] = clamp(N[key] - rate * dt * (this.act ? 0.4 : 1), 0, 100);
    // Kimi
    if (!this.act) {
      const arrived = stepMover(k, dt, 118);
      if (arrived && this.target) this.beginAct(this.target);
    } else {
      this.act.t += dt;
      const a = this.act;
      if (a.kind === 'talk' || a.kind === 'him' || a.kind === 'cat') k.dir = (a.kind === 'talk' ? a.who.x : a.kind === 'him' ? this.him.x : this.cat.x) > k.x ? 1 : -1;
      if (a.t >= a.dur) this.endAct(a);
    }
    if (this.kimSay && (this.kimSay.t += dt) > 3.2) this.kimSay = null;
    // Partner: wuselt selbstständig herum
    const h = this.him;
    if (h.doing) { h.doing.t += dt; if (h.doing.t > h.doing.dur) { h.doing = null; h.wait = rand(1.5, 4); } }
    else if (stepMover(h, dt, 80)) {
      if (h.next) { h.doing = { id: h.next, t: 0, dur: rand(3, 5) }; h.next = null; }
      else if ((h.wait -= dt) <= 0 && !(this.act?.kind === 'him')) { const id = pick(['fridge', 'stove', 'sofa', 'desk', 'bar', 'sofa', 'stereo']); if (!(this.act?.id === id || this.target?.id === id)) { h.next = id; goTo(h, OBJ[id].x + (id === 'sofa' ? 14 : 10), OBJ[id].f); } else h.wait = 2; }
    }
    // Fips
    const c = this.cat;
    if (stepMover(c, dt, c.hungry ? 150 : 70)) {
      if (c.toBowl) { c.toBowl = false; c.eat = 3; c.sit = true; this.hearts(c.x, FY[0] - 22, 4); sfx('meow'); }
      c.sit = true; if (c.eat > 0) c.eat -= dt;
      else if ((c.wait -= dt) <= 0) { c.wait = rand(3, 8); c.sit = false; goTo(c, rand(HX + 20, 440), Math.random() < 0.8 ? 0 : 1); }
    } else c.sit = false;
    // Besuch
    for (const v of this.visitors) {
      const arr = stepMover(v, dt, v.fleeing ? 170 : 90);
      if (arr && !v.arrived) { v.arrived = true; if (v.fleeing) { v.gone = true; this.pop(OBJ.shower.x, FY[1] - 84, v.hide || '🙈 versteckt sich in der Dusche', '#fff', 10); sfx('zip'); } }
      if (arr && v.leaving) v.gone = true;
    }
    this.visitors = this.visitors.filter((v) => !v.gone);
    // Geschichte
    this.epT += dt;
    if (this.epState === 'gap') { if (this.epT > (this.storyDone ? 22 : 5) && !this.party) this.startEpisode(); }
    else if (this.epState === 'arrive') {
      const sp = this.ep.speaker;
      if (!sp || sp === this.him || sp === this.cat || sp.arrived || this.epT > 6) { this.epState = 'active'; this.epT = 0; this.bubble = { m: sp || this.kim, text: this.ep.line, t: 0, dur: 4.5 }; if (sp === this.cat) sfx('meow'); else sfx('cheer'); }
    } else if (this.epState === 'active') {
      if (this.ep.steps.length === 0) this.finishEpisode();
      else if (!this.bubble && Math.floor(this.epT / 9) !== Math.floor((this.epT - dt) / 9)) this.bubble = { m: this.ep.speaker || this.kim, text: this.ep.line, t: 0, dur: 3.2 }; // Erinnerung
    } else if (this.epState === 'done') {
      if (this.epT > (this.ep.party ? 13 : 4)) {
        for (const v of this.visitors) if (!v.leaving) { v.leaving = true; goTo(v, DOOR_X + 40, 0); }
        this.epState = 'gap'; this.epT = 0; this.ep = null;
        if (this.party <= 0) playMusic('minuet');
      }
    }
    if (this.bubble && (this.bubble.t += dt) > this.bubble.dur) this.bubble = null;
    if (this.party > 0) { this.party -= dt; if (Math.random() < dt * 14) this.parts.push({ e: pick(['🎉', '🎊', '✨', '💃']), x: rand(HX, HX + 480), y: 50, vx: rand(-10, 10), vy: rand(40, 90), t: 0, life: 2.6, s: rand(9, 14) }); if (this.party <= 0) playMusic('minuet'); }
    // Schmutz kommt im freien Spiel von allein
    if (Math.floor(this.t / 26) !== Math.floor((this.t - dt) / 26) && this.epState === 'gap') this.addDirt();
    for (const p of this.pops) { p.t += dt; p.y -= 16 * dt; }
    this.pops = this.pops.filter((p) => p.t < 1.8);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (Math.floor(this.t / 20) !== Math.floor((this.t - dt) / 20)) this.persist();
  }

  beginAct(tg) {
    this.target = null;
    if (tg.kind === 'walk') return;
    if (tg.kind === 'obj') { const ob = OBJ[tg.id]; this.act = { kind: 'obj', id: tg.id, t: 0, dur: ob.dur }; if (tg.id === 'stereo') sfx('power'); }
    else if (tg.kind === 'dirt') this.act = { kind: 'dirt', dirt: tg.dirt, t: 0, dur: 1.4 };
    else if (tg.kind === 'talk') this.act = { kind: 'talk', who: tg.who, t: 0, dur: 2.4 };
    else if (tg.kind === 'him') this.act = { kind: 'him', t: 0, dur: 2 };
    else if (tg.kind === 'cat') { this.act = { kind: 'cat', t: 0, dur: 1.8 }; this.cat.path = []; this.cat.wait = 3; }
  }
  endAct(a) {
    const k = this.kim, N = this.needs, y = footY(k) - 78;
    this.act = null;
    const add = (o) => { for (const [key, v] of Object.entries(o || {})) N[key] = clamp(N[key] + v, 0, 100); };
    if (a.kind === 'obj') {
      const ob = OBJ[a.id]; add(ob.need); this.pop(k.x, y, ob.say, '#fff', 11);
      if (ob.taler) { const n = this.o.onTaler?.(ob.taler) ?? 0; if (n) this.pop(k.x, y - 14, `+${n} 🪙`, '#ffd23f', 12); }
      if (a.id === 'bowl') { this.cat.toBowl = true; this.cat.hungry = true; goTo(this.cat, OBJ.bowl.x + 10, 0); setTimeout(() => { this.cat.hungry = false; }, 4000); }
      if (a.id === 'stereo' && this.party <= 0) this.party = 5;
      sfx(a.id === 'bar' ? 'wine' : 'collect');
      this.stepDone(a.id);
    } else if (a.kind === 'dirt') {
      this.dirt = this.dirt.filter((d) => d !== a.dirt); add({ fun: -3 }); this.pop(k.x + 14, y + 40, '✨', '#fff', 14); sfx('zip'); this.stepDone('dirt');
    } else if (a.kind === 'talk') { add({ social: 35, fun: 8 }); this.hearts(a.who.x, footY(a.who) - 60, 3, '💬'); this.stepDone('talk'); }
    else if (a.kind === 'him') { add({ social: 30, fun: 10 }); this.hearts((k.x + this.him.x) / 2, y + 10, 6); sfx('heart'); this.stepDone('him'); }
    else if (a.kind === 'cat') { add({ fun: 16, social: 10 }); this.hearts(this.cat.x, footY(this.cat) - 22, 4); sfx('meow'); this.stepDone('cat'); }
  }

  // ------------------------------------------------------------------ Zeichnen
  draw(g, V) {
    this.layout(V);
    const t = this.t;
    // Himmel (langsamer Tag-Nacht-Wechsel)
    const day = 0.5 + 0.5 * Math.cos(t / 70 * TAU), night = 1 - day;
    const sk = g.createLinearGradient(0, 0, 0, V.h); sk.addColorStop(0, `rgb(${40 + day * 90 | 0},${60 + day * 130 | 0},${110 + day * 120 | 0})`); sk.addColorStop(1, `rgb(${120 + day * 110 | 0},${110 + day * 120 | 0},${150 + day * 90 | 0})`);
    g.fillStyle = sk; g.fillRect(0, 0, V.w, V.h);
    g.save(); g.translate(this.ox, this.oy); g.scale(this.s, this.s);
    if (night > 0.5) { g.fillStyle = `rgba(255,255,255,${(night - 0.5) * 1.6})`; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc((i * 97) % VW, (i * 31) % 40 + 4, 0.9, 0, TAU); g.fill(); } }
    // Rasen
    g.fillStyle = '#5f9a3c'; g.fillRect(-400, FY[0], VW + 800, 60); g.fillStyle = '#4f8a32'; g.fillRect(-400, FY[0], VW + 800, 3);
    this.drawHouse(g, t, night);
    // Flecken
    for (const d of this.dirt) emoji(g, d.e, d.x, FY[d.f] - 6, 13, Math.sin(t * 2 + d.x) * 0.1);
    // Figuren nach Etage (oben zuerst)
    const sprites = [];
    sprites.push({ y: footY(this.cat), fn: () => this.drawCatSprite(g, t) });
    sprites.push({ y: footY(this.him), fn: () => this.drawHim(g, t) });
    for (const v of this.visitors) sprites.push({ y: footY(v), fn: () => this.drawVisitor(g, v, t) });
    sprites.push({ y: footY(this.kim) + 0.1, fn: () => this.drawKim(g, t) });
    sprites.sort((a, b) => a.y - b.y).forEach((s) => s.fn());
    this.drawFront(g, t);
    // Partikel, Sprechblasen
    for (const p of this.parts) { g.globalAlpha = clamp(1 - p.t / p.life, 0, 1); emoji(g, p.e, p.x, p.y, p.s); } g.globalAlpha = 1;
    if (this.bubble) { const m = this.bubble.m; speech(g, m.x, footY(m) - (m === this.cat ? 34 : 86), this.bubble.text); }
    if (this.kimSay) speech(g, this.kim.x, footY(this.kim) - 92, this.kimSay.text, '#ff4fa3');
    for (const v of this.visitors) if (v.fleeing && v.line) speech(g, v.x, footY(v) - 84, v.line);
    for (const p of this.pops) { g.globalAlpha = clamp(1.8 - p.t, 0, 1); g.font = `900 ${p.size}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); } g.globalAlpha = 1;
    this.drawHud(g, t);
    g.restore();
  }

  drawHouse(g, t, night) {
    const x0 = HX, x1 = HX + RW * 3, top = 58;
    // Dach
    g.fillStyle = '#8d3b2b'; g.beginPath(); g.moveTo(x0 - 14, top); g.lineTo(x0 + 60, 22); g.lineTo(x1 - 60, 22); g.lineTo(x1 + 14, top); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 5; i++) g.fillRect(x0 - 10 + i * 4, top - 6 - i * 7, x1 - x0 + 20 - i * 8, 1.5);
    g.fillStyle = '#7a3a28'; g.fillRect(x1 - 110, 8, 18, 22); g.fillStyle = 'rgba(230,230,230,0.5)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x1 - 101 + Math.sin(t + i) * 4, 2 - i * 9 - ((t * 6) % 9), 4 + i, 0, TAU); g.fill(); }
    // Zimmer-Rückwände
    const walls = [['#f6e3c0', '#cfe6ee', '#e6dcf2'], ['#ffe9b8', '#f3d9c4', '#e9e4da']]; // [oben], [unten]
    for (let f = 1; f >= 0; f--) for (let r = 0; r < 3; r++) {
      const rx = x0 + r * RW, ry = f ? top : FY[1] + 6, rh = (f ? FY[1] : FY[0]) - ry;
      g.fillStyle = walls[f ? 0 : 1][r]; g.fillRect(rx, ry, RW, rh);
      g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(rx, ry + rh - 14, RW, 14); // Sockelleiste
      // Fenster
      if (!(f === 0 && r === 2)) { const wx = rx + (r === 1 ? 104 : 96), wy = ry + 16; g.fillStyle = `rgb(${120 + (1 - night) * 80 | 0},${150 + (1 - night) * 70 | 0},${200 + (1 - night) * 40 | 0})`; g.fillRect(wx, wy, 38, 30); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(wx, wy, 38, 30); g.beginPath(); g.moveTo(wx + 19, wy); g.lineTo(wx + 19, wy + 30); g.stroke(); }
    }
    if (this.party > 0) { g.save(); g.globalAlpha = 0.22; for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff4fa3', '#3ee6b4', '#ffd23f', '#7cc6ff'][(i + Math.floor(t * 4)) % 4]; g.beginPath(); g.moveTo(350, FY[1] + 10); g.lineTo(270 + i * 32, FY[0]); g.lineTo(300 + i * 32, FY[0]); g.fill(); } g.restore(); }
    // Decken / Böden / Wände
    g.fillStyle = '#b08a5a'; g.fillRect(x0, FY[1], RW * 3, 6); g.fillStyle = '#8a6a44'; g.fillRect(x0, FY[0], RW * 3, 5);
    g.fillStyle = '#6d5a4a'; for (let r = 1; r < 3; r++) { g.fillRect(x0 + r * RW - 2, top, 4, FY[1] - top - 46); g.fillRect(x0 + r * RW - 2, FY[1] + 6, 4, FY[0] - FY[1] - 52); } // Zwischenwände mit Türöffnung
    g.fillStyle = '#5d4b3d'; g.fillRect(x0 - 5, top, 5, FY[0] - top + 5); g.fillRect(x1, top, 5, FY[0] - top - 62);
    // --- Möbel unten: Küche
    const y0 = FY[0], y1 = FY[1];
    g.fillStyle = '#e9edf0'; roundRect(g, 113, y0 - 64, 30, 64, 3); g.fill(); g.fillStyle = '#c9d2d8'; g.fillRect(113, y0 - 40, 30, 1.5); g.fillStyle = '#90a4ae'; g.fillRect(138, y0 - 58, 2, 12); g.fillRect(138, y0 - 34, 2, 14);
    g.fillStyle = '#d9d2c4'; g.fillRect(150, y0 - 34, 44, 34); g.fillStyle = '#2b2b2b'; g.fillRect(153, y0 - 36, 30, 3); g.fillStyle = '#444'; g.fillRect(156, y0 - 26, 24, 18); g.fillStyle = '#8a8378'; g.fillRect(150, y0 - 36, 44, 2);
    if (this.act?.id === 'stove' || this.him.doing?.id === 'stove') { emoji(g, '🍲', 168, y0 - 44, 14); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(166 + i * 3, y0 - 56 - ((t * 14 + i * 5) % 14), 2, 0, TAU); g.fill(); } }
    g.fillStyle = '#7a5234'; g.fillRect(196, y0 - 60, 26, 60); g.fillStyle = '#5d3f2a'; for (let r = 0; r < 3; r++) g.fillRect(196, y0 - 42 + r * 18, 26, 2);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { g.fillStyle = ['#2e7d32', '#f6d64a', '#8e2b2b'][(r + i) % 3]; g.fillRect(199 + i * 8, y0 - 55 + r * 18, 5, 12); }
    g.fillStyle = '#c62828'; g.beginPath(); g.ellipse(250, y0 - 3, 9, 4, 0, 0, TAU); g.fill(); g.fillStyle = this.cat.eat > 0 || this.cat.toBowl ? '#8d6e63' : '#7a1f1f'; g.beginPath(); g.ellipse(250, y0 - 4.5, 6, 2, 0, 0, TAU); g.fill();
    // Wohnzimmer
    g.fillStyle = '#222'; roundRect(g, 372, y0 - 78, 46, 28, 2); g.fill(); g.fillStyle = this.act?.id === 'sofa' || this.him.doing?.id === 'sofa' ? `hsl(${(t * 80) % 360},70%,60%)` : '#3a4a5a'; g.fillRect(374, y0 - 76, 42, 24);
    g.fillStyle = '#5d3f2a'; g.fillRect(398, y0 - 38, 26, 38); g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(411, y0 - 26, 6 + (this.party > 0 ? Math.sin(t * 20) * 1.2 : 0), 0, TAU); g.arc(411, y0 - 10, 4, 0, TAU); g.fill();
    if (this.party > 0 || this.act?.id === 'stereo') { g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; g.globalAlpha = 1 - u; g.fillText(i % 2 ? '♪' : '♫', 411 + Math.sin(u * 6 + i) * 10, y0 - 44 - u * 30); } g.globalAlpha = 1; }
    g.fillStyle = '#c96b4a'; g.beginPath(); g.ellipse(330, y0 - 1, 54, 4, 0, 0, TAU); g.fill(); // Teppich
    // Flur: Sauger-Station, Tür
    g.fillStyle = '#eceff1'; roundRect(g, 449, y0 - 12, 14, 12, 2); g.fill(); g.fillStyle = '#263238'; g.fillRect(455, y0 - 50, 2.4, 40); g.fillStyle = '#2bb3d9'; roundRect(g, 452, y0 - 34, 8, 16, 3); g.fill();
    g.fillStyle = '#7a4a2a'; g.fillRect(DOOR_X - 8, y0 - 62, 14, 62); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(DOOR_X - 4, y0 - 30, 1.6, 0, TAU); g.fill();
    // Treppe
    g.strokeStyle = '#8a6a44'; g.lineWidth = 3; g.beginPath(); g.moveTo(STAIR[0].x - 8, y0); g.lineTo(STAIR[1].x - 8, y1 + 6); g.stroke();
    for (let i = 0; i < 9; i++) { const u = i / 9; g.fillStyle = '#a07a50'; g.fillRect(lerp(STAIR[0].x, STAIR[1].x, u) - 9, lerp(y0, y1, u) - 4, 12, 4); }
    // --- oben: Schlafzimmer, Bad, Büro
    g.fillStyle = '#7a5234'; g.fillRect(146, y1 - 34, 6, 34); g.fillStyle = '#8a6240'; g.fillRect(150, y1 - 14, 84, 14); g.fillStyle = '#f4f1ea'; roundRect(g, 152, y1 - 22, 80, 10, 4); g.fill(); g.fillStyle = '#fff'; roundRect(g, 154, y1 - 28, 20, 9, 4); g.fill();
    g.fillStyle = '#e06a8a'; roundRect(g, 178, y1 - 24, 54, 12, 4); g.fill();
    g.fillStyle = '#9c7650'; g.fillRect(118, y1 - 60, 24, 60); g.fillStyle = '#7a5a3a'; g.fillRect(129.5, y1 - 58, 1.4, 56); // Schrank
    g.fillStyle = '#e8f1f5'; g.fillRect(285, y1 - 78, 40, 78); g.strokeStyle = '#9fb6c3'; g.lineWidth = 2; g.strokeRect(285, y1 - 78, 40, 78); g.fillStyle = '#90a4ae'; g.fillRect(303, y1 - 76, 4, 6);
    g.fillStyle = '#fff'; roundRect(g, 352, y1 - 26, 26, 10, 3); g.fill(); g.fillRect(362, y1 - 16, 6, 16); g.fillStyle = '#cfe6ee'; g.beginPath(); g.arc(365, y1 - 46, 9, 0, TAU); g.fill(); // Waschbecken + Spiegel
    g.fillStyle = '#fff'; roundRect(g, 392, y1 - 18, 16, 18, 4); g.fill(); roundRect(g, 390, y1 - 30, 8, 16, 2); g.fill(); // WC
    g.fillStyle = '#8a8378'; g.fillRect(444, y1 - 30, 56, 4); g.fillStyle = '#d6301f'; g.fillRect(446, y1 - 26, 2.5, 26); g.fillRect(495, y1 - 26, 2.5, 26); g.fillStyle = '#c9c4bc'; g.fillRect(462, y1 - 42, 20, 12); g.fillStyle = this.act?.id === 'desk' || this.him.doing?.id === 'desk' ? '#bfe6ff' : '#7f8a94'; g.fillRect(464, y1 - 40, 16, 9);
    g.fillStyle = '#b8bec4'; g.fillRect(508, y1 - 66, 3, 66); for (let r = 0; r < 3; r++) { g.fillRect(508, y1 - 60 + r * 20, 30, 2.5); for (let i = 0; i < 5; i++) { g.fillStyle = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'][(i + r) % 5]; g.fillRect(511 + i * 5, y1 - 72 + r * 20, 4, 12); } g.fillStyle = '#b8bec4'; }
  }

  // Möbelteile, die vor den Figuren liegen (Sofa-Front, Duschvorhang, Bettdecke)
  drawFront(g, t) {
    const y0 = FY[0], y1 = FY[1];
    g.fillStyle = '#c4501f'; roundRect(g, 292, y0 - 36, 72, 22, 8); g.fill();
    const onSofa = this.act?.id === 'sofa' || this.him.doing?.id === 'sofa';
    g.fillStyle = '#d9662b'; roundRect(g, 288, y0 - 20, 80, 18, 6); g.fill(); roundRect(g, 284, y0 - 30, 12, 28, 5); g.fill(); roundRect(g, 360, y0 - 30, 12, 28, 5); g.fill();
    void onSofa;
    if (this.act?.id === 'shower') { g.fillStyle = 'rgba(200,230,245,0.85)'; g.fillRect(286, y1 - 70, 38, 70); g.strokeStyle = 'rgba(120,190,255,0.9)'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { const yy = y1 - 70 + ((t * 90 + i * 13) % 68); g.beginPath(); g.moveTo(290 + i * 5, yy); g.lineTo(289 + i * 5, yy + 6); g.stroke(); } }
    if (this.act?.id === 'bed') { g.fillStyle = '#e06a8a'; roundRect(g, 170, y1 - 26, 62, 14, 4); g.fill(); g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; g.globalAlpha = 1 - u; g.fillText('z', 168 + u * 14 + i * 3, y1 - 34 - u * 24); } g.globalAlpha = 1; }
  }

  drawKim(g, t) {
    const k = this.kim, a = this.act, y = footY(k);
    if (a?.id === 'shower') return; // hinter dem Vorhang
    const N = this.needs, low = NEEDS.filter(([key]) => N[key] < 22);
    const mood = (N.hunger + N.energy + N.fun + N.hygiene + N.social) / 5;
    let pose = k.moving ? 'run' : 'idle', expr = mood < 30 ? 'sad' : mood > 65 ? 'happy' : 'normal', x = k.x, yy = y, rot = 0;
    if (a?.id === 'bed') { x = 172; yy = y - 14; rot = -1.35; pose = 'idle'; expr = 'normal'; }
    if (a?.id === 'sofa') { yy = y - 12; pose = 'idle'; expr = 'happy'; }
    if (a?.id === 'stereo' || this.party > 0 && !k.moving && !a) { pose = 'cheer'; yy = y - Math.abs(Math.sin(t * 8)) * 5; expr = 'party'; }
    if (a?.kind === 'him' || a?.kind === 'cat') expr = 'happy';
    g.save(); if (k.dir < 0 && !rot) { g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
    if (rot) { g.translate(x, yy); g.rotate(rot); g.translate(-x, -yy); }
    drawCharacter(g, x, yy, { pose, phase: pose === 'cheer' ? t * 6 : pose === 'idle' ? Math.sin(t * 2) * 0.5 : k.phase, outfit: this.outfit, expr, scale: SC, t });
    g.restore();
    // Sauger in der Hand beim Putzen
    if (a?.kind === 'dirt') { const sx = k.x + 14 + Math.sin(t * 10) * 4; g.fillStyle = '#263238'; g.save(); g.translate(sx, y - 2); g.rotate(-0.5); g.fillRect(-1.2, -34, 2.4, 34); g.fillStyle = '#2bb3d9'; roundRect(g, -4, -22, 8, 14, 3); g.fill(); g.restore(); g.fillStyle = '#eceff1'; roundRect(g, sx - 2, y - 5, 14, 5, 2); g.fill(); }
    if (a?.id === 'bar' || a?.id === 'fridge') drawWaffleCup(g, k.x + k.dir * 12, y - 44, 0.8);
    // Fortschrittsring
    if (a) { const u = clamp(a.t / a.dur, 0, 1); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 4; g.beginPath(); g.arc(k.x, y - 96, 8, 0, TAU); g.stroke(); g.strokeStyle = '#3ee6b4'; g.beginPath(); g.arc(k.x, y - 96, 8, -Math.PI / 2, -Math.PI / 2 + u * TAU); g.stroke(); }
    else { // Stimmungs-Kristall
      const hue = clamp(mood * 1.3, 0, 120), by = (a?.id === 'bed' ? y - 40 : yy - 92) + Math.sin(t * 3) * 2;
      g.fillStyle = `hsl(${hue},80%,50%)`; g.beginPath(); g.moveTo(k.x, by - 8); g.lineTo(k.x + 5, by); g.lineTo(k.x, by + 8); g.lineTo(k.x - 5, by); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(k.x, by - 8); g.lineTo(k.x + 5, by); g.lineTo(k.x, by); g.fill();
      if (low.length && Math.floor(t / 1.5) % 2 === 0) { g.fillStyle = '#fff'; g.beginPath(); g.arc(k.x + 18, by - 6, 9, 0, TAU); g.fill(); emoji(g, low[Math.floor(t / 3) % low.length][1], k.x + 18, by - 6, 11); }
    }
  }

  drawHim(g, t) {
    const h = this.him, y = footY(h), d = h.doing;
    const dance = this.party > 0 && !h.moving;
    let yy = y - (dance ? Math.abs(Math.sin(t * 8 + 1)) * 5 : 0);
    if (d?.id === 'sofa') yy = y - 10;
    g.save(); if (h.dir > 0) { g.translate(h.x, 0); g.scale(-1, 1); g.translate(-h.x, 0); }
    drawPerson(g, h.x, yy, { faceKey: 'him', t: h.moving ? h.phase / 14 * 1 + t : t, color: '#3a6ea8', scale: SC, run: h.moving, wave: dance || this.act?.kind === 'him', expr: 'happy' });
    g.restore();
    if (d && !h.moving) emoji(g, { fridge: '🧀', stove: '👨‍🍳', sofa: '📺', desk: '💻', bar: '🍺', stereo: '🎶' }[d.id] || '💭', h.x + 14, yy - 78, 12);
  }

  drawCatSprite(g, t) {
    const c = this.cat;
    drawCat(g, c.x, footY(c) + 2, { phase: c.phase * 1.3, scale: 0.62, t, flip: c.dir < 0, pose: c.sit ? 'sit' : 'run' });
    if (c.eat > 0) emoji(g, '😋', c.x + 10, footY(c) - 26, 10);
  }

  drawVisitor(g, v, t) {
    const y = footY(v), party = this.party > 0 && v.arrived && !v.leaving;
    const yy = y - (party ? Math.abs(Math.sin(t * 8 + v.slot)) * 6 : 0);
    if (v.pet) { drawPerson(g, v.x, yy, { faceKey: v.face, t, pet: true, scale: SC * 1.1 }); return; }
    g.save(); if (v.dir > 0) { g.translate(v.x, 0); g.scale(-1, 1); g.translate(-v.x, 0); }
    drawPerson(g, v.x, yy, { faceKey: v.face, t: t + v.slot, color: v.col, scale: SC * (v.small ? 0.9 : 1), run: v.moving, wave: !v.moving, oma: v.oma, suit: v.suit, expr: v.fleeing ? 'shock' : 'happy', emojiHead: v.emoji });
    g.restore();
    if (v.prop && !v.moving) { if (v.prop === 'waffle') drawWaffleCup(g, v.x - 12, yy - 40, 0.8); else emoji(g, v.prop, v.x - 14, yy - 40, 12); }
  }

  drawHud(g, t) {
    // linke Leiste: Bedürfnisse
    g.fillStyle = 'rgba(27,16,53,0.82)'; roundRect(g, 4, 4, 98, VH - 8, 10); g.fill();
    g.fillStyle = '#ffd23f'; g.font = '900 12px ui-rounded, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(this.cfg.title || '🏠 Daheim', 12, 22);
    NEEDS.forEach(([key, ic], i) => {
      const y = 38 + i * 26, v = this.needs[key];
      emoji(g, ic, 18, y + 5, 13);
      g.fillStyle = 'rgba(255,255,255,0.15)'; roundRect(g, 30, y, 64, 9, 4); g.fill();
      g.fillStyle = `hsl(${clamp(v * 1.2, 0, 120)},75%,${v < 22 && Math.floor(t * 4) % 2 ? 70 : 50}%)`; roundRect(g, 30, y, Math.max(3, 64 * v / 100), 9, 4); g.fill();
    });
    // Aufgabe
    const ep = this.ep;
    g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, 9, 170, 88, 104, 8); g.fill();
    g.fillStyle = '#fff'; g.font = '800 9px ui-rounded, system-ui, sans-serif'; g.textAlign = 'left';
    if (ep && (this.epState === 'active' || this.epState === 'arrive')) {
      g.fillStyle = '#ffd23f'; g.fillText('🎯 Aufgabe', 14, 184);
      g.fillStyle = '#fff'; wrapText(g, ep.goal || '', 14, 198, 78, 11);
      const n = ep.steps.length; if (n > 1) { g.fillStyle = '#3ee6b4'; g.fillText(`${ep.i}/${n}`, 14, 266); }
      const sp = ep.speaker; if (sp && sp !== this.cat && sp.face) drawFaceOn(g, sp.face, 'normal', 80, 268, 9); else if (sp === this.him) drawFaceOn(g, 'him', 'normal', 80, 268, 9);
    } else if (this.epState === 'done') { g.fillStyle = '#3ee6b4'; g.fillText('✅ Geschafft!', 14, 184); }
    else { g.fillStyle = 'rgba(255,255,255,0.7)'; wrapText(g, this.storyDone ? (this.cfg.freeHint || 'Freies Spiel – tippe Möbel, die Katze oder deinen Schatz an.') : 'Gleich klingelt es…', 14, 186, 78, 11); }
    if (!this.storyDone) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = '700 8px ui-rounded, system-ui, sans-serif'; g.fillText(`Kapitel ${Math.min(this.epIdx + 1, this.eps.length)}/${this.eps.length}`, 14, 162); }
    // Zurück
    g.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(g, 9, VH - 34, 88, 24, 8); g.fill(); g.fillStyle = '#fff'; g.font = '900 11px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('← Menü', 53, VH - 18);
    if (this.titleT > 0 && this.epIdx === 0 && !this.storyDone) { g.globalAlpha = clamp(this.titleT, 0, 1); g.fillStyle = 'rgba(27,16,53,0.8)'; roundRect(g, 190, 120, 330, 54, 12); g.fill(); g.fillStyle = '#ffd23f'; g.font = '900 16px ui-rounded, system-ui, sans-serif'; g.fillText(this.cfg.intro || 'Wieder zuhause!', 355, 143, 310); g.fillStyle = '#fff'; g.font = '700 10px ui-rounded, system-ui, sans-serif'; g.fillText(this.cfg.introHint || 'Tippe Möbel an und lauf hin. Besuch bringt Aufgaben.', 355, 162, 310); g.globalAlpha = 1; }
  }
}

function wrapText(g, text, x, y, maxW, lh) {
  const words = String(text).split(' '); let line = '';
  for (const w of words) { const tl = line ? `${line} ${w}` : w; if (g.measureText(tl).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tl; }
  if (line) g.fillText(line, x, y);
}
function speech(g, x, y, text, color = '#222') {
  g.font = '800 10px ui-rounded, system-ui, sans-serif';
  const maxW = 150, words = String(text).split(' '), lines = []; let line = '';
  for (const w of words) { const tl = line ? `${line} ${w}` : w; if (g.measureText(tl).width > maxW && line) { lines.push(line); line = w; } else line = tl; }
  if (line) lines.push(line);
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 14, h = lines.length * 12 + 8;
  const bx = clamp(x - w / 2, HX + 2, VW - w - 2), by = Math.max(4, y - h);
  g.fillStyle = '#fff'; roundRect(g, bx, by, w, h, 8); g.fill();
  g.beginPath(); g.moveTo(clamp(x - 4, bx + 6, bx + w - 14), by + h - 1); g.lineTo(clamp(x, bx + 8, bx + w - 8), by + h + 6); g.lineTo(clamp(x + 6, bx + 14, bx + w - 6), by + h - 1); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, bx + w / 2, by + 14 + i * 12));
}

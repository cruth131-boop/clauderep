// „Daheim“ – kleines Lebens-Sim für das Handy (eigenes Spiel im Genre, kein Nachbau eines bestimmten Titels):
// ein Haus im Querschnitt, zwei steuerbare Bewohner mit Bedürfnissen und freiem Willen, Uhr & Tage,
// Aktionsmenüs mit Warteschlange, Fähigkeiten, Job, Beziehungen, Handy (einladen, bestellen), Einrichten
// und Besuch mit Aufgaben. Namen, Gesichter und Texte der Geschichte kommen aus der privaten Config (sims.*).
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
const SC = 0.56;
const MIN_PER_SEC = 4;                    // Spielminuten pro Sekunde bei Tempo 1
const SPEEDS = [0, 1, 3, 8];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Bedürfnisse: [id, Symbol, Verfall pro Spielstunde]
const NEEDS = [['hunger', '🍕', 5.5], ['energy', '😴', 5], ['fun', '🎉', 4.5], ['hygiene', '🚿', 3.5], ['bladder', '🚽', 8], ['social', '💬', 4]];
const SKILLS = { cook: ['🍳', 'Kochen'], fit: ['💪', 'Fitness'], art: ['🎨', 'Kreativität'], cha: ['🗣️', 'Charisma'] };
const xpFor = (l) => 30 + l * 18;
const ROOMS = ['Schlafzimmer', 'Bad', 'Büro', 'Küche', 'Wohnzimmer', 'Flur'];
const WALLS = [['#f6e3c0', '#f3c9d4', '#cfe0f2', '#d9ecd0', '#efe0f5', '#fff3c4'], ['#cfe6ee', '#f6e3c0', '#d9ecd0', '#f3c9d4', '#e6dcf2', '#fdf6e3'], ['#e6dcf2', '#cfe6ee', '#fff3c4', '#f6e3c0', '#d9ecd0', '#f3c9d4'],
  ['#ffe9b8', '#d9ecd0', '#cfe6ee', '#f6d8c8', '#efe0f5', '#fdf6e3'], ['#f3d9c4', '#cfe0f2', '#fff3c4', '#d9ecd0', '#f3c9d4', '#e9e4da'], ['#e9e4da', '#f6e3c0', '#cfe6ee', '#efe0f5', '#d9ecd0', '#ffe9b8']];

// Möbel: Position, Etage (0 unten / 1 oben), Tippfläche, Aktionen. item = muss erst gekauft werden.
const OBJ = {
  fridge: { x: 128, f: 0, w: 32, h: 64, label: 'Kühlschrank', opts: ['snack'] },
  stove: { x: 170, f: 0, w: 40, h: 40, label: 'Herd', opts: ['pasta', 'waffles', 'gulasch'] },
  bar: { x: 209, f: 0, w: 28, h: 60, label: 'Bar', opts: ['wine', 'eggnog'] },
  coffee: { x: 246, f: 0, w: 26, h: 26, y: 40, item: 'coffee', label: 'Kaffeemaschine', opts: ['coffee'] },
  bowl: { x: 250, f: 0, w: 26, h: 16, label: 'Napf', opts: ['feed'] },
  sofa: { x: 328, f: 0, w: 80, h: 36, label: 'Sofa', opts: ['tv', 'nap'], cap: 2 },
  stereo: { x: 411, f: 0, w: 28, h: 40, label: 'Musikanlage', opts: ['dance'], cap: 3 },
  yoga: { x: 474, f: 0, w: 34, h: 12, item: 'yoga', label: 'Yogamatte', opts: ['yoga'] },
  bed: { x: 190, f: 1, w: 88, h: 32, label: 'Bett', opts: ['sleep', 'powernap'], cap: 2 },
  easel: { x: 254, f: 1, w: 24, h: 46, item: 'easel', label: 'Staffelei', opts: ['paint'] },
  shower: { x: 305, f: 1, w: 42, h: 78, label: 'Dusche', opts: ['shower'] },
  sink: { x: 365, f: 1, w: 26, h: 56, label: 'Waschbecken', opts: ['teeth'] },
  toilet: { x: 400, f: 1, w: 22, h: 34, label: 'WC', opts: ['pee'] },
  desk: { x: 472, f: 1, w: 58, h: 44, label: 'Schreibtisch', opts: ['work', 'sketch'] },
  shelf: { x: 523, f: 1, w: 30, h: 68, label: 'Bücherregal', opts: ['read', 'cookbook'] },
};
// Aktionen: Dauer in Spielminuten, gain = Änderung der Bedürfnisse über die ganze Dauer
const OPT = {
  snack: { label: 'Snack essen', icon: '🧀', dur: 15, gain: { hunger: 32 }, say: 'Mmmh!' },
  pasta: { label: 'Nudeln kochen', icon: '🍝', dur: 40, gain: { hunger: 62, fun: 4 }, xp: ['cook', 12], share: 28, say: 'Selbst gekocht!' },
  waffles: { label: 'Waffeln backen', icon: '🧇', dur: 35, gain: { hunger: 42, fun: 16 }, xp: ['cook', 12], req: ['cook', 1], share: 20, say: 'Waffeln!' },
  gulasch: { label: 'Gulasch kochen', icon: '🍲', dur: 70, gain: { hunger: 96, fun: 10 }, xp: ['cook', 20], req: ['cook', 2], share: 60, say: 'Das beste Gulasch!' },
  coffee: { label: 'Kaffee trinken', icon: '☕', dur: 8, gain: { energy: 22, bladder: -14 }, say: 'Wach!' },
  wine: { label: 'Glas Wein', icon: '🍷', dur: 18, gain: { fun: 24, bladder: -10, social: 4 }, say: 'Prost!' },
  eggnog: { label: 'Eierlikör', icon: '🥚', dur: 12, gain: { fun: 18, bladder: -6 }, say: 'Einer geht noch!' },
  feed: { label: 'Napf füllen', icon: '🐟', dur: 4, gain: {}, say: 'Napf ist voll!' },
  tv: { label: 'Fernsehen', icon: '📺', dur: 50, gain: { fun: 42, energy: 4 }, pose: 'sit' },
  nap: { label: 'Nickerchen', icon: '💤', dur: 40, gain: { energy: 26 }, pose: 'sit' },
  dance: { label: 'Musik an & tanzen', icon: '💃', dur: 25, gain: { fun: 34, energy: -8, hygiene: -6 }, xp: ['fit', 6], pose: 'dance' },
  yoga: { label: 'Yoga', icon: '🧘', dur: 35, gain: { fun: 10, energy: -10, hygiene: -10 }, xp: ['fit', 15], pose: 'dance' },
  sleep: { label: 'Schlafen', icon: '😴', until: 'energy', rate: 13, pose: 'sleep', say: 'Ausgeschlafen!' },
  powernap: { label: 'Powernap', icon: '⏰', dur: 30, gain: { energy: 17 }, pose: 'sleep' },
  paint: { label: 'Bild malen', icon: '🎨', dur: 60, gain: { fun: 22 }, xp: ['art', 16], sell: [12, 12] },
  shower: { label: 'Duschen', icon: '🚿', dur: 18, gain: { hygiene: 92 }, pose: 'hidden', say: 'Frisch!' },
  teeth: { label: 'Zähne putzen', icon: '🪥', dur: 6, gain: { hygiene: 22 } },
  pee: { label: 'Aufs Klo', icon: '🚽', dur: 7, gain: { bladder: 100, hygiene: -4 }, pose: 'mosaic' },
  work: { label: 'Arbeiten', icon: '💻', dur: 120, gain: { fun: -22, energy: -12, social: -6 }, job: true },
  sketch: { label: 'Skizzen zeichnen', icon: '✏️', dur: 45, gain: { fun: 10 }, xp: ['art', 12] },
  read: { label: 'Roman lesen', icon: '📖', dur: 40, gain: { fun: 30 } },
  cookbook: { label: 'Kochbuch lesen', icon: '📚', dur: 40, gain: { fun: 6 }, xp: ['cook', 14] },
};
// Miteinander: rel = Beziehungspunkte, chance = Erfolgswahrscheinlichkeit (steigt mit Charisma)
const SOC = {
  chat: { label: 'Plaudern', icon: '💬', dur: 15, rel: 6, gain: { social: 30, fun: 6 }, xp: 4 },
  joke: { label: 'Witz erzählen', icon: '😂', dur: 10, rel: 11, fail: -4, chance: 0.55, gain: { social: 22, fun: 16 }, xp: 6 },
  toast: { label: 'Anstoßen', icon: '🥂', dur: 12, rel: 7, gain: { social: 22, fun: 12, bladder: -6 }, xp: 3 },
  hug: { label: 'Umarmen', icon: '🤗', dur: 8, rel: 9, gain: { social: 26 }, minRel: 30, xp: 3 },
  gossip: { label: 'Lästern', icon: '🤭', dur: 15, rel: 6, gain: { social: 24, fun: 14 }, minRel: 50, xp: 4 },
  kiss: { label: 'Küssen', icon: '😘', dur: 6, rel: 8, gain: { social: 34, fun: 12 }, partner: true },
  cuddle: { label: 'Kuscheln', icon: '🥰', dur: 25, rel: 10, gain: { social: 44, fun: 18, energy: 4 }, partner: true },
  pet: { label: 'Streicheln', icon: '🐾', dur: 8, rel: 6, gain: { fun: 14, social: 12 }, animal: true },
  play: { label: 'Laserpointer spielen', icon: '🔴', dur: 18, rel: 9, gain: { fun: 26, social: 8 }, cat: true },
};
// Einrichten: [id, Symbol, Name, Preis, Beschreibung]
const ITEMS = [
  ['coffee', '☕', 'Kaffeemaschine', 60, 'Kaffee macht schnell wach'], ['yoga', '🧘', 'Yogamatte', 80, 'Trainiert Fitness'],
  ['easel', '🎨', 'Staffelei', 120, 'Malen – fertige Bilder bringen Geld'], ['scratch', '🐱', 'Kratzbaum', 70, 'Die Katze liebt ihn'],
  ['bigtv', '📺', 'Großer Fernseher', 150, 'Fernsehen macht mehr Spaß'], ['boxbed', '🛏️', 'Boxspringbett', 200, 'Schneller ausgeschlafen'],
  ['rain', '🚿', 'Regendusche', 110, 'Duschen macht auch Spaß'],
  ['plants', '🪴', 'Pflanzen', 40, 'Macht es gemütlicher'], ['pictures', '🖼️', 'Bilder an der Wand', 45, 'Macht es gemütlicher'], ['lights', '✨', 'Lichterkette', 35, 'Macht es gemütlicher'], ['rug', '🧶', 'Teppich', 50, 'Macht es gemütlicher'],
];
const DECO = ['plants', 'pictures', 'lights', 'rug'];
const DEFAULT_JOB = ['Praktikum', 'Festanstellung', 'Teamleitung', 'Chefetage'];
const PAY = [40, 60, 90, 130], JOB_XP = [3, 7, 12];

const DEFAULT_EPISODES = [
  { who: ['him'], line: 'Endlich wieder daheim! Ab aufs Sofa. 🛋️', goal: 'Entspann dich auf dem Sofa', steps: ['sofa'], done: 'So lässt es sich leben!', reward: 10 },
  { who: ['fips'], line: 'Miau!! (Der Napf ist leer)', goal: 'Fülle den Napf', steps: ['bowl'], done: 'Schnurr… 🐾', reward: 10 },
  { who: ['cameo1'], line: 'Hier wurde ja ewig nicht gesaugt!', goal: 'Sauge 3 Flecken weg', steps: ['dirt', 'dirt', 'dirt'], dirt: 3, done: 'Blitzblank! ✨', reward: 20 },
  { who: ['cameo1', 'cameo2'], line: 'Hausparty?!', goal: 'Mach Musik an', steps: ['stereo'], done: 'PARTY! 🎉', reward: 30, party: true },
];
// Wünsche im freien Spiel: [Text, Ereignis, Belohnung, benötigter Gegenstand]
const WISHES = [['Koch etwas am Herd', 'obj:stove', 25], ['Tanz zur Musik', 'opt:dance', 20], ['Lade jemanden ein', 'invite', 30], ['Spiel mit der Katze', 'soc:play', 20], ['Erzähl einen Witz', 'soc:joke', 20],
  ['Mach eine Runde Yoga', 'opt:yoga', 25, 'yoga'], ['Mal ein Bild', 'opt:paint', 30, 'easel'], ['Arbeite eine Schicht', 'opt:work', 25], ['Lies ein Buch', 'obj:shelf', 20], ['Kauf etwas Neues fürs Haus', 'buy', 35], ['Gib deinem Schatz einen Kuss', 'soc:kiss', 20]];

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
    m.climb.k += dt / 0.9; m.moving = true; m.phase = (m.phase || 0) + dt * 11;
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
const faceSrc = (f) => { const k = f === 'kim' ? 'her' : f; const nm = assets.config.faceMap?.[k]?.normal || k; return (assets.images[nm] || assets.images[k])?.src || ''; };
const poseOf = (s) => (s.act?.kind === 'obj' ? OPT[s.act.opt].pose : null);

// ---------------------------------------------------------------------------
export class SimsScene {
  constructor({ state, outfit, onExit, onSave, onTaler, toast } = {}) {
    this.o = { onExit, onSave, onTaler, toast };
    this.outfit = outfit;
    this.cfg = assets.config.sims || {};
    this.eps = this.cfg.episodes?.length ? this.cfg.episodes : DEFAULT_EPISODES;
    const st = state || {};
    const mk = (id, x, f, saved = {}) => ({ id, face: id === 'kim' ? 'her' : 'him', ...mover(x, f), needs: { hunger: 70, energy: 80, fun: 55, hygiene: 72, bladder: 75, social: 55, ...(saved.needs || {}) },
      skills: { cook: [0, 0], fit: [0, 0], art: [0, 0], cha: [0, 0], ...(saved.skills || {}) }, job: saved.job || [0, 0], queue: [], act: null, idle: 0 });
    this.sims = { kim: mk('kim', 440, 0, st.sims?.kim || { needs: st.needs }), him: mk('him', 180, 0, st.sims?.him) };
    this.activeId = 'kim';
    this.epIdx = st.ep || 0; this.storyDone = !!st.done;
    this.day = st.day || 1; this.min = st.min ?? 8 * 60; this.money = st.money ?? 150;
    this.items = new Set(st.items || []); this.walls = st.walls || [0, 0, 0, 0, 0, 0];
    this.rel = { partner: 70, fips: 60, ...(st.rel || {}) }; this.known = new Set(st.known || []);
    this.catFood = st.catFood ?? 60; this.freeWill = st.freeWill ?? true;
    this.speed = 1; this.autoFast = false;
    this.t = 0; this.pops = []; this.parts = []; this.dirt = [];
    this.cat = { ...mover(380, 0), wait: 1, sit: true };
    this.visitors = []; this.ep = null; this.epState = 'gap'; this.epT = 0;
    this.epWait = this.epIdx === 0 && !this.storyDone ? 12 : 30; // Spielminuten bis zum nächsten Besuch
    this.party = 0; this.bubble = null; this.titleT = 4; this.wish = null; this.wishWait = 60;
    this.music = false; this.orders = [];
    this.buildUi();
    playMusic('minuet');
  }
  get A() { return this.sims[this.activeId]; }
  other(s) { return s.id === 'kim' ? this.sims.him : this.sims.kim; }
  has(id) { return this.items.has(id); }
  name(s) { return s.id === 'kim' ? (this.cfg.names?.kim || 'Sie') : (this.cfg.names?.him || 'Er'); }
  guestName(f) { return assets.config.guestNames?.[f] || f; }
  relKey(b) { return b === this.cat ? 'fips' : b.id ? 'partner' : b.face; }
  hourStr() { const h = Math.floor(this.min / 60), m = Math.floor(this.min % 60); return `${String(h).padStart(2, '0')}:${String(m - (m % 5)).padStart(2, '0')}`; }
  night() { return this.min >= 22.5 * 60 || this.min < 6.5 * 60; }
  comfort() { return DECO.filter((i) => this.has(i)).length; }
  mood(s) { const n = s.needs; return clamp((n.hunger + n.energy + n.fun + n.hygiene + n.bladder + n.social) / 6 + this.comfort() * 2, 0, 100); }

  layout(V) {
    const bar = 46 / V.scale, s = Math.min(V.w / VW, (V.h - bar) / 296); // unten bleibt Platz für die Leiste
    this.s = s; this.ox = (V.w - VW * s) / 2; this.oy = Math.max(0, (V.h - bar - 296 * s) / 2); this.vs = V.scale;
    const left = Math.round((this.ox + 108 * s) * V.scale), right = Math.round(Math.max(6, this.ox * V.scale));
    if (this.ui && left !== this.uiLeft) { this.uiLeft = left; for (const c of ['.sims-bottom', '.sims-top']) { const e = this.ui.querySelector(c); e.style.left = `${left}px`; e.style.right = `${right}px`; } }
  }
  persist() {
    const simSt = (s) => ({ needs: Object.fromEntries(Object.entries(s.needs).map(([k, v]) => [k, Math.round(v)])), skills: s.skills, job: s.job });
    this.o.onSave?.({ v: 2, ep: this.epIdx, done: this.storyDone, day: this.day, min: Math.round(this.min), money: Math.round(this.money), sims: { kim: simSt(this.sims.kim), him: simSt(this.sims.him) },
      items: [...this.items], walls: this.walls, rel: this.rel, known: [...this.known], catFood: Math.round(this.catFood), freeWill: this.freeWill });
  }
  destroy() { this.ui?.remove(); this.ui = null; }
  pop(x, y, text, color = '#fff', size = 12) { this.pops.push({ x, y, text, color, size, t: 0 }); }
  hearts(x, y, n = 6, e = '❤️') { for (let i = 0; i < n; i++) this.parts.push({ e, x: x + rand(-14, 14), y: y - rand(0, 20), vx: rand(-14, 14), vy: -rand(26, 60), t: 0, life: rand(1, 1.8), s: rand(9, 14) }); }
  emit(ev) {
    const w = this.wish; if (!w || !(w.ev === ev || (w.ev === 'buy' && ev.startsWith('buy:')))) return;
    this.addMoney(w.reward, this.A); this.o.toast?.(`⭐ Wunsch erfüllt: ${w.text} (+${w.reward} €)`); sfx('fanfare'); this.wish = null; this.wishWait = 90;
  }
  addMoney(n, s) { this.money += n; if (s) this.pop(s.x, footY(s) - 104, `${n > 0 ? '+' : ''}${Math.round(n)} €`, n > 0 ? '#9cff9c' : '#ff9c9c', 12); }

  // ------------------------------------------------------------------ Oberfläche (HTML über dem Spielfeld)
  buildUi() {
    const el = this.ui = document.createElement('div'); el.id = 'sims-ui';
    el.innerHTML = `<div class="sims-top"><span id="sm-clock"></span><span id="sm-money"></span><span class="sm-speed">${['⏸', '▶', '⏩', '⏭'].map((c, i) => `<button data-sp="${i}">${c}</button>`).join('')}</span><button id="sm-exit">✕</button></div>
      <div class="sims-bottom"><button class="sm-face" data-sim="kim"><img alt=""></button><button class="sm-face" data-sim="him"><img alt=""></button><div id="sm-queue"></div><span class="sm-gap"></span>
      <button data-panel="shop">🛒</button><button data-panel="phone">📱</button><button data-panel="rel">👥</button><button data-panel="skills">⭐</button></div>
      <div id="sm-pop" class="hidden"></div>
      <div id="sm-modal" class="hidden"><div class="panel sm-panel"><div class="sm-head"><h2 id="sm-title"></h2><button class="btn" data-close="1">✕</button></div><div id="sm-body"></div></div></div>`;
    document.body.appendChild(el);
    el.querySelector('[data-sim="kim"] img').src = faceSrc('kim'); el.querySelector('[data-sim="him"] img').src = faceSrc('him');
    el.addEventListener('click', (e) => this.uiClick(e));
    this.refreshUi(true);
  }
  $(sel) { return this.ui.querySelector(sel); }
  uiClick(e) {
    const b = e.target.closest('button, #sm-modal'); if (!b) return;
    if (b.id === 'sm-modal') { if (e.target === b) this.closeModal(); return; }
    sfx('tap', 3);
    const d = b.dataset;
    if (d.close) this.closeModal();
    else if (b.id === 'sm-exit') { this.persist(); this.destroy(); this.o.onExit?.(); return; }
    else if (d.sp != null) { this.speed = +d.sp; }
    else if (d.sim) { this.activeId = d.sim; this.closePop(); }
    else if (d.panel) this.openPanel(d.panel);
    else if (d.who != null) { const tg = this.popAlts?.[+d.who]; if (tg) this.socialMenu(...this.popAt, tg); }
    else if (d.opt) { this.closePop(); this.enqueue(this.A, { kind: 'obj', obj: d.obj, opt: d.opt, player: true }); }
    else if (d.soc) { const tg = this.popTarget; this.closePop(); if (tg) this.enqueue(this.A, { kind: 'soc', who: tg, opt: d.soc, player: true }); }
    else if (d.cancel != null) this.cancel(this.A, +d.cancel);
    else if (d.buy) this.buy(d.buy);
    else if (d.paint != null) this.paintWall(+d.paint);
    else if (d.invite) { this.invite(d.invite); this.closeModal(); }
    else if (d.phone) this.phone(d.phone);
    else if (d.will) { this.freeWill = !this.freeWill; this.openPanel('skills'); }
    this.refreshUi(true);
  }
  refreshUi(force) {
    if (!this.ui) return;
    const clock = `Tag ${this.day} · ${this.hourStr()} ${this.night() ? '🌙' : '☀️'}`, money = `💶 ${Math.round(this.money)}`;
    if (clock !== this._clock) { this._clock = clock; this.$('#sm-clock').textContent = clock; }
    if (money !== this._money) { this._money = money; this.$('#sm-money').textContent = money; }
    const A = this.A, sig = `${this.activeId}|${A.act ? `${A.act.opt || A.act.kind}${Math.floor(10 * this.actFrac(A))}` : ''}|${A.queue.map((q) => q.opt || q.kind).join(',')}|${this.speed}|${this.autoFast}`;
    if (!force && sig === this._sig) return;
    this._sig = sig;
    this.ui.querySelectorAll('.sm-face').forEach((b) => b.classList.toggle('on', b.dataset.sim === this.activeId));
    this.ui.querySelectorAll('[data-sp]').forEach((b) => b.classList.toggle('on', +b.dataset.sp === (this.autoFast ? 3 : this.speed)));
    const icon = (q) => (q.kind === 'obj' ? OPT[q.opt].icon : q.kind === 'soc' ? SOC[q.opt].icon : q.kind === 'dirt' ? '🧹' : '👣');
    const items = [];
    if (A.act) items.push(`<button class="sm-q now" data-cancel="-1" style="--p:${Math.round(this.actFrac(A) * 100)}%">${icon(A.act)}</button>`);
    A.queue.forEach((q, i) => items.push(`<button class="sm-q" data-cancel="${i}">${icon(q)}</button>`));
    this.$('#sm-queue').innerHTML = items.join('') || '<span class="sm-hint">Tippe Möbel oder Leute an</span>';
  }
  actFrac(s) { const a = s.act; if (!a) return 0; return a.until ? clamp(s.needs[a.until] / 100, 0, 1) : clamp(a.t / a.dur, 0, 1); }
  closePop() { this.$('#sm-pop').classList.add('hidden'); this.popTarget = null; }
  closeModal() { this.$('#sm-modal').classList.add('hidden'); this.modal = null; }
  showPop(sx, sy, title, rows) {
    const p = this.$('#sm-pop');
    p.innerHTML = `<div class="sm-pop-title">${esc(title)}</div>${rows.join('')}`;
    p.classList.toggle('wide', rows.length > 4); p.classList.remove('hidden');
    const px = sx * this.vs, py = sy * this.vs, w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = `${clamp(px - w / 2, 6, innerWidth - w - 6)}px`; p.style.top = `${clamp(py - h - 10, 6, innerHeight - h - 6)}px`;
  }
  openPanel(kind) {
    this.modal = kind; this.closePop();
    const body = this.$('#sm-body'), title = this.$('#sm-title');
    const bar = (v, max = 100) => `<span class="sm-bar"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></span>`;
    if (kind === 'shop') {
      title.textContent = `🛒 Einrichten · 💶 ${Math.round(this.money)}`;
      body.innerHTML = ITEMS.map(([id, ic, nm, pr, ds]) => `<div class="sm-row"><span class="sm-ic">${ic}</span><span class="sm-tx"><b>${nm}</b><small>${ds}</small></span>${this.has(id) ? '<span class="sm-ok">✓ gekauft</span>' : `<button class="btn" data-buy="${id}" ${this.money < pr ? 'disabled' : ''}>${pr} €</button>`}</div>`).join('')
        + `<h3>🎨 Wände streichen (je 20 €)</h3><div class="sm-walls">${ROOMS.map((r, i) => `<button class="chip" data-paint="${i}" style="border-color:${WALLS[i][this.walls[i]]}">${r}</button>`).join('')}</div>`;
    } else if (kind === 'phone') {
      title.textContent = '📱 Handy';
      const ppl = [...this.known].filter((f) => !this.visitors.some((v) => v.face === f));
      body.innerHTML = `<div class="sm-row"><span class="sm-ic">🍕</span><span class="sm-tx"><b>Pizza bestellen</b><small>Kommt in einer halben Stunde, macht beide satt</small></span><button class="btn" data-phone="pizza" ${this.money < 20 ? 'disabled' : ''}>20 €</button></div>
        <div class="sm-row"><span class="sm-ic">🎉</span><span class="sm-tx"><b>Party schmeißen</b><small>${ppl.length >= 3 ? 'Bis zu sechs Leute kommen vorbei – mach Musik an!' : 'Dafür musst du erst mehr Leute kennen'}</small></span><button class="btn" data-phone="party" ${this.money < 80 || ppl.length < 3 ? 'disabled' : ''}>80 €</button></div>
        <h3>Jemanden einladen</h3>${ppl.length ? `<div class="sm-ppl">${ppl.map((f) => `<button class="sm-person" data-invite="${f}"><img src="${faceSrc(f)}" alt=""><span>${esc(this.guestName(f))}</span></button>`).join('')}</div>` : '<p class="hint">Du kennst noch niemanden – warte, bis Besuch klingelt.</p>'}`;
    } else if (kind === 'rel') {
      title.textContent = '👥 Beziehungen';
      const lvl = (v) => (v >= 85 ? 'Beste Freunde' : v >= 60 ? 'Gute Freunde' : v >= 35 ? 'Freunde' : 'Bekannte');
      const rows = [['him', this.rel.partner, (v) => (v >= 60 ? 'Verliebt ❤️' : 'Es kriselt…'), `${this.name(this.sims.kim)} & ${this.name(this.sims.him)}`], ['fips', this.rel.fips, lvl, this.whoName(this.cat)]];
      for (const f of this.known) rows.push([f, this.rel[f] || 0, lvl, this.guestName(f)]);
      body.innerHTML = rows.map(([f, v, fn, nm]) => `<div class="sm-row"><img class="sm-av" src="${faceSrc(f)}" alt=""><span class="sm-tx"><b>${esc(nm)}</b><small>${fn(v)}</small></span>${bar(v)}</div>`).join('');
    } else if (kind === 'skills') {
      title.textContent = '⭐ Fähigkeiten & Job';
      const jobs = (s) => this.cfg.jobs?.[s.id] || DEFAULT_JOB;
      body.innerHTML = Object.values(this.sims).map((s) => `<h3><img class="sm-av" src="${faceSrc(s.id)}" alt=""> ${esc(this.name(s))} · ${esc(jobs(s)[s.job[0]])} (${PAY[s.job[0]]} € pro Schicht)</h3>`
        + Object.entries(SKILLS).map(([k, [ic, nm]]) => `<div class="sm-row"><span class="sm-ic">${ic}</span><span class="sm-tx"><b>${nm}</b><small>Stufe ${s.skills[k][0]}${s.skills[k][0] >= 5 ? ' (max)' : ''}</small></span>${bar(s.skills[k][1], xpFor(s.skills[k][0]))}</div>`).join('')).join('')
        + `<div class="sm-row"><span class="sm-ic">🧠</span><span class="sm-tx"><b>Freier Wille</b><small>Kümmert sich selbst um dringende Bedürfnisse</small></span><button class="btn" data-will="1">${this.freeWill ? 'An' : 'Aus'}</button></div>`;
    }
    this.$('#sm-modal').classList.remove('hidden');
  }
  buy(id) {
    const it = ITEMS.find((i) => i[0] === id); if (!it || this.has(id) || this.money < it[3]) return;
    this.money -= it[3]; this.items.add(id); sfx('collect'); this.o.toast?.(`${it[1]} ${it[2]} gekauft!`); this.emit(`buy:${id}`); this.persist(); this.openPanel('shop');
  }
  paintWall(i) { if (this.money < 20) { sfx('bad'); return; } this.money -= 20; this.walls[i] = (this.walls[i] + 1) % WALLS[i].length; sfx('zip'); this.emit('buy:paint'); this.openPanel('shop'); }
  phone(what) {
    if (what === 'pizza' && this.money >= 20) { this.money -= 20; this.orders.push({ kind: 'pizza', at: 30 }); this.o.toast?.('🍕 Pizza ist unterwegs!'); this.closeModal(); }
    if (what === 'party' && this.money >= 80) {
      this.money -= 80; const ppl = [...this.known].filter((f) => !this.visitors.some((v) => v.face === f)).sort(() => Math.random() - 0.5).slice(0, 6);
      ppl.forEach((f, i) => this.addVisitor({ face: f }, i, { stay: 240, casual: true })); this.o.toast?.('🎉 Die Gäste sind unterwegs – mach Musik an!'); sfx('beep'); this.closeModal(); this.emit('invite');
    }
  }
  invite(f) { this.addVisitor({ face: f }, 0, { stay: 150, casual: true }); this.o.toast?.(`📱 ${this.guestName(f)} kommt vorbei!`); sfx('beep'); this.emit('invite'); }

  // ------------------------------------------------------------------ Eingabe auf dem Spielfeld
  tap(sx, sy, V) {
    this.layout(V);
    if (!this.ui) return;
    if (!this.$('#sm-pop').classList.contains('hidden')) { this.closePop(); return; }
    if (this.modal) return;
    const x = (sx - this.ox) / this.s, y = (sy - this.oy) / this.s;
    if (x < HX - 6 || y < 30 || y > FY[0] + 8) return;
    const A = this.A, f = y < FY[1] + 4 ? 1 : 0;
    const near = (px, py, r) => Math.hypot(x - px, y - py) < r;
    for (const d of this.dirt) if (near(d.x, FY[d.f] - 4, 18)) { this.enqueue(A, { kind: 'dirt', dirt: d, player: true }); return; }
    // Wer steht dort? Welches Möbel ist dort? Beides zusammen ergibt ein gemeinsames Menü.
    const ppl = [...this.visitors.filter((v) => !v.leaving && !v.fleeing), this.other(A)].filter((v) => poseOf(v) !== 'hidden' && Math.abs(x - v.x) < 15 && y > footY(v) - 70 && y < footY(v) + 4);
    if (near(this.cat.x, footY(this.cat) - 10, 18)) ppl.push(this.cat);
    let obj = null;
    for (const [id, ob] of Object.entries(OBJ)) {
      if (ob.item && !this.has(ob.item)) continue;
      const yb = FY[ob.f] - (ob.y || 0);
      if (ob.f === f && Math.abs(x - ob.x) < ob.w / 2 + 5 && y > yb - ob.h - 8 && y < yb + 6) { obj = id; break; }
    }
    if (obj) { this.objectMenu(sx, sy, obj, ppl); return; }
    if (ppl.length) { this.socialMenu(sx, sy, ppl[0]); return; }
    if (f === 0 && Math.abs(x - 442) < 12 && y > FY[0] - 60) { this.o.toast?.(this.cfg.vacHint || '🧹 Tippe auf einen Fleck, dann wird er weggesaugt!'); return; }
    this.enqueue(A, { kind: 'walk', x: clamp(x, HX + 12, DOOR_X - 12), f, player: true }, true);
  }
  whoName(tg) { return tg === this.cat ? (assets.config.catName || 'Katze') : tg.id ? this.name(tg) : this.guestName(tg.face); }
  objectMenu(sx, sy, id, ppl = []) {
    const ob = OBJ[id], A = this.A;
    const rows = ob.opts.map((k) => {
      const o = OPT[k], lock = o.req && A.skills[o.req[0]][0] < o.req[1];
      const info = lock ? `🔒 ${SKILLS[o.req[0]][1]} ${o.req[1]}` : o.until ? 'bis ausgeschlafen' : `${o.dur} Min.`;
      return `<button data-obj="${id}" data-opt="${k}" ${lock ? 'disabled' : ''}><span>${o.icon}</span><b>${o.label}</b><small>${info}</small></button>`;
    });
    this.popAlts = ppl; this.popAt = [sx, sy];
    ppl.forEach((v, i) => rows.push(`<button data-who="${i}"><span>${v === this.cat ? '🐱' : '💬'}</span><b>${esc(this.whoName(v))}</b><small>ansprechen …</small></button>`));
    this.showPop(sx, sy, ob.label, rows);
  }
  socialMenu(sx, sy, tg) {
    const isCat = tg === this.cat, partner = !!tg.id, rel = this.rel[this.relKey(tg)] || 0;
    const opts = Object.entries(SOC).filter(([, o]) => (isCat ? o.cat || o.animal : tg.pet ? o.animal : partner ? !o.cat && !o.animal : !o.partner && !o.cat && !o.animal));
    const rows = opts.map(([k, o]) => { const lock = o.minRel && rel < o.minRel; return `<button data-soc="${k}" ${lock ? 'disabled' : ''}><span>${o.icon}</span><b>${o.label}</b><small>${lock ? '🔒 erst besser kennenlernen' : `${o.dur} Min.`}</small></button>`; });
    this.popTarget = tg;
    this.showPop(sx, sy, `${this.whoName(tg)} · ❤️ ${Math.round(rel)}`, rows);
  }
  enqueue(s, q, replaceWalk) {
    if (replaceWalk) s.queue = s.queue.filter((x) => x.kind !== 'walk');
    if (s.queue.length >= 4) { this.o.toast?.('Die Warteschlange ist voll.'); return; }
    if (s.act?.until && q.player) this.endAct(s, true); // Schlafen wird durch neue Befehle beendet
    s.queue.push(q); s.idle = 0; sfx('tap', 4);
  }
  cancel(s, i) { if (i < 0) { if (s.act) this.endAct(s, true); } else s.queue.splice(i, 1); }

  // ------------------------------------------------------------------ Besuch & Geschichte
  addVisitor(w, i, extra = {}) {
    const slot = 468 - i * 25;
    const v = { ...mover(DOOR_X + 18 + i * 16, 0), ...w, slot, col: w.color || pick(['#5b7bd5', '#d55b8f', '#3ea37a', '#d58a3e', '#8e5aa8']), arrived: false, wait: rand(20, 60), ...extra };
    goTo(v, Math.max(HX + 150, slot), 0); this.visitors.push(v);
    if (!w.pet && w.face) this.known.add(w.face);
    return v;
  }
  stepDone(kind) {
    const ep = this.ep; if (!ep || this.epState !== 'active' || ep.steps[ep.i] !== kind) return;
    ep.i++; sfx('collect');
    if (ep.i >= ep.steps.length) this.finishEpisode();
  }
  startEpisode() {
    const src = this.storyDone ? pick(this.eps.filter((e) => !e.party)) : this.eps[this.epIdx];
    if (!src) { this.storyDone = true; this.epWait = 120; return; }
    const ep = this.ep = { ...src, i: 0, steps: src.steps || [] };
    this.epState = 'arrive'; this.epT = 0;
    const who = (ep.who || []).map((w) => (typeof w === 'string' ? { face: w } : w));
    const guests = who.filter((w) => w.face !== 'him' && w.face !== 'fips' && !this.visitors.some((v) => v.face === w.face));
    if (guests.length) { sfx('beep'); this.pop(DOOR_X - 10, FY[0] - 70, '🔔 Ding dong!', '#ffd23f', 12); }
    const vs = guests.map((w, i) => this.addVisitor(w, i, { story: true }));
    ep.speaker = who[0]?.face === 'him' ? this.sims.him : who[0]?.face === 'fips' ? this.cat : vs[0] || this.visitors.find((v) => v.face === who[0]?.face) || null;
    for (let i = 0; i < (ep.dirt || 0); i++) this.addDirt();
    if (ep.flee) { const fl = { ...mover(DOOR_X - 30, 0), face: ep.flee.face, col: '#1f7a3a', suit: 'track', fleeing: true, line: ep.flee.line, hide: ep.flee.hide }; goTo(fl, OBJ.shower.x, 1); this.visitors.push(fl); this.known.add(ep.flee.face); }
  }
  finishEpisode() {
    const ep = this.ep; this.epState = 'done'; this.epT = 0;
    sfx('fanfare');
    const sp = ep.speaker || this.A;
    this.bubble = { m: sp, text: ep.done || 'Danke! ❤️', t: 0, dur: 3.6 };
    if (ep.kimi) this.kimSay = { text: ep.kimi, t: 0 };
    this.hearts(sp.x, footY(sp) - 60, 8, ep.party ? '🎉' : '❤️');
    const n = this.o.onTaler?.(ep.reward || 10) ?? 0; if (n) this.pop(this.A.x, footY(this.A) - 118, `+${n} 🪙`, '#ffd23f', 13);
    this.addMoney((ep.reward || 10) * 2, this.A);
    for (const v of this.visitors) if (v.story && v.face && !v.pet) this.rel[v.face] = clamp((this.rel[v.face] || 0) + 14, 0, 100);
    if (ep.party) { this.party = 60; this.music = true; playMusic('bday30'); }
    if (!this.storyDone) { this.epIdx++; if (this.epIdx >= this.eps.length) { this.storyDone = true; this.o.toast?.(this.cfg.endToast || '🏠 Geschichte geschafft – ab jetzt freies Spiel!'); } }
    this.persist();
  }
  addDirt(e) { if (this.dirt.length >= 6) return; const f = Math.random() < 0.7 ? 0 : 1; this.dirt.push({ x: rand(HX + 30, f ? 520 : 430), f, e: e || pick(['💩', '🍂', '🧦', '🕸️', '🍕']) }); }

  // ------------------------------------------------------------------ Aktionen
  target(q) {
    if (q.kind === 'obj') { const ob = OBJ[q.obj], n = this.users(q.obj).length; return { x: ob.x + ({ bowl: -12, sofa: -14 + n * 28, stereo: -24 - n * 18, shelf: -16 }[q.obj] || 0), f: ob.f }; }
    if (q.kind === 'soc') return { x: q.who.x - 24, f: q.who.f };
    if (q.kind === 'dirt') return { x: q.dirt.x - 14, f: q.dirt.f };
    return { x: q.x, f: q.f };
  }
  users(obj) { return Object.values(this.sims).filter((s) => s.act?.obj === obj); }
  beginAct(s, q) {
    if (q.kind === 'walk') return;
    if (q.kind === 'obj') {
      const ob = OBJ[q.obj], o = OPT[q.opt];
      if (this.users(q.obj).length >= (ob.cap || 1)) { // besetzt: wer von allein dort ist, macht dem Befehl Platz
        const u = q.player && this.users(q.obj).find((x) => !x.act.player);
        if (u) { this.endAct(u, true); u.idle = 0; } else { if (q.player) this.pop(s.x, footY(s) - 90, 'Besetzt!', '#ff9c9c', 11); return; }
      }
      s.act = { ...q, t: 0, dur: o.dur, until: o.until, rate: q.opt === 'sleep' && this.has('boxbed') ? 18 : o.rate, slot: this.users(q.obj).length };
      if (q.obj === 'stereo') { if (!this.music) { this.music = true; sfx('power'); playMusic('bday30'); } if (this.visitors.some((v) => v.arrived && !v.leaving)) this.party = Math.max(this.party, 45); }
    } else if (q.kind === 'soc') {
      if (!q.who || q.who.gone || q.who.leaving) return;
      s.act = { ...q, t: 0, dur: SOC[q.opt].dur }; q.who.busy = 2;
    } else if (q.kind === 'dirt') { if (!this.dirt.includes(q.dirt)) return; s.act = { ...q, t: 0, dur: 6 }; }
  }
  tickAct(s, dm) {
    const a = s.act, N = s.needs;
    a.t += dm;
    if (a.kind === 'obj') {
      const o = OPT[a.opt];
      if (a.until) N[a.until] = clamp(N[a.until] + a.rate * dm / 60, 0, 100);
      else for (const [k, v] of Object.entries(o.gain || {})) N[k] = clamp(N[k] + v * dm / a.dur * (k === 'fun' && a.opt === 'tv' && this.has('bigtv') ? 1.4 : 1), 0, 100);
      if (a.opt === 'shower' && this.has('rain')) N.fun = clamp(N.fun + 14 * dm / a.dur, 0, 100);
    } else if (a.kind === 'soc') {
      const o = SOC[a.opt]; a.who.busy = 2; s.dir = a.who.x > s.x ? 1 : -1;
      for (const [k, v] of Object.entries(o.gain || {})) { N[k] = clamp(N[k] + v * dm / a.dur, 0, 100); if (a.who.needs) a.who.needs[k] = clamp(a.who.needs[k] + v * dm / a.dur, 0, 100); }
    }
    // Aufgabe der Geschichte zählt, sobald man eine Weile dabei ist
    if (a.player && !a.stepped && a.t >= Math.min(a.dur || 20, 20)) { a.stepped = true; this.stepDone(a.kind === 'obj' ? a.obj : a.kind === 'dirt' ? 'dirt' : a.who === this.cat ? 'cat' : a.who.id ? 'him' : 'talk'); }
    if (s.act === a && (a.until ? N[a.until] >= 100 : a.t >= a.dur)) this.endAct(s, false);
  }
  endAct(s, aborted) {
    const a = s.act; if (!a) return; s.act = null;
    const y = footY(s) - 84;
    if (aborted) return;
    if (a.kind === 'obj') {
      const o = OPT[a.opt];
      if (o.say) this.pop(s.x, y, o.say, '#fff', 11);
      if (o.xp) this.gainXp(s, o.xp[0], o.xp[1]);
      if (o.share) { const p = this.other(s); p.needs.hunger = clamp(p.needs.hunger + o.share, 0, 100); }
      if (o.sell) { this.addMoney(o.sell[0] + o.sell[1] * s.skills.art[0], s); this.pop(s.x, y - 4, 'Bild verkauft! 🖼️', '#fff', 10); }
      if (o.job) this.payday(s);
      if (a.opt === 'feed') { this.catFood = 100; this.cat.toBowl = true; this.cat.busy = 0; goTo(this.cat, OBJ.bowl.x + 10, 0); }
      sfx(a.obj === 'bar' ? 'wine' : 'collect');
      if (a.player) { this.emit(`opt:${a.opt}`); this.emit(`obj:${a.obj}`); }
    } else if (a.kind === 'dirt') { this.dirt = this.dirt.filter((d) => d !== a.dirt); this.pop(s.x + 14, y + 44, '✨', '#fff', 14); sfx('zip'); }
    else if (a.kind === 'soc') {
      const o = SOC[a.opt], key = this.relKey(a.who), ok = !o.chance || Math.random() < o.chance + s.skills.cha[0] * 0.08;
      this.rel[key] = clamp((this.rel[key] || 0) + (ok ? o.rel : o.fail), 0, 100);
      if (ok) { this.hearts((s.x + a.who.x) / 2, y + 20, o.partner ? 7 : 4, a.who === this.cat ? '🐾' : o.partner ? '❤️' : '💬'); sfx(a.who === this.cat ? 'meow' : 'heart'); }
      else { this.pop(a.who.x, footY(a.who) - 80, '… 😐', '#fff', 12); sfx('bad'); }
      if (o.xp) this.gainXp(s, 'cha', o.xp);
      if (a.player) this.emit(`soc:${a.opt}`);
    }
  }
  gainXp(s, k, n) {
    const sk = s.skills[k]; if (sk[0] >= 5) return;
    sk[1] += n * (0.7 + this.mood(s) / 160);
    if (sk[1] >= xpFor(sk[0])) { sk[1] -= xpFor(sk[0]); sk[0]++; sfx('fanfare'); this.o.toast?.(`⭐ ${this.name(s)}: ${SKILLS[k][1]} Stufe ${sk[0]}!`); this.hearts(s.x, footY(s) - 80, 6, '⭐'); }
  }
  payday(s) {
    this.addMoney(Math.round(PAY[s.job[0]] * (0.7 + this.mood(s) / 200) + s.skills.art[0] * 6), s); s.job[1]++;
    if (s.job[0] < 3 && s.job[1] >= JOB_XP[s.job[0]]) { s.job[0]++; sfx('fanfare'); this.o.toast?.(`🎉 Beförderung! ${this.name(s)}: ${(this.cfg.jobs?.[s.id] || DEFAULT_JOB)[s.job[0]]}`); }
  }
  // Freier Wille: kümmert sich um das dringendste Bedürfnis; der nicht gesteuerte Bewohner lebt selbstständig
  autonomy(s) {
    const N = s.needs, free = (o) => (!OBJ[o].item || this.has(OBJ[o].item)) && this.users(o).length < (OBJ[o].cap || 1);
    const q = (obj, opt) => { if (free(obj)) s.queue.push({ kind: 'obj', obj, opt }); };
    if (N.bladder < 30) return q('toilet', 'pee');
    if (N.energy < 22 || (this.night() && N.energy < 70)) return q('bed', 'sleep');
    if (N.hunger < 30) return s.skills.cook[0] >= 2 && N.hunger < 18 ? q('stove', 'gulasch') : Math.random() < 0.5 ? q('stove', 'pasta') : q('fridge', 'snack');
    if (N.hygiene < 28) return q('shower', 'shower');
    if (N.fun < 28) return Math.random() < 0.6 ? q('sofa', 'tv') : q('shelf', 'read');
    if (N.social < 25) { const o = this.other(s); if (!o.act?.until && !(o.collapsed > 0)) return s.queue.push({ kind: 'soc', who: o, opt: pick(['chat', 'kiss', 'cuddle']) }); }
    if (s === this.A) return null;
    if (this.catFood < 20) return q('bowl', 'feed');
    if (this.dirt.length > 2 && Math.random() < 0.5) return s.queue.push({ kind: 'dirt', dirt: this.dirt[0] });
    const opts = [['sofa', 'tv'], ['shelf', 'read'], ['bar', 'wine'], ['stereo', 'dance'], ['desk', 'sketch'], ['sink', 'teeth'], ['coffee', 'coffee'], ['yoga', 'yoga'], ['easel', 'paint']];
    if (this.min > 9 * 60 && this.min < 17 * 60) opts.push(['desk', 'work'], ['desk', 'work'], ['desk', 'work']);
    const [obj, opt] = pick(opts); return q(obj, opt);
  }

  // ------------------------------------------------------------------ Update
  update(dt) {
    this.t += dt; this.titleT -= dt;
    const sims = Object.values(this.sims);
    this.autoFast = sims.every((s) => s.act?.opt === 'sleep') && this.speed > 0 && !this.ep;
    const sp = this.modal ? 0 : this.autoFast ? 8 : SPEEDS[this.speed];
    const dm = dt * MIN_PER_SEC * sp, mdt = dt * Math.min(sp, 3); // dm = Spielminuten, mdt = Bewegungszeit
    this.min += dm;
    if (this.min >= 1440) { this.min -= 1440; this.day++; this.persist(); }
    for (const s of sims) {
      const N = s.needs, asleep = poseOf(s) === 'sleep' || s.collapsed > 0;
      for (const [k, , rate] of NEEDS) {
        if (s.act?.until === k) continue;
        const mul = asleep ? (k === 'fun' || k === 'social' || k === 'energy' ? 0 : 0.5) : k === 'fun' ? 1 - this.comfort() * 0.07 : 1;
        N[k] = clamp(N[k] - rate * mul * dm / 60, 0, 100);
      }
      if (s.collapsed > 0) { s.collapsed -= dm; N.energy = clamp(N.energy + 14 * dm / 60, 0, 100); continue; }
      // Notfälle
      if (N.bladder <= 0 && s.act?.opt !== 'pee') { N.bladder = 70; N.hygiene = clamp(N.hygiene - 45, 0, 100); N.fun = clamp(N.fun - 15, 0, 100); this.dirt.push({ x: s.x, f: s.f, e: '💦' }); this.pop(s.x, footY(s) - 90, 'Ups… 🙈', '#9fd3ff', 13); sfx('bad'); }
      if (N.energy <= 0 && !asleep) { s.act = null; s.queue = []; s.collapsed = 120; this.pop(s.x, footY(s) - 90, 'Zzz… umgekippt!', '#fff', 12); sfx('sad'); continue; }
      if (s.act) { this.tickAct(s, dm); continue; }
      if (s.busy > 0) { s.busy -= dt; s.moving = false; continue; } // jemand redet gerade mit mir
      const q0 = s.queue[0];
      if (q0) {
        if (!q0.going) { const tg = this.target(q0); goTo(s, tg.x, tg.f); q0.going = true; q0.tx = tg.x; q0.tf = tg.f; }
        if (q0.kind === 'soc' && q0.who) { // Ziel läuft herum: nachlaufen, in der Nähe anhalten lassen
          const tg = this.target(q0);
          if (Math.abs(tg.x - q0.tx) > 30 || tg.f !== q0.tf) { goTo(s, tg.x, tg.f); q0.tx = tg.x; q0.tf = tg.f; }
          if (q0.who.f === s.f && Math.abs(q0.who.x - s.x) < 90) q0.who.busy = 1;
        }
        if (stepMover(s, mdt, 118)) { s.queue.shift(); this.beginAct(s, q0); }
      } else {
        stepMover(s, mdt, 118); s.idle += dm;
        if (s === this.A ? (this.freeWill && s.idle > 25) : s.idle > (s.nextIdle ||= rand(8, 30))) { s.idle = 0; s.nextIdle = 0; this.autonomy(s); }
      }
    }
    if (this.kimSay && (this.kimSay.t += dt) > 3.2) this.kimSay = null;
    // Katze
    const c = this.cat; this.catFood = clamp(this.catFood - 9 * dm / 60, 0, 100);
    if (c.busy > 0) { c.busy -= dt; c.sit = true; c.moving = false; }
    else if (stepMover(c, mdt, c.toBowl ? 150 : 70)) {
      if (c.toBowl) { c.toBowl = false; c.eat = 3; this.hearts(c.x, FY[0] - 22, 4); sfx('meow'); }
      c.sit = true; if (c.eat > 0) c.eat -= dt;
      else if ((c.wait -= mdt) <= 0) { c.wait = rand(3, 8); c.sit = false; if (this.has('scratch') && Math.random() < 0.3) goTo(c, 566, 1); else goTo(c, rand(HX + 20, 440), Math.random() < 0.8 ? 0 : 1); }
    } else c.sit = false;
    if (this.catFood <= 0 && !this.ep && sp > 0 && Math.floor(this.t / 9) !== Math.floor((this.t - dt) / 9)) { this.bubble = { m: c, text: 'Miau!! 🥺 (Napf leer)', t: 0, dur: 2.5 }; sfx('meow'); }
    // Besuch
    for (const v of this.visitors) {
      if (v.busy > 0) { v.busy -= dt; v.moving = false; continue; }
      const arr = stepMover(v, mdt, v.fleeing ? 170 : 90);
      if (arr && !v.arrived) { v.arrived = true; if (v.fleeing) { v.gone = true; this.pop(OBJ.shower.x, FY[1] - 84, v.hide || '🙈 versteckt sich in der Dusche', '#fff', 10); sfx('zip'); } }
      if (arr && v.leaving) v.gone = true;
      if (v.casual && v.arrived && !v.leaving) {
        v.stay -= dm; if ((v.wait -= dm) <= 0) { v.wait = rand(25, 70); goTo(v, pick([300, 356, 392, 228, 455]) + rand(-8, 8), 0); }
        if (v.stay <= 0 || (this.party <= 0 && (this.night() || sims.every((x) => poseOf(x) === 'sleep')))) { v.leaving = true; goTo(v, DOOR_X + 40, 0); this.pop(v.x, footY(v) - 84, 'Tschüss! 👋', '#fff', 11); }
      }
    }
    this.visitors = this.visitors.filter((v) => !v.gone);
    // Bestellungen
    for (const o of this.orders) { o.at -= dm; if (o.at <= 0 && !o.done) { o.done = true; sfx('beep'); this.pop(DOOR_X - 10, FY[0] - 70, '🍕 Pizza ist da!', '#ffd23f', 12); for (const s of sims) s.needs.hunger = clamp(s.needs.hunger + 70, 0, 100); this.hearts(DOOR_X - 20, FY[0] - 30, 5, '🍕'); } }
    this.orders = this.orders.filter((o) => !o.done);
    // Geschichte
    this.epT += dt;
    const awake = !this.A.act?.until && !(this.A.collapsed > 0), visiting = this.min > 8 * 60 && this.min < 21.5 * 60;
    if (this.epState === 'gap') { this.epWait -= dm; if (this.epWait <= 0 && awake && visiting && this.party <= 0) this.startEpisode(); }
    else if (this.epState === 'arrive') {
      const spk = this.ep.speaker;
      if (!spk || spk.id || spk === this.cat || spk.arrived || this.epT > 8) { this.epState = 'active'; this.epT = 0; this.bubble = { m: spk || this.A, text: this.ep.line, t: 0, dur: 4.5 }; sfx(spk === this.cat ? 'meow' : 'cheer'); }
    } else if (this.epState === 'active') {
      if (this.ep.steps.length === 0) this.finishEpisode();
      else if (!this.bubble && Math.floor(this.epT / 10) !== Math.floor((this.epT - dt) / 10)) this.bubble = { m: this.ep.speaker || this.A, text: this.ep.line, t: 0, dur: 3.2 };
    } else if (this.epState === 'done') {
      if (this.epT > (this.ep.party ? 14 : 4.5)) {
        for (const v of this.visitors) if (v.story && !v.leaving) { v.leaving = true; goTo(v, DOOR_X + 40, 0); }
        this.epState = 'gap'; this.epWait = this.storyDone ? rand(240, 420) : 45; this.ep = null;
      }
    }
    if (this.bubble && (this.bubble.t += dt) > this.bubble.dur) this.bubble = null;
    // Musik & Party
    if (this.party > 0) {
      this.party -= dm; if (Math.random() < dt * 12) this.parts.push({ e: pick(['🎉', '🎊', '✨', '💃']), x: rand(HX, HX + 480), y: 50, vx: rand(-10, 10), vy: rand(40, 90), t: 0, life: 2.6, s: rand(9, 14) });
      for (const s of sims) { s.needs.fun = clamp(s.needs.fun + 30 * dm / 60, 0, 100); s.needs.social = clamp(s.needs.social + 30 * dm / 60, 0, 100); }
    }
    if (this.music && this.party <= 0 && !this.users('stereo').length) { this.music = false; playMusic('minuet'); }
    // Wünsche im freien Spiel
    if (this.storyDone && !this.wish && !this.ep && (this.wishWait -= dm) <= 0) { const w = pick(WISHES.filter((x) => !x[3] || this.has(x[3]))); this.wish = { text: w[0], ev: w[1], reward: w[2] }; }
    // Schmutz kommt von allein
    if (dm > 0 && Math.floor(this.min / 200) !== Math.floor((this.min - dm) / 200) && this.epState === 'gap') this.addDirt();
    for (const p of this.pops) { p.t += dt; p.y -= 16 * dt; }
    this.pops = this.pops.filter((p) => p.t < 1.8);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (Math.floor(this.t / 20) !== Math.floor((this.t - dt) / 20)) this.persist();
    this.refreshUi(false);
  }

  // ------------------------------------------------------------------ Zeichnen
  draw(g, V) {
    this.layout(V);
    const t = this.t, sims = Object.values(this.sims);
    const h = this.min / 60, day = clamp(1 - Math.abs(h - 13) / 8.5, 0, 1) ** 0.6, night = 1 - day;
    const sk = g.createLinearGradient(0, 0, 0, V.h); sk.addColorStop(0, `rgb(${24 + day * 100 | 0},${36 + day * 150 | 0},${80 + day * 150 | 0})`); sk.addColorStop(1, `rgb(${90 + day * 140 | 0},${80 + day * 150 | 0},${130 + day * 110 | 0})`);
    g.fillStyle = sk; g.fillRect(0, 0, V.w, V.h);
    g.save(); g.translate(this.ox, this.oy); g.scale(this.s, this.s);
    if (night > 0.5) { g.fillStyle = `rgba(255,255,255,${(night - 0.5) * 1.6})`; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc((i * 97) % VW, (i * 31) % 40 + 4, 0.9, 0, TAU); g.fill(); } }
    g.fillStyle = '#5f9a3c'; g.fillRect(-400, FY[0], VW + 800, 300); g.fillStyle = '#4f8a32'; g.fillRect(-400, FY[0], VW + 800, 3);
    this.drawHouse(g, t, night);
    for (const d of this.dirt) emoji(g, d.e, d.x, FY[d.f] - 6, 13, Math.sin(t * 2 + d.x) * 0.1);
    const sprites = [{ y: footY(this.cat), fn: () => this.drawCatSprite(g, t) }];
    for (const v of this.visitors) sprites.push({ y: footY(v), fn: () => this.drawVisitor(g, v, t) });
    for (const s of sims) sprites.push({ y: footY(s) + (s === this.A ? 0.2 : 0.1), fn: () => this.drawSim(g, s, t) });
    sprites.sort((a, b) => a.y - b.y).forEach((s) => s.fn());
    this.drawFront(g, t);
    if (night > 0.55) { g.fillStyle = `rgba(10,14,50,${(night - 0.55) * (sims.every((s) => s.act?.opt === 'sleep') ? 1.1 : 0.3)})`; g.fillRect(HX, 58, RW * 3, FY[0] - 58); }
    for (const s of sims) this.drawSimOverlay(g, s, t);
    for (const p of this.parts) { g.globalAlpha = clamp(1 - p.t / p.life, 0, 1); emoji(g, p.e, p.x, p.y, p.s); } g.globalAlpha = 1;
    if (this.bubble) { const m = this.bubble.m; speech(g, m.x, footY(m) - (m === this.cat ? 34 : 86), this.bubble.text); }
    if (this.kimSay) speech(g, this.sims.kim.x, footY(this.sims.kim) - 92, this.kimSay.text, '#ff4fa3');
    for (const v of this.visitors) if (v.fleeing && v.line) speech(g, v.x, footY(v) - 84, v.line);
    for (const p of this.pops) { g.globalAlpha = clamp(1.8 - p.t, 0, 1); g.font = `900 ${p.size}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); } g.globalAlpha = 1;
    this.drawHud(g, t);
    g.restore();
  }

  drawHouse(g, t, night) {
    const x0 = HX, x1 = HX + RW * 3, top = 58, y0 = FY[0], y1 = FY[1], has = (i) => this.has(i);
    const using = (id) => this.users(id).length > 0;
    g.fillStyle = '#8d3b2b'; g.beginPath(); g.moveTo(x0 - 14, top); g.lineTo(x0 + 60, 28); g.lineTo(x1 - 60, 28); g.lineTo(x1 + 14, top); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 4; i++) g.fillRect(x0 - 10 + i * 5, top - 6 - i * 7, x1 - x0 + 20 - i * 10, 1.5);
    for (let f = 1; f >= 0; f--) for (let r = 0; r < 3; r++) {
      const rx = x0 + r * RW, ry = f ? top : y1 + 6, rh = (f ? y1 : y0) - ry, ri = f ? r : 3 + r;
      g.fillStyle = WALLS[ri][this.walls[ri] || 0]; g.fillRect(rx, ry, RW, rh);
      g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(rx, ry + rh - 14, RW, 14);
      if (!(f === 0 && r === 2)) { const wx = rx + (r === 1 ? 104 : 96), wy = ry + 16; g.fillStyle = `rgb(${40 + (1 - night) * 160 | 0},${60 + (1 - night) * 160 | 0},${110 + (1 - night) * 130 | 0})`; g.fillRect(wx, wy, 38, 30); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(wx, wy, 38, 30); g.beginPath(); g.moveTo(wx + 19, wy); g.lineTo(wx + 19, wy + 30); g.stroke(); }
    }
    if (this.party > 0) { g.save(); g.globalAlpha = 0.22; for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff4fa3', '#3ee6b4', '#ffd23f', '#7cc6ff'][(i + Math.floor(t * 4)) % 4]; g.beginPath(); g.moveTo(350, y1 + 10); g.lineTo(270 + i * 32, y0); g.lineTo(300 + i * 32, y0); g.fill(); } g.restore(); }
    g.fillStyle = '#b08a5a'; g.fillRect(x0, y1, RW * 3, 6); g.fillStyle = '#8a6a44'; g.fillRect(x0, y0, RW * 3, 5);
    g.fillStyle = '#6d5a4a'; for (let r = 1; r < 3; r++) { g.fillRect(x0 + r * RW - 2, top, 4, y1 - top - 46); g.fillRect(x0 + r * RW - 2, y1 + 6, 4, y0 - y1 - 52); }
    g.fillStyle = '#5d4b3d'; g.fillRect(x0 - 5, top, 5, y0 - top + 5); g.fillRect(x1, top, 5, y0 - top - 62);
    // Deko
    if (has('pictures')) for (const [px, py, c] of [[206, y1 - 78, '#7cc6ff'], [296, y0 - 86, '#ffb38a'], [468, y0 - 88, '#b6e3a0']]) { g.fillStyle = '#5d3f2a'; g.fillRect(px, py, 20, 16); g.fillStyle = c; g.fillRect(px + 2, py + 2, 16, 12); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 13, py + 6, 2, 0, TAU); g.fill(); }
    if (has('lights')) { for (let i = 0; i < 14; i++) { const lx = 278 + i * 11, ly = y1 + 12 + Math.sin(i / 13 * Math.PI) * 7; g.fillStyle = ['#ffd23f', '#ff8fb1', '#8fd3ff', '#b2ff8f'][i % 4]; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3 + i); g.beginPath(); g.arc(lx, ly, 2, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    if (has('rug')) { g.fillStyle = '#7fa8c9'; g.beginPath(); g.ellipse(196, y1 - 1, 52, 4, 0, 0, TAU); g.fill(); }
    // Küche
    g.fillStyle = '#e9edf0'; roundRect(g, 113, y0 - 64, 30, 64, 3); g.fill(); g.fillStyle = '#c9d2d8'; g.fillRect(113, y0 - 40, 30, 1.5); g.fillStyle = '#90a4ae'; g.fillRect(138, y0 - 58, 2, 12); g.fillRect(138, y0 - 34, 2, 14);
    if (has('plants')) { emoji(g, '🪴', 128, y0 - 74, 16); emoji(g, '🪴', 424, y1 - 12, 18); emoji(g, '🌿', 280, y0 - 10, 14); }
    g.fillStyle = '#d9d2c4'; g.fillRect(150, y0 - 34, 44, 34); g.fillStyle = '#2b2b2b'; g.fillRect(153, y0 - 36, 30, 3); g.fillStyle = '#444'; g.fillRect(156, y0 - 26, 24, 18); g.fillStyle = '#8a8378'; g.fillRect(150, y0 - 36, 44, 2);
    if (using('stove')) { emoji(g, '🍲', 168, y0 - 44, 14); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(166 + i * 3, y0 - 56 - ((t * 14 + i * 5) % 14), 2, 0, TAU); g.fill(); } }
    g.fillStyle = '#7a5234'; g.fillRect(196, y0 - 60, 26, 60); g.fillStyle = '#5d3f2a'; for (let r = 0; r < 3; r++) g.fillRect(196, y0 - 42 + r * 18, 26, 2);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { g.fillStyle = ['#2e7d32', '#f6d64a', '#8e2b2b'][(r + i) % 3]; g.fillRect(199 + i * 8, y0 - 55 + r * 18, 5, 12); }
    if (has('coffee')) { g.fillStyle = '#8a6a44'; g.fillRect(232, y0 - 42, 28, 3); g.fillStyle = '#2b2b2b'; roundRect(g, 238, y0 - 62, 16, 20, 3); g.fill(); g.fillStyle = '#c62828'; g.fillRect(241, y0 - 58, 10, 4); g.fillStyle = '#fff'; g.fillRect(243, y0 - 49, 6, 6); }
    g.fillStyle = '#c62828'; g.beginPath(); g.ellipse(250, y0 - 3, 9, 4, 0, 0, TAU); g.fill(); g.fillStyle = this.catFood > 8 ? '#8d6e63' : '#7a1f1f'; g.beginPath(); g.ellipse(250, y0 - 4.5, 6, 2, 0, 0, TAU); g.fill();
    // Wohnzimmer
    const big = has('bigtv'), tvw = big ? 60 : 46, tvx = 395 - tvw / 2, tvOn = Object.values(this.sims).some((s) => s.act?.opt === 'tv');
    g.fillStyle = '#222'; roundRect(g, tvx, y0 - 82, tvw, big ? 36 : 28, 2); g.fill(); g.fillStyle = tvOn ? `hsl(${(t * 80) % 360},70%,60%)` : '#3a4a5a'; g.fillRect(tvx + 2, y0 - 80, tvw - 4, big ? 32 : 24);
    g.fillStyle = '#5d3f2a'; g.fillRect(398, y0 - 38, 26, 38); g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(411, y0 - 26, 6 + (this.music ? Math.sin(t * 20) * 1.2 : 0), 0, TAU); g.arc(411, y0 - 10, 4, 0, TAU); g.fill();
    if (this.music) { g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; g.globalAlpha = 1 - u; g.fillText(i % 2 ? '♪' : '♫', 411 + Math.sin(u * 6 + i) * 10, y0 - 44 - u * 30); } g.globalAlpha = 1; }
    g.fillStyle = '#c96b4a'; g.beginPath(); g.ellipse(330, y0 - 1, 54, 4, 0, 0, TAU); g.fill();
    // Flur
    g.fillStyle = '#eceff1'; roundRect(g, 436, y0 - 12, 14, 12, 2); g.fill(); g.fillStyle = '#263238'; g.fillRect(442, y0 - 50, 2.4, 40); g.fillStyle = '#2bb3d9'; roundRect(g, 439, y0 - 34, 8, 16, 3); g.fill();
    if (has('yoga')) { g.fillStyle = '#9c6bd6'; roundRect(g, 458, y0 - 3, 32, 4, 2); g.fill(); }
    g.fillStyle = '#7a4a2a'; g.fillRect(DOOR_X - 8, y0 - 62, 14, 62); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(DOOR_X - 4, y0 - 30, 1.6, 0, TAU); g.fill();
    g.strokeStyle = '#8a6a44'; g.lineWidth = 3; g.beginPath(); g.moveTo(STAIR[0].x - 8, y0); g.lineTo(STAIR[1].x - 8, y1 + 6); g.stroke();
    for (let i = 0; i < 9; i++) { const u = i / 9; g.fillStyle = '#a07a50'; g.fillRect(lerp(STAIR[0].x, STAIR[1].x, u) - 9, lerp(y0, y1, u) - 4, 12, 4); }
    // Schlafzimmer
    const box = has('boxbed'), bh = box ? 18 : 14;
    g.fillStyle = box ? '#4a4f57' : '#7a5234'; g.fillRect(146, y1 - bh - 20, 6, bh + 20); g.fillStyle = box ? '#5a6068' : '#8a6240'; g.fillRect(150, y1 - bh, 84, bh);
    g.fillStyle = '#f4f1ea'; roundRect(g, 152, y1 - bh - 8, 80, 10, 4); g.fill(); g.fillStyle = '#fff'; roundRect(g, 154, y1 - bh - 14, 20, 9, 4); g.fill(); roundRect(g, 176, y1 - bh - 14, 20, 9, 4); g.fill();
    g.fillStyle = '#9c7650'; g.fillRect(118, y1 - 60, 24, 60); g.fillStyle = '#7a5a3a'; g.fillRect(129.5, y1 - 58, 1.4, 56);
    if (has('easel')) { g.strokeStyle = '#8a6240'; g.lineWidth = 2; g.beginPath(); g.moveTo(246, y1); g.lineTo(254, y1 - 46); g.lineTo(262, y1); g.stroke(); g.fillStyle = '#fff'; g.fillRect(244, y1 - 42, 20, 24); if (using('easel')) { g.fillStyle = '#ff8fb1'; g.beginPath(); g.arc(252, y1 - 32, 5, 0, TAU); g.fill(); g.fillStyle = '#7cc6ff'; g.fillRect(256, y1 - 28, 6, 6); } }
    // Bad
    const rain = has('rain');
    g.fillStyle = rain ? '#d6ecf5' : '#e8f1f5'; g.fillRect(285, y1 - 78, 40, 78); g.strokeStyle = '#9fb6c3'; g.lineWidth = 2; g.strokeRect(285, y1 - 78, 40, 78); g.fillStyle = '#90a4ae'; g.fillRect(rain ? 295 : 303, y1 - 76, rain ? 20 : 4, rain ? 3 : 6);
    g.fillStyle = '#fff'; roundRect(g, 352, y1 - 26, 26, 10, 3); g.fill(); g.fillRect(362, y1 - 16, 6, 16); g.fillStyle = '#cfe6ee'; g.beginPath(); g.arc(365, y1 - 46, 9, 0, TAU); g.fill();
    g.fillStyle = '#fff'; roundRect(g, 392, y1 - 18, 16, 18, 4); g.fill(); roundRect(g, 390, y1 - 30, 8, 16, 2); g.fill();
    // Büro
    g.fillStyle = '#8a8378'; g.fillRect(444, y1 - 30, 56, 4); g.fillStyle = '#d6301f'; g.fillRect(446, y1 - 26, 2.5, 26); g.fillRect(495, y1 - 26, 2.5, 26); g.fillStyle = '#c9c4bc'; g.fillRect(462, y1 - 42, 20, 12); g.fillStyle = using('desk') ? '#bfe6ff' : '#7f8a94'; g.fillRect(464, y1 - 40, 16, 9);
    g.fillStyle = '#b8bec4'; g.fillRect(508, y1 - 66, 3, 66); for (let r = 0; r < 3; r++) { g.fillRect(508, y1 - 60 + r * 20, 30, 2.5); for (let i = 0; i < 5; i++) { g.fillStyle = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'][(i + r) % 5]; g.fillRect(511 + i * 5, y1 - 72 + r * 20, 4, 12); } g.fillStyle = '#b8bec4'; }
    if (has('scratch')) { g.fillStyle = '#c8a26a'; g.fillRect(572, y1 - 44, 5, 44); g.fillStyle = '#a07a50'; roundRect(g, 562, y1 - 48, 26, 6, 3); g.fill(); roundRect(g, 564, y1 - 5, 22, 5, 2); g.fill(); }
  }

  // Möbelteile vor den Figuren (Sofa-Front, Duschvorhang, Bettdecke)
  drawFront(g, t) {
    const y0 = FY[0], y1 = FY[1];
    g.fillStyle = '#c4501f'; roundRect(g, 292, y0 - 36, 72, 22, 8); g.fill();
    g.fillStyle = '#d9662b'; roundRect(g, 288, y0 - 20, 80, 18, 6); g.fill(); roundRect(g, 284, y0 - 30, 12, 28, 5); g.fill(); roundRect(g, 360, y0 - 30, 12, 28, 5); g.fill();
    if (this.users('shower').length) { g.fillStyle = 'rgba(200,230,245,0.92)'; g.fillRect(286, y1 - 70, 38, 70); g.strokeStyle = 'rgba(120,190,255,0.9)'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { const yy = y1 - 70 + ((t * 90 + i * 13) % 68); g.beginPath(); g.moveTo(290 + i * 5, yy); g.lineTo(289 + i * 5, yy + 6); g.stroke(); } }
    if (this.users('bed').length) { const by = y1 - (this.has('boxbed') ? 30 : 26); g.fillStyle = '#e06a8a'; roundRect(g, 176, by, 56, 14, 4); g.fill(); g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; g.globalAlpha = 1 - u; g.fillText('z', 166 + u * 14 + i * 3, by - 10 - u * 24); } g.globalAlpha = 1; }
  }

  drawSim(g, s, t) {
    const a = s.act, pose = poseOf(s), y = footY(s);
    if (pose === 'hidden') return;
    const md = this.mood(s);
    let x = s.x, yy = y, rot = 0, body = s.moving ? 'run' : 'idle', expr = md < 30 ? 'sad' : md > 65 ? 'happy' : 'normal';
    if (s.collapsed > 0) { rot = -1.45; yy = y - 8; expr = 'sad'; body = 'idle'; }
    else if (pose === 'sleep') { x = 238 - (a.slot || 0) * 5; yy = y - (this.has('boxbed') ? 21 : 17) - (a.slot || 0) * 4; rot = -1.42; expr = 'normal'; body = 'idle'; } // Füße rechts, Kopf auf dem Kissen
    else if (pose === 'sit') { yy = y - 12; expr = 'happy'; }
    else if (pose === 'dance' || (this.party > 0 && !s.moving && !a)) { body = 'cheer'; yy = y - Math.abs(Math.sin(t * 8 + (s.id === 'him' ? 1 : 0))) * 5; expr = 'happy'; }
    if (a?.kind === 'soc') expr = 'happy';
    g.save();
    if (rot) { g.translate(x, yy); g.rotate(rot); g.translate(-x, -yy); }
    if (s.id === 'kim') {
      if (s.dir < 0 && !rot) { g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
      drawCharacter(g, x, yy, { pose: body, phase: body === 'cheer' ? t * 6 : body === 'idle' ? Math.sin(t * 2) * 0.5 : s.phase, outfit: this.outfit, expr: expr === 'happy' && body === 'cheer' ? 'party' : expr, scale: SC, t });
    } else {
      if (s.dir > 0 && !rot) { g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
      drawPerson(g, x, yy, { faceKey: 'him', t: t + 1, color: '#3a6ea8', scale: SC, run: s.moving, wave: body === 'cheer' || a?.kind === 'soc', expr: expr === 'sad' ? 'sad' : 'happy' });
    }
    g.restore();
    if (pose === 'mosaic') { for (let i = 0; i < 12; i++) { g.fillStyle = ['#f3c4a2', '#e8b08a', '#d9a47f', '#fff'][(i + Math.floor(t * 6)) % 4]; g.fillRect(x - 9 + (i % 3) * 6, y - 42 + Math.floor(i / 3) * 6, 6, 6); } }
    if (a?.kind === 'dirt') { const sx = s.x + 14 + Math.sin(t * 10) * 4; g.fillStyle = '#263238'; g.save(); g.translate(sx, y - 2); g.rotate(-0.5); g.fillRect(-1.2, -34, 2.4, 34); g.fillStyle = '#2bb3d9'; roundRect(g, -4, -22, 8, 14, 3); g.fill(); g.restore(); g.fillStyle = '#eceff1'; roundRect(g, sx - 2, y - 5, 14, 5, 2); g.fill(); }
    if (a && ['wine', 'eggnog', 'toast', 'coffee'].includes(a.opt)) { if (a.opt === 'eggnog' || a.opt === 'toast') drawWaffleCup(g, s.x + s.dir * 12, y - 44, 0.8); else emoji(g, a.opt === 'coffee' ? '☕' : '🍷', s.x + s.dir * 12, y - 46, 10); }
    if (a?.opt === 'play') { const lx = this.cat.x + Math.sin(t * 5) * 14, ly = footY(this.cat) - 4; g.strokeStyle = 'rgba(255,40,40,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(s.x + 8, y - 44); g.lineTo(lx, ly); g.stroke(); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(lx, ly, 2.4, 0, TAU); g.fill(); }
  }
  // Marker, Fortschritt und Gedankenblase – über dem Nacht-Schleier
  drawSimOverlay(g, s, t) {
    const a = s.act, pose = poseOf(s);
    const x = pose === 'sleep' ? 176 + (a.slot || 0) * 26 : s.x, top = footY(s) - (pose === 'sleep' ? 46 : pose === 'hidden' ? 86 : 94);
    if (a) {
      const u = this.actFrac(s); g.fillStyle = 'rgba(27,16,53,0.75)'; g.beginPath(); g.arc(x, top, 9, 0, TAU); g.fill();
      g.strokeStyle = s === this.A ? '#ffd23f' : '#9fd3ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, top, 9, -Math.PI / 2, -Math.PI / 2 + u * TAU); g.stroke();
      emoji(g, a.kind === 'obj' ? OPT[a.opt].icon : a.kind === 'soc' ? SOC[a.opt].icon : '🧹', x, top, 10);
    } else if (s === this.A) { const by = top + 4 + Math.sin(t * 4) * 2; g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(x - 6, by - 6); g.lineTo(x + 6, by - 6); g.lineTo(x, by + 4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.stroke(); }
    const low = NEEDS.filter(([k]) => s.needs[k] < 20);
    if (low.length && !a && Math.floor(t / 1.5) % 2 === 0) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 18, top - 2, 9, 0, TAU); g.fill(); emoji(g, low[Math.floor(t / 3) % low.length][1], x + 18, top - 2, 11); }
  }
  drawCatSprite(g, t) {
    const c = this.cat;
    drawCat(g, c.x, footY(c) + 2, { phase: c.phase * 1.3, scale: 0.62, t, flip: c.dir < 0, pose: c.sit ? 'sit' : 'run' });
    if (c.eat > 0) emoji(g, '😋', c.x + 10, footY(c) - 26, 10);
  }
  drawVisitor(g, v, t) {
    const y = footY(v), party = this.party > 0 && v.arrived && !v.leaving && !v.moving;
    const yy = y - (party ? Math.abs(Math.sin(t * 8 + v.slot)) * 6 : 0);
    if (v.pet) { drawPerson(g, v.x, yy, { faceKey: v.face, t, pet: true, scale: SC * 1.1 }); return; }
    g.save(); if (v.dir > 0) { g.translate(v.x, 0); g.scale(-1, 1); g.translate(-v.x, 0); }
    drawPerson(g, v.x, yy, { faceKey: v.face, t: t + v.slot, color: v.col, scale: SC, run: v.moving, wave: !v.moving, oma: v.oma, suit: v.suit, expr: v.fleeing ? 'shock' : 'happy', emojiHead: v.emoji });
    g.restore();
    if (v.prop && !v.moving) { if (v.prop === 'waffle') drawWaffleCup(g, v.x - 12, yy - 40, 0.8); else emoji(g, v.prop, v.x - 14, yy - 40, 12); }
  }

  drawHud(g, t) {
    const A = this.A, md = this.mood(A);
    g.fillStyle = 'rgba(27,16,53,0.88)'; roundRect(g, 4, 4, 98, VH - 8, 10); g.fill();
    drawFaceOn(g, A.face, md < 30 ? 'sad' : 'normal', 22, 38, 11);
    g.fillStyle = '#ffd23f'; g.font = '900 11px ui-rounded, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(this.name(A), 40, 20, 58);
    g.fillStyle = '#fff'; g.font = '700 8px ui-rounded, system-ui, sans-serif'; g.fillText(md > 75 ? '😄 Super drauf' : md > 50 ? '🙂 Gut gelaunt' : md > 30 ? '😐 Geht so' : '😩 Mies drauf', 40, 32, 58);
    NEEDS.forEach(([key, ic], i) => {
      const y = 50 + i * 19, v = A.needs[key];
      emoji(g, ic, 17, y + 4, 11);
      g.fillStyle = 'rgba(255,255,255,0.15)'; roundRect(g, 28, y, 66, 8, 4); g.fill();
      g.fillStyle = `hsl(${clamp(v * 1.2, 0, 120)},75%,${v < 20 && Math.floor(t * 4) % 2 ? 70 : 50}%)`; roundRect(g, 28, y, Math.max(3, 66 * v / 100), 8, 4); g.fill();
    });
    const ep = this.ep, by = 170;
    g.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(g, 9, by, 88, VH - by - 12, 8); g.fill();
    g.font = '800 9px ui-rounded, system-ui, sans-serif'; g.textAlign = 'left';
    if (ep && (this.epState === 'active' || this.epState === 'arrive')) {
      g.fillStyle = '#ffd23f'; g.fillText('🎯 Aufgabe', 14, by + 14);
      g.fillStyle = '#fff'; wrapText(g, ep.goal || '', 14, by + 28, 78, 11);
      const n = ep.steps.length; if (n > 1) { g.fillStyle = '#3ee6b4'; g.fillText(`${ep.i}/${n}`, 14, VH - 20); }
      const sp = ep.speaker; if (sp && sp !== this.cat && sp.face) drawFaceOn(g, sp.face, 'normal', 82, VH - 16, 8);
    } else if (this.epState === 'done') { g.fillStyle = '#3ee6b4'; g.fillText('✅ Geschafft!', 14, by + 14); }
    else if (this.wish) { g.fillStyle = '#ffd23f'; g.fillText('⭐ Wunsch', 14, by + 14); g.fillStyle = '#fff'; wrapText(g, `${this.wish.text} (+${this.wish.reward} €)`, 14, by + 28, 78, 11); }
    else { g.fillStyle = 'rgba(255,255,255,0.7)'; wrapText(g, this.storyDone ? (this.cfg.freeHint || 'Freies Spiel – lebt euer Leben!') : this.night() ? 'Nachts kommt kein Besuch.' : 'Gleich klingelt es…', 14, by + 16, 78, 11); }
    if (!this.storyDone) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = '700 7px ui-rounded, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(`Kapitel ${Math.min(this.epIdx + 1, this.eps.length)}/${this.eps.length}`, 95, by - 5); g.textAlign = 'left'; }
    if (this.titleT > 0 && this.epIdx === 0 && !this.storyDone) { g.globalAlpha = clamp(this.titleT, 0, 1); g.fillStyle = 'rgba(27,16,53,0.88)'; roundRect(g, 180, 112, 350, 66, 12); g.fill(); g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.font = '900 16px ui-rounded, system-ui, sans-serif'; g.fillText(this.cfg.intro || 'Wieder zuhause!', 355, 135, 330); g.fillStyle = '#fff'; g.font = '700 9.5px ui-rounded, system-ui, sans-serif'; g.fillText('Tippe Möbel oder Leute an und wähle, was passieren soll.', 355, 152, 330); g.fillText('Unten wechselst du die Person. 🛒 richtet ein, 📱 lädt Freunde ein.', 355, 166, 330); g.globalAlpha = 1; }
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

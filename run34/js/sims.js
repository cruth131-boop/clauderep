// „Daheim“ – kleines Lebens-Sim fürs Handy (eigenes Spiel im Genre, kein Nachbau eines bestimmten Titels).
// Haus mit Tiefe (sims_house.js), gelenkige Figuren mit Posen (sims_rig.js), Handlungsstränge (sims_story.js).
// Hier: Spielzustand, Bewegung, Aktionen, Katze, Besuch, Geschichten-Ablauf, Kamera, Eingabe und Bedienoberfläche.
import { drawCat, drawPerson } from './character.js';
import { assets } from './assets.js';
import { emoji } from './emoji.js';
import { sfx, playMusic } from './audio.js';
import { stepRig, drawActor, guestLook, iconBubble } from './sims_rig.js';
import { HX, RW, HW, FY, DZ, laneY, STAIR, DOOR_X, BOUNDS, ROOMS, WALLS, FURN, PERCH, roomOf, drawSky, drawShell, BACK, FRONT, drawDark } from './sims_house.js';
import { ARCS, visitArc, WISHES, INCIDENTS } from './sims_story.js';

const TAU = Math.PI * 2;
const MIN_PER_SEC = 3;                     // Spielminuten pro Sekunde bei Tempo 1
const SPEEDS = [0, 1, 3, 8];
const WALK = 68, RUN = 140, SZ = STAIR.z + 0.08;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const NEEDS = [['hunger', '🍕', 5.5], ['energy', '😴', 5], ['fun', '🎉', 4.5], ['hygiene', '🚿', 3.5], ['bladder', '🚽', 8], ['social', '💬', 4]];
const SKILLS = { cook: ['🍳', 'Kochen'], fit: ['💪', 'Fitness'], art: ['🎨', 'Kreativität'], cha: ['🗣️', 'Charisma'] };
const xpFor = (l) => 30 + l * 18;
const DEFAULT_JOB = ['Praktikum', 'Festanstellung', 'Teamleitung', 'Chefetage'];
const PAY = [40, 60, 90, 130], JOB_XP = [3, 7, 12];
// Einrichten: [id, Symbol, Name, Preis, Beschreibung]
const ITEMS = [
  ['coffee', '☕', 'Kaffeemaschine', 60, 'Kaffee macht schnell wach'], ['yoga', '🧘', 'Yogamatte', 80, 'Trainiert Fitness'],
  ['easel', '🎨', 'Staffelei', 120, 'Malen – fertige Bilder bringen Geld'], ['scratch', '🐱', 'Kratzbaum', 70, 'Lieblingsplatz der Katze'],
  ['bigtv', '📺', 'Großer Fernseher', 150, 'Fernsehen macht mehr Spaß'], ['boxbed', '🛏️', 'Boxspringbett', 200, 'Schneller ausgeschlafen'],
  ['rain', '🚿', 'Regendusche', 110, 'Duschen macht auch Spaß'],
  ['plants', '🪴', 'Pflanzen', 40, 'Deko: macht es gemütlicher'], ['pictures', '🖼️', 'Bilder an der Wand', 45, 'Deko: macht es gemütlicher'], ['lights', '✨', 'Lichterkette', 35, 'Deko: macht es gemütlicher'],
  ['rug', '🧶', 'Teppich', 50, 'Deko: macht es gemütlicher'], ['balloons', '🎈', 'Luftballons', 30, 'Deko: Partystimmung'], ['tree', '🎄', 'Weihnachtsbaum', 90, 'Deko: steht im Flur'],
];
const DECO = ['plants', 'pictures', 'lights', 'rug', 'balloons', 'tree'];

// Aktionen: Dauer in Spielminuten, gain = Änderung der Bedürfnisse über die ganze Dauer, pose = Pose oder Folge [[Pose, bis-Anteil, Gegenstand]]
const OPT = {
  snack: { label: 'Snack essen', icon: '🧀', dur: 15, gain: { hunger: 30 }, pose: [['reach', 0.3], ['drink', 1, 'jar']], say: 'Mmmh!' },
  pasta: { label: 'Nudeln kochen', icon: '🍝', dur: 35, cook: { icon: '🍝', hunger: 60, fun: 6, n: 2 }, xp: ['cook', 12], pose: 'cook', prop: 'spoon' },
  waffles: { label: 'Waffeln backen', icon: '🧇', dur: 30, cook: { icon: '🧇', hunger: 42, fun: 18, n: 2 }, xp: ['cook', 12], req: ['cook', 1], pose: 'cook', prop: 'spoon' },
  cookies: { label: 'Plätzchen backen', icon: '🍪', dur: 40, cook: { icon: '🍪', hunger: 25, fun: 24, n: 4 }, xp: ['cook', 14], req: ['cook', 1], pose: 'cook', prop: 'spoon' },
  gulasch: { label: 'Gulasch kochen', icon: '🍲', dur: 65, cook: { icon: '🍲', hunger: 95, fun: 10, n: 6 }, xp: ['cook', 20], req: ['cook', 2], pose: 'cook', prop: 'spoon' },
  cake: { label: 'Torte backen', icon: '🎂', dur: 50, xp: ['cook', 15], pose: 'cook', prop: 'spoon', when: 'cakeTime' },
  extinguish: { label: 'Feuer löschen', icon: '🧯', dur: 6, pose: 'spray', prop: 'ext', when: 'fire' },
  coffee: { label: 'Kaffee trinken', icon: '☕', dur: 8, gain: { energy: 22, bladder: -14 }, pose: [['reach', 0.35], ['drink', 1, 'cup']], say: 'Wach!' },
  feed: { label: 'Napf füllen', icon: '🐟', dur: 5, pose: 'crouch', prop: 'jar' },
  dine: { label: 'Essen', icon: '🍽️', dur: 20, pose: 'sitEat', when: 'meal' },
  blow: { label: 'Kerzen auspusten', icon: '🎂', dur: 5, pose: 'blow', when: 'cakeLit', stand: true },
  clear: { label: 'Tisch abräumen', icon: '🧽', dur: 6, pose: 'wash', prop: 'sponge', when: 'dishes', stand: true },
  wine: { label: 'Glas Wein', icon: '🍷', dur: 18, gain: { fun: 24, bladder: -10, social: 4 }, pose: [['reach', 0.25], ['drink', 1, 'wine']], say: 'Prost!' },
  eggnog: { label: 'Eierlikör', icon: '🥚', dur: 12, gain: { fun: 18, bladder: -6 }, pose: [['reach', 0.25], ['drink', 1, 'waffle']], say: 'Einer geht noch!' },
  tv: { label: 'Fernsehen', icon: '📺', dur: 50, gain: { fun: 42, energy: 4 }, pose: 'sitTv', prop: 'remote' },
  mag: { label: 'Zeitschrift lesen', icon: '📰', dur: 30, gain: { fun: 24 }, pose: 'sitRead', prop: 'book' },
  nap: { label: 'Nickerchen', icon: '💤', dur: 40, gain: { energy: 26 }, pose: 'sitNap', asleep: true },
  dance: { label: 'Musik an & tanzen', icon: '💃', dur: 25, gain: { fun: 34, energy: -8, hygiene: -6 }, xp: ['fit', 6], pose: 'dance' },
  musicoff: { label: 'Musik aus', icon: '🔇', dur: 1, pose: 'reach', when: 'music' },
  unwrap: { label: 'Geschenke auspacken', icon: '🎁', dur: 15, gain: { fun: 30 }, pose: 'crouch', prop: 'gift', when: 'gifts' },
  admire: { label: 'Baum bestaunen', icon: '🎄', dur: 10, gain: { fun: 14 }, pose: 'listen' },
  yoga: { label: 'Yoga', icon: '🧘', dur: 35, gain: { fun: 10, energy: -10, hygiene: -10 }, xp: ['fit', 15], pose: 'yoga' },
  fuse: { label: 'Sicherung reindrücken', icon: '⚡', dur: 3, pose: 'reach', when: 'nopower' },
  lightsoff: { label: 'Licht ausschalten', icon: '🌑', dur: 3, pose: 'reach', when: 'lightsoff' },
  pkg: { label: 'Paket holen', icon: '📦', dur: 4, pose: 'crouch', when: 'pkg' },
  change: { label: 'Umziehen', icon: '👚', dur: 8, pose: 'search' },
  search: { label: 'Hier suchen', icon: '🔎', dur: 6, pose: 'search', when: 'hide', stand: true },
  sleep: { label: 'Schlafen', icon: '😴', until: 'energy', rate: 13, pose: 'lie', asleep: true, say: 'Ausgeschlafen!' },
  powernap: { label: 'Powernap', icon: '⏰', dur: 30, gain: { energy: 17 }, pose: 'lie', asleep: true },
  paint: { label: 'Bild malen', icon: '🎨', dur: 60, gain: { fun: 22 }, xp: ['art', 16], sell: [12, 12], pose: 'paint', prop: 'paint' },
  shower: { label: 'Duschen', icon: '🚿', dur: 18, gain: { hygiene: 92 }, pose: 'showering', say: 'Frisch!' },
  teeth: { label: 'Zähne putzen', icon: '🪥', dur: 6, gain: { hygiene: 22 }, pose: 'brush', prop: 'brush' },
  mirror: { label: 'Vor dem Spiegel üben', icon: '🪞', dur: 20, gain: { fun: 6 }, xp: ['cha', 10], pose: 'talk' },
  pee: { label: 'Aufs Klo', icon: '🚽', dur: 7, gain: { bladder: 100, hygiene: -4 }, pose: 'sitPhone', prop: 'phone' },
  laundry: { label: 'Wäsche machen', icon: '🧺', dur: 20, gain: { fun: -6 }, pose: 'search', buff: 'fresh', say: 'Alles frisch!' },
  work: { label: 'Arbeiten', icon: '💻', dur: 120, gain: { fun: -22, energy: -12, social: -6 }, job: true, pose: 'sitType' },
  sketch: { label: 'Skizzen zeichnen', icon: '✏️', dur: 45, gain: { fun: 10 }, xp: ['art', 12], pose: 'sitDraw', prop: 'pencil' },
  surf: { label: 'Im Internet surfen', icon: '🌐', dur: 30, gain: { fun: 28 }, pose: 'sitType' },
  read: { label: 'Roman lesen', icon: '📖', dur: 40, gain: { fun: 30 }, pose: 'read', prop: 'book' },
  cookbook: { label: 'Kochbuch lesen', icon: '📚', dur: 40, gain: { fun: 6 }, xp: ['cook', 14], pose: 'read', prop: 'book' },
  callcat: { label: 'Katze herrufen', icon: '🐱', dur: 4, pose: 'wave' },
};
const OBJ_OPTS = { fridge: ['snack'], stove: ['pasta', 'waffles', 'cookies', 'gulasch', 'cake', 'extinguish'], coffee: ['coffee'], bowl: ['feed'], table: ['dine', 'blow', 'clear'], bar: ['wine', 'eggnog'], sofa: ['tv', 'mag', 'nap', 'search'],
  stereo: ['dance', 'musicoff'], tree: ['unwrap', 'admire'], yoga: ['yoga'], fuse: ['fuse', 'lightsoff'], door: ['pkg'], wardrobe: ['change', 'search'], bed: ['sleep', 'powernap'], easel: ['paint'], shower: ['shower', 'search'],
  sink: ['teeth', 'mirror'], toilet: ['pee'], basket: ['laundry', 'search'], desk: ['work', 'sketch', 'surf'], shelf: ['read', 'cookbook', 'search'], scratch: ['callcat'] };
const HIDEOUTS = ['wardrobe', 'basket', 'shower', 'shelf', 'sofa'];
const NOTHING = { door: 'Niemand vor der Tür.', fuse: 'Alle Sicherungen sind drin.', table: 'Der Tisch ist leer – koch erst etwas am Herd.' };
// Miteinander: pose = [eigene Pose, Pose des Gegenübers], rel = Beziehungspunkte
const SOC = {
  chat: { label: 'Plaudern', icon: '💬', dur: 15, rel: 6, gain: { social: 30, fun: 6 }, xp: 4, pose: ['talk', 'listen'], swap: true, topics: ['☀️', '🐱', '🍝', '✈️', '🎬', '⚽', '🎵', '🏡'] },
  joke: { label: 'Witz erzählen', icon: '😂', dur: 10, rel: 11, fail: -4, chance: 0.55, gain: { social: 22, fun: 16 }, xp: 6, pose: ['talk', 'listen'], topics: ['🤡', '🐔', '🍌'] },
  toast: { label: 'Anstoßen', icon: '🥂', dur: 12, rel: 7, gain: { social: 22, fun: 12, bladder: -6 }, xp: 3, pose: ['drink', 'drink'], prop: 'wine' },
  hug: { label: 'Umarmen', icon: '🤗', dur: 6, rel: 9, gain: { social: 26 }, minRel: 30, xp: 3, pose: ['hug', 'hug'], close: 26 },
  gossip: { label: 'Lästern', icon: '🤭', dur: 15, rel: 6, gain: { social: 24, fun: 14 }, minRel: 50, xp: 4, pose: ['talk', 'laugh'], swap: true, topics: ['👀', '🤫', '💅', '🙄'] },
  bye: { label: 'Verabschieden', icon: '👋', dur: 3, rel: 1, gain: {}, pose: ['wave', 'wave'], guest: true },
  kiss: { label: 'Küssen', icon: '😘', dur: 5, rel: 8, gain: { social: 34, fun: 12 }, partner: true, pose: ['kiss', 'hug'], close: 26 },
  slow: { label: 'Eng tanzen', icon: '🕺', dur: 20, rel: 10, gain: { social: 36, fun: 26 }, partner: true, pose: ['slow', 'slow'], close: 23, music: true },
  cuddle: { label: 'Kuscheln', icon: '🥰', dur: 25, rel: 10, gain: { social: 44, fun: 18, energy: 4 }, partner: true, pose: ['sitCuddle', 'sitCuddle'], sofa: true },
  pet: { label: 'Streicheln', icon: '🐾', dur: 8, rel: 6, gain: { fun: 14, social: 12 }, animal: true, pose: ['crouch', null] },
  play: { label: 'Laserpointer spielen', icon: '🔴', dur: 18, rel: 9, gain: { fun: 26, social: 8 }, cat: true, pose: ['phone', null], prop: 'laser', far: 46 },
};

// Easteregg „Techtelmechtel“: [Pose, Versatz x, Höhe über der Bettkante, Blickrichtung] für beide
const TECH_POS = [[['lie', 4, 20, 1], ['lie', -4, 26, -1]], [['sit', -12, 25, 1], ['lie', 10, 21, 1]], [['cheer', -4, 16, 1], ['collapse', 10, 21, 1]], [['lie', 8, 21, -1], ['sitCuddle', -8, 27, 1]],
  [['crouch', -14, 18, 1], ['crouch', 14, 18, -1]], [['dance', -2, 16, 1], ['laugh', 18, 16, -1]], [['lie', 6, 26, 1], ['lie', 0, 21, 1]]];
const TECH_WEAR = ['👙', '👕', '👖', '🧦', '🩲', '👗', '🧦', '🩳', '👟'];

const mkActor = (x, f, z = 0.7) => ({ x, f, z, cy: 0, px: x, py: laneY(f, z), path: [], climb: null, dir: 1, ph: 0, moving: false, v: 0, pose: 'stand', expr: 'normal', prop: null, seed: Math.random() * 10, anchor: null, trans: 0 });
function goTo(a, x, f, z = 0.7, run = false) {
  a.path = []; a.run = run;
  const cur = a.climb ? a.climb.to : a.f;
  if (f !== cur) a.path.push({ x: STAIR.x[cur], z: SZ }, { climb: f });
  a.path.push({ x, z });
}
/** Einen Schritt gehen (mit Beschleunigung, Laufzyklus passend zur Strecke, Treppe). true = angekommen. */
function stepMove(a, dt) {
  if (a.climb) {
    const c = a.climb, step = WALK * 0.95 * dt; c.k += step / 128; a.ph += step * 0.22; a.moving = true;
    const k = Math.min(1, c.k); a.x = lerp(STAIR.x[c.from], STAIR.x[c.to], k); a.cy = lerp(laneY(c.from, SZ), laneY(c.to, SZ), k); a.dir = STAIR.x[c.to] > STAIR.x[c.from] ? 1 : -1;
    if (k >= 1) { a.f = c.to; a.z = SZ; a.climb = null; }
    return false;
  }
  const wp = a.path[0];
  if (!wp) { a.moving = false; a.v = 0; return true; }
  if (wp.climb != null) { a.climb = { from: a.f, to: wp.climb, k: 0 }; a.path.shift(); return false; }
  const dx = wp.x - a.x, dz = wp.z - a.z, last = a.path.length === 1;
  if (Math.abs(dx) < 1.2 && Math.abs(dz) < 0.03) { a.x = wp.x; a.z = wp.z; a.path.shift(); if (!a.path.length) { a.moving = false; a.v = 0; return true; } return false; }
  const vmax = (a.run ? RUN : WALK) * (last && Math.abs(dx) < 14 ? 0.55 : 1);
  a.v += (vmax - a.v) * Math.min(1, dt * 7);
  const step = Math.min(Math.abs(dx), a.v * dt);
  if (Math.abs(dx) > 1.2) { a.dir = dx > 0 ? 1 : -1; a.x += a.dir * step; }
  a.z += Math.sign(dz) * Math.min(Math.abs(dz), dt * 1.5);
  a.ph += Math.max(step, Math.abs(dz) > 0.03 ? dt * 22 : 0) * (a.run ? 0.15 : 0.2); a.moving = true;
  return false;
}
const faceSrc = (k) => { const nm = assets.config.faceMap?.[k]?.normal || k; return (assets.images[nm] || assets.images[k])?.src || ''; };
const simFace = (id) => faceSrc(id === 'kim' ? 'her' : 'him');

// ---------------------------------------------------------------------------
export class SimsScene {
  constructor({ state, outfit, onExit, onSave, onTaler, toast } = {}) {
    this.o = { onExit, onSave, onTaler, toast };
    this.cfg = assets.config.sims || {};
    const st = state || {}, men = new Set(this.cfg.men || []);
    this.men = men;
    const mk = (id, x, f, saved = {}) => ({ id, ...mkActor(x, f), needs: { hunger: 70, energy: 80, fun: 55, hygiene: 72, bladder: 75, social: 55, ...(saved.needs || {}) },
      skills: { cook: [0, 0], fit: [0, 0], art: [0, 0], cha: [0, 0], ...(saved.skills || {}) }, job: saved.job || [0, 0], queue: [], act: null, idle: 0, fidT: rand(4, 9) });
    this.sims = { kim: mk('kim', 440, 0, st.sims?.kim || { needs: st.needs }), him: mk('him', 190, 0, st.sims?.him) };
    const pj = { top: 'pyjama', topColor: 'a', bottom: 'pyshorts', socks: 'none', shoes: outfit?.shoes || 'sneaker', extra: [] };
    this.sims.kim.look = { face: 'her', build: 'f', outfit: { ...outfit, extra: (outfit?.extra || []).filter((e) => e !== 'tote') }, pj };
    this.sims.him.look = { ...guestLook('him', { male: true, color: '#3a6ea8' }), face: 'him' };
    this.sims.kim.scale = 0.96; this.sims.him.scale = 1.05;
    this.activeId = 'kim';
    this.day = st.day || 1; this.min = st.min ?? 8 * 60; this.money = st.money ?? 150;
    this.items = new Set(st.items || []); this.walls = st.walls || [0, 0, 0, 0, 0, 0];
    this.rel = { partner: 70, fips: 60, ...(st.rel || {}) }; this.known = new Set(st.known || []);
    this.catFood = st.catFood ?? 60; this.freeWill = st.freeWill ?? true; this.flags = { ...(st.flags || {}) };
    // Handlungsstränge: Fortschritt je Strang (alte Spielstände: ep = Besuche)
    this.arcList = [ARCS[0], visitArc(this.cfg.episodes), ...ARCS.slice(1)];
    this.arcs = { ...(st.arcs || {}) };
    if (!st.arcs && st.v === 2) { this.arcs.home = ARCS[0].chapters.length; this.arcs.visits = st.done ? this.arcList[1].chapters.length : Math.min(st.ep || 0, this.arcList[1].chapters.length); }
    if (this.arcs.visits == null) this.arcs.visits = Math.max(0, this.arcList[1].chapters.findIndex((c) => (c.guests || []).length)); // der Auftakt („Wieder daheim“) ersetzt die ersten Besuche ohne Gäste
    this.sel = st.sel || null; this.lastVisit = !!st.lastVisit;
    this.q = null; this.nextIn = this.arcs.home ? 20 : 6; this.inc = null; this.incIn = rand(300, 600); this.wish = null; this.wishIn = 90;
    this.speed = 1; this.autoFast = false; this.t = 0;
    this.pops = []; this.parts = []; this.dirt = []; this.bubbles = []; this.visitors = []; this.orders = [];
    this.cat = { ...mkActor(380, 0, 0.8), wait: 2, mode: 'sit', hunger: 60 };
    this.power = true; this.music = false; this.party = 0; this.meal = null; this.dishes = false; this.cake = 0; this.fire = null; this.spider = null; this.pkg = false; this.gifts = false; this.paintP = 0; this.buff = {}; this.tech = null; this.techCd = 0;
    this.cam = { zoom: 1, x: 0, y: 0, follow: true, hold: 0 }; this.dlg = []; this.dlgCur = null;
    this.buildUi(); this.bindInput();
    if (!this.arcs.home) this.say([['narr', this.cfg.introHint || 'Tippe Möbel, Leute oder den Boden an. Doppelt tippen = rennen · 🔍 = heranzoomen · 📖 = eure Geschichten.']]);
    playMusic('minuet');
  }
  get A() { return this.sims[this.activeId]; }
  get people() { return [this.sims.kim, this.sims.him]; }
  other(s) { return s.id === 'kim' ? this.sims.him : this.sims.kim; }
  has(id) { return this.items.has(id); }
  name(s) { return s.id === 'kim' ? (this.cfg.names?.kim || 'Sie') : (this.cfg.names?.him || 'Er'); }
  catName() { return assets.config.catName || 'Katze'; }
  guestName(f) { return assets.config.guestNames?.[f] || f; }
  whoName(tg) { return tg === this.cat ? this.catName() : tg.id ? this.name(tg) : this.guestName(tg.face); }
  relKey(b) { return b === this.cat ? 'fips' : b.id ? 'partner' : b.face; }
  /** Rolle (boss1, mom …) → Gesicht laut privater Config, sonst jemand aus der Gästeliste */
  cast(role) {
    if (this.cfg.cast?.[role]) return this.cfg.cast[role];
    if (assets.images[role] || assets.config.faceMap?.[role]) return role;
    const all = (assets.config.allGuests || []).filter((f) => f !== 'kim'); if (!all.length) return null;
    let h = 0; for (const c of role) h = (h * 31 + c.charCodeAt(0)) >>> 0; return all[h % all.length];
  }
  tpl(s) { return String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (k === 'kim' ? this.name(this.sims.kim) : k === 'him' ? this.name(this.sims.him) : k === 'cat' ? this.catName() : this.guestName(this.cast(k) || k))); }
  hourStr() { const h = Math.floor(this.min / 60), m = Math.floor(this.min % 60); return `${String(h).padStart(2, '0')}:${String(m - (m % 5)).padStart(2, '0')}`; }
  night() { return this.min >= 22.5 * 60 || this.min < 6.5 * 60; }
  comfort() { return DECO.filter((i) => this.has(i)).length; }
  mood(s) { const n = s.needs; return clamp((n.hunger + n.energy + n.fun + n.hygiene + n.bladder + n.social) / 6 + this.comfort() * 1.5, 0, 100); }
  asleep(s) { return (s.act?.kind === 'obj' && OPT[s.act.opt].asleep && s.anchor) || s.collapsed > 0; }
  users(obj) { return this.people.filter((s) => s.act?.obj === obj && s.act.at); }
  persist() {
    const simSt = (s) => ({ needs: Object.fromEntries(Object.entries(s.needs).map(([k, v]) => [k, Math.round(v)])), skills: s.skills, job: s.job });
    this.o.onSave?.({ v: 3, arcs: this.arcs, sel: this.sel, lastVisit: this.lastVisit, flags: this.flags, day: this.day, min: Math.round(this.min), money: Math.round(this.money), sims: { kim: simSt(this.sims.kim), him: simSt(this.sims.him) },
      items: [...this.items], walls: this.walls, rel: this.rel, known: [...this.known], catFood: Math.round(this.catFood), freeWill: this.freeWill });
  }
  destroy() { this.ui?.remove(); this.ui = null; this.unbind?.(); }
  toast(s) { this.o.toast?.(this.tpl(s)); }
  pop(x, y, text, color = '#fff', size = 11) { this.pops.push({ x, y, text, color, size, t: 0 }); }
  burst(x, y, n = 6, e = '❤️') { for (let i = 0; i < n; i++) this.parts.push({ e, x: x + rand(-14, 14), y: y - rand(0, 20), vx: rand(-14, 14), vy: -rand(26, 60), t: 0, life: rand(1, 1.8), s: rand(8, 13) }); }
  bubble(a, text, dur = 3) { this.bubbles = this.bubbles.filter((b) => b.a !== a); this.bubbles.push({ a, text: this.tpl(text), t: 0, dur }); }
  addMoney(n, s) { this.money += n; if (s && n) this.pop(s.px, s.py - 96, `${n > 0 ? '+' : ''}${Math.round(n)} €`, n > 0 ? '#9cff9c' : '#ff9c9c', 12); }
  addDirt(e, x, f) { if (this.dirt.length >= 7) return; f ??= Math.random() < 0.7 ? 0 : 1; this.dirt.push({ x: x ?? rand(HX + 30, f ? 520 : 440), f, z: rand(0.55, 0.95), e: e || pick(['💩', '🍂', '🧦', '🕸️', '🍕']) }); }

  // ------------------------------------------------------------------ Kamera
  layout(V) {
    this.V = V;
    const px = 1 / V.scale, wide = V.w * V.scale >= 620;
    this.padL = wide ? 200 * px : 0; this.padB = 50 * px; this.padT = wide ? 0 : 138 * px;
    const aw = V.w - this.padL, ah = V.h - this.padB - this.padT;
    this.k0 = Math.min(aw / (BOUNDS.x1 - BOUNDS.x0), ah / (BOUNDS.y1 - BOUNDS.y0));
    this.scx = this.padL + aw / 2; this.scy = this.padT + ah / 2;
  }
  get k() { return this.k0 * this.cam.zoom; }
  toScreen(x, y) { return [(x - this.cam.x) * this.k + this.scx, (y - this.cam.y) * this.k + this.scy]; }
  toWorld(sx, sy) { return [(sx - this.scx) / this.k + this.cam.x, (sy - this.scy) / this.k + this.cam.y]; }
  stepCam(dt) {
    const c = this.cam, V = this.V; if (!V) return;
    const hw = (V.w - this.padL) / 2 / this.k, hh = (V.h - this.padB - this.padT) / 2 / this.k;
    let tx = (BOUNDS.x0 + BOUNDS.x1) / 2, ty = this.padT ? BOUNDS.y0 + hh : BOUNDS.y1 - hh; // Hochformat: Haus oben, Dialog darunter
    c.hold -= dt;
    if (c.zoom > 1.05) {
      const sp = this.dlgCur?.actor, f = sp || this.A;
      if (c.follow || sp) { tx = f.px; ty = f.py - 42; } else { tx = c.x; ty = c.y; }
      const mx = this.padL / this.k; // die linke Anzeige darf das Haus überlappen
      tx = clamp(tx, BOUNDS.x0 + hw - mx, Math.max(BOUNDS.x0 + hw - mx, BOUNDS.x1 - hw)); ty = clamp(ty, BOUNDS.y0 + hh, Math.max(BOUNDS.y0 + hh, BOUNDS.y1 - hh));
    }
    if (!c.init) { c.x = tx; c.y = ty; c.init = true; }
    const k = c.hold > 0 ? 0 : 1 - Math.exp(-dt * 5); c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
  }
  setZoom(z, sx, sy) {
    const c = this.cam, before = sx != null ? this.toWorld(sx, sy) : null;
    c.zoom = clamp(z, 1, 2.6);
    if (before && c.zoom > 1.05) { const after = this.toWorld(sx, sy); c.x += before[0] - after[0]; c.y += before[1] - after[1]; c.follow = false; }
    if (c.zoom <= 1.05) { c.zoom = 1; c.follow = true; }
    this.closePop();
  }

  // ------------------------------------------------------------------ Eingabe (tippen, doppelt tippen, ziehen, zwei Finger)
  tap() {} // main.js ruft das bei pointerdown – die Szene wertet Zeiger selbst aus
  bindInput() {
    const cv = document.getElementById('game'), P = new Map(), pos = (e) => [e.clientX / (this.V?.scale || 1), e.clientY / (this.V?.scale || 1)];
    let pinch = null, lastTap = null;
    const down = (e) => { const [x, y] = pos(e); P.set(e.pointerId, { x, y, x0: x, y0: y, t: performance.now(), drag: false }); if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.zoom }; } };
    const move = (e) => {
      const p = P.get(e.pointerId); if (!p) return; const [x, y] = pos(e);
      if (pinch && P.size === 2) { p.x = x; p.y = y; const [a, b] = [...P.values()]; this.setZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d), (a.x + b.x) / 2, (a.y + b.y) / 2); a.drag = b.drag = true; return; }
      if (!p.drag && Math.hypot(x - p.x0, y - p.y0) > 9) { p.drag = true; this.closePop(); }
      if (p.drag && this.cam.zoom > 1.05) { this.cam.x -= (x - p.x) / this.k; this.cam.y -= (y - p.y) / this.k; this.cam.follow = false; this.cam.hold = 0.2; }
      p.x = x; p.y = y;
    };
    const up = (e) => {
      const p = P.get(e.pointerId); P.delete(e.pointerId); if (P.size < 2) pinch = null;
      if (!p || p.drag || e.type === 'pointercancel') return;
      const now = performance.now(), dbl = lastTap && now - lastTap.t < 340 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 26;
      lastTap = { t: now, x: p.x, y: p.y }; this.onTap(p.x, p.y, !!dbl);
    };
    const wheel = (e) => { e.preventDefault(); const [x, y] = pos(e); this.setZoom(this.cam.zoom * (e.deltaY < 0 ? 1.15 : 0.87), x, y); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => { cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('wheel', wheel); };
  }
  hitActor(a, x, y) { return a.anchor ? Math.abs(x - a.px) < 17 && y > a.py - 44 && y < a.py + 14 : Math.abs(x - a.px) < 12 && y > a.py - 80 && y < a.py + 4; }
  onTap(sx, sy, dbl) {
    if (!this.ui || !this.V) return;
    if (this.dlgCur) { this.dlgNext(); return; }
    if (!this.$('#sm-pop').classList.contains('hidden')) { this.closePop(); return; }
    if (this.modal) return;
    const [x, y] = this.toWorld(sx, sy), A = this.A;
    if (x < HX - 4 || x > HX + HW + 6 || y < 56 || y > FY[0] + 6) return;
    const f = y < FY[1] + 3 ? 1 : 0;
    if (dbl && A.queue.at(-1)?.kind === 'walk') { A.queue.at(-1).run = true; A.run = true; return; }
    if (this.spider && Math.hypot(x - this.spider.x, y - this.spider.y) < 14) { this.enqueue(A, { kind: 'spider', player: true }); return; }
    for (const d of this.dirt) if (Math.hypot(x - d.x, y - (laneY(d.f, d.z) - 4)) < 15) { this.enqueue(A, { kind: 'dirt', dirt: d, player: true }); return; }
    const ppl = [...this.visitors.filter((v) => !v.leaving && !v.fleeing && !v.hidden), this.other(A)].filter((v) => !(v.act?.opt === 'shower' && v.anchor) && this.hitActor(v, x, y));
    const c = this.cat; if (!c.hidden && Math.abs(x - c.px) < 17 && y > c.py - 26 && y < c.py + 5) ppl.push(c);
    let obj = null, best = 1e9;
    for (const [id, ob] of Object.entries(FURN)) {
      if (ob.item && !this.has(ob.item)) continue;
      const yb = laneY(ob.f, ob.z) - (ob.ty || 0);
      if (ob.f === f && Math.abs(x - ob.x) < ob.w / 2 + 4 && y > yb - ob.h - 6 && y < yb + 7) { const d = Math.abs(x - ob.x) / ob.w + (ob.ty ? -0.5 : 0); if (d < best) { best = d; obj = id; } }
    }
    if (f === 0 && Math.abs(x - 398) < 30 && y < laneY(0, 0) - 52 && y > laneY(0, 0) - 90) obj = 'sofa'; // Fernseher an der Wand
    if (obj) { this.objectMenu(sx, sy, obj, ppl); return; }
    if (ppl.length) { this.socialMenu(sx, sy, ppl[0]); return; }
    if (f === 0 && Math.abs(x - 444) < 10 && y > laneY(0, 0) - 52) { this.toast(this.cfg.vacHint || '🧹 Tippe auf einen Fleck, dann wird er weggesaugt!'); return; }
    const z = y > FY[f] - DZ ? clamp((y - (FY[f] - DZ)) / DZ, 0.5, 1) : 0.72;
    let wx = clamp(x, HX + 10, HX + HW - 10);
    for (const o of [this.other(A), ...this.visitors]) if (!o.moving && !o.anchor && o.f === f && Math.abs(o.x - wx) < 15) wx = clamp(o.x + (A.x < o.x && A.f === f ? -19 : 19), HX + 10, HX + HW - 10);
    this.mark = { x: wx, f, z, t: 0 };
    this.enqueue(A, { kind: 'walk', x: this.mark.x, f, z, run: dbl, player: true }, true);
  }

  // ------------------------------------------------------------------ Bedienoberfläche (HTML über dem Spielfeld)
  buildUi() {
    const el = this.ui = document.createElement('div'); el.id = 'sims-ui';
    el.innerHTML = `<div class="sm-left"><div class="sm-card"><img id="sm-face" alt=""><div class="sm-who"><b id="sm-name"></b><small id="sm-mood"></small></div>
        <div class="sm-needs">${NEEDS.map(([k, ic]) => `<span class="sm-need" data-need="${k}"><em>${ic}</em><i><u></u></i></span>`).join('')}</div></div>
        <button class="sm-quest" data-panel="log"></button></div>
      <div class="sims-top"><span id="sm-clock"></span><span id="sm-money"></span><span class="sm-speed">${['⏸', '▶', '⏩', '⏭'].map((c, i) => `<button data-sp="${i}">${c}</button>`).join('')}</span><button id="sm-zoom">🔍</button><button id="sm-exit">✕</button></div>
      <div class="sims-bottom"><button class="sm-face" data-sim="kim"><img alt=""></button><button class="sm-face" data-sim="him"><img alt=""></button><div id="sm-queue"></div><span class="sm-gap"></span>
        <button data-panel="shop">🛒</button><button data-panel="phone">📱</button><button data-panel="rel">👥</button><button data-panel="skills">⭐</button><button data-panel="log">📖</button></div>
      <div id="sm-pop" class="hidden"></div>
      <div id="sm-dialog" class="hidden"><img id="sm-dface" alt=""><div class="sm-dtext"><b id="sm-dname"></b><p id="sm-dline"></p><div id="sm-dopts"></div></div><span class="sm-dnext">▸</span></div>
      <div id="sm-modal" class="hidden"><div class="panel sm-panel"><div class="sm-head"><h2 id="sm-title"></h2><button class="btn" data-close="1">✕</button></div><div id="sm-body"></div></div></div>`;
    document.body.appendChild(el);
    el.querySelector('[data-sim="kim"] img').src = simFace('kim'); el.querySelector('[data-sim="him"] img').src = simFace('him');
    el.addEventListener('click', (e) => this.uiClick(e));
    this.refreshUi(true);
  }
  $(sel) { return this.ui.querySelector(sel); }
  uiClick(e) {
    const dl = e.target.closest('#sm-dialog');
    if (dl) { const b = e.target.closest('button[data-ans]'); if (b) this.dlgAnswer(+b.dataset.ans); else this.dlgNext(); return; }
    const b = e.target.closest('button, #sm-modal'); if (!b) return;
    if (b.id === 'sm-modal') { if (e.target === b) this.closeModal(); return; }
    sfx('tap', 3);
    const d = b.dataset;
    if (d.close) this.closeModal();
    else if (b.id === 'sm-exit') { this.persist(); this.destroy(); this.o.onExit?.(); return; }
    else if (b.id === 'sm-zoom') { this.cam.follow = true; this.setZoom(this.cam.zoom > 1.05 ? 1 : 1.8); }
    else if (d.sp != null) { this.speed = +d.sp; }
    else if (d.sim) { this.switchSim(d.sim); }
    else if (d.panel) this.openPanel(d.panel);
    else if (d.who != null) { const tg = this.popAlts?.[+d.who]; if (tg) this.socialMenu(...this.popAt, tg); }
    else if (d.opt) { this.closePop(); this.enqueue(this.A, { kind: 'obj', obj: d.obj, opt: d.opt, player: true }); }
    else if (d.soc) { const tg = this.popTarget; this.closePop(); if (tg) this.enqueue(this.A, { kind: 'soc', who: tg, opt: d.soc, player: true }); }
    else if (d.cancel != null) this.cancel(this.A, +d.cancel);
    else if (d.buy) this.buy(d.buy);
    else if (d.paint != null) this.paintWall(+d.paint);
    else if (d.invite) { this.invite(d.invite); this.closeModal(); }
    else if (d.phone) this.phone(d.phone);
    else if (d.arc) { this.sel = d.arc; this.persist(); this.openPanel('log'); }
    else if (d.will) { this.freeWill = !this.freeWill; this.openPanel('skills'); }
    this.refreshUi(true);
  }
  switchSim(id) { if (this.q?.ch.as && this.q.ch.as !== id) { this.toast('In diesem Kapitel steuerst du nur eine Person.'); return; } this.activeId = id; this.cam.follow = true; this.closePop(); this._hud = null; }
  refreshUi(force) {
    if (!this.ui) return;
    const clock = `Tag ${this.day} · ${this.hourStr()} ${this.min >= 20 * 60 || this.min < 6.5 * 60 ? '🌙' : '☀️'}`, money = `💶 ${Math.round(this.money)}`;
    if (clock !== this._clock) { this._clock = clock; this.$('#sm-clock').textContent = clock; }
    if (money !== this._money) { this._money = money; this.$('#sm-money').textContent = money; }
    const A = this.A, md = this.mood(A);
    // Bedürfnisse (einige Male pro Sekunde)
    if (force || this.t - (this._needT || 0) > 0.3) {
      this._needT = this.t;
      if (this._hud !== this.activeId) { this._hud = this.activeId; this.$('#sm-face').src = simFace(A.id); this.$('#sm-name').textContent = this.name(A); }
      const mood = md > 75 ? '😄 Super drauf' : md > 50 ? '🙂 Gut gelaunt' : md > 30 ? '😐 Geht so' : '😩 Mies drauf';
      if (mood !== this._mood) { this._mood = mood; this.$('#sm-mood').textContent = mood; }
      this.ui.querySelectorAll('.sm-need').forEach((n) => { const v = A.needs[n.dataset.need], u = n.querySelector('u'); u.style.width = `${Math.max(4, v)}%`; u.style.background = `hsl(${clamp(v * 1.2, 0, 120)},75%,50%)`; n.classList.toggle('low', v < 20); });
      const qh = this.questHtml(); if (qh !== this._qh) { this._qh = qh; this.$('.sm-quest').innerHTML = qh; }
    }
    const sig = `${this.activeId}|${A.act ? `${A.act.opt || A.act.kind}${Math.floor(10 * this.actFrac(A))}` : ''}|${A.queue.map((q) => q.opt || q.kind).join(',')}|${this.speed}|${this.autoFast}|${this.cam.zoom > 1.05}`;
    if (!force && sig === this._sig) return;
    this._sig = sig;
    this.ui.querySelectorAll('.sm-face').forEach((b) => b.classList.toggle('on', b.dataset.sim === this.activeId));
    this.ui.querySelectorAll('[data-sp]').forEach((b) => b.classList.toggle('on', +b.dataset.sp === (this.autoFast ? 3 : this.speed)));
    this.$('#sm-zoom').classList.toggle('on', this.cam.zoom > 1.05);
    const icon = (q) => (q.kind === 'obj' ? OPT[q.opt].icon : q.kind === 'soc' ? SOC[q.opt].icon : q.kind === 'dirt' ? '🧹' : q.kind === 'spider' ? '🕷️' : '👣');
    const items = [];
    if (A.act) items.push(`<button class="sm-q now" data-cancel="-1" style="--p:${Math.round(this.actFrac(A) * 100)}%">${icon(A.act)}</button>`);
    A.queue.forEach((q, i) => items.push(`<button class="sm-q" data-cancel="${i}">${icon(q)}</button>`));
    this.$('#sm-queue').innerHTML = items.join('') || '<span class="sm-hint">Tippe Möbel, Leute oder den Boden an</span>';
  }
  questHtml() {
    const li = (g, done, c, n) => `<li class="${done ? 'ok' : ''}">${done ? '✓' : '○'} ${esc(this.tpl(g))}${n > 1 ? ` <em>${Math.min(c, n)}/${n}</em>` : ''}</li>`;
    const q = this.q;
    if (q && q.phase !== 'wait') return `<b>${q.arc.icon} ${esc(this.tpl(q.ch.t))}</b>${q.ch.sub ? `<small>${esc(this.tpl(q.ch.sub))}</small>` : ''}<ul>${q.goals.map((g) => li(g.t, g.done, g.c, g.n)).join('')}</ul>`;
    if (this.inc) { const I = INCIDENTS[this.inc.id]; return `<b class="warn">${I[0]} ${esc(this.tpl(I[1]))}</b><ul>${li(I[2], false, this.inc.c, I[4])}</ul>`; }
    if (this.wish) return `<b>⭐ Wunsch</b><ul>${li(`${this.wish.text} (+${this.wish.reward} €)`, false, 0, 1)}</ul>`;
    const next = this.pickArc();
    return `<b>📖 Tagebuch</b><small>${next ? (this.night() ? 'Nachts ist Ruhe – morgen geht es weiter.' : `Gleich geht es weiter: ${esc(this.tpl(next.title))}`) : esc(this.cfg.freeHint || 'Freies Spiel – lebt euer Leben!')}</small>`;
  }
  actFrac(s) { const a = s.act; if (!a) return 0; return a.until ? clamp(s.needs[a.until] / 100, 0, 1) : clamp(a.t / a.dur, 0, 1); }
  closePop() { this.ui && this.$('#sm-pop').classList.add('hidden'); this.popTarget = null; }
  closeModal() { this.$('#sm-modal').classList.add('hidden'); this.modal = null; }
  showPop(sx, sy, title, rows) {
    const p = this.$('#sm-pop'), vs = this.V.scale;
    p.innerHTML = `<div class="sm-pop-title">${esc(title)}</div>${rows.join('')}`;
    p.classList.toggle('wide', rows.length > 4); p.classList.remove('hidden');
    const w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = `${clamp(sx * vs - w / 2, 6, innerWidth - w - 6)}px`; p.style.top = `${clamp(sy * vs - h - 12, 6, innerHeight - h - 6)}px`;
  }
  optVisible(k, id) {
    const w = OPT[k].when; if (!w) return true;
    return { cakeTime: this.goalWants('opt:cake'), fire: !!this.fire, meal: !!this.meal, dishes: this.dishes && !this.meal, cakeLit: this.cake === 2, music: this.music, gifts: this.gifts, nopower: !this.power && !this.goalWants('room:4'),
      lightsoff: this.power && this.goalWants('opt:lightsoff'), pkg: this.pkg, hide: !!this.cat.hidden && HIDEOUTS.includes(id) }[w];
  }
  objectMenu(sx, sy, id, ppl = []) {
    const ob = FURN[id], A = this.A;
    const rows = OBJ_OPTS[id].filter((k) => this.optVisible(k, id)).map((k) => {
      const o = OPT[k], lock = o.req && A.skills[o.req[0]][0] < o.req[1];
      const info = lock ? `🔒 ${SKILLS[o.req[0]][1]} ${o.req[1]}` : o.until ? 'bis ausgeschlafen' : o.cook ? `${o.dur} Min. · ${o.cook.n} Portionen` : `${o.dur} Min.`;
      return `<button data-obj="${id}" data-opt="${k}" ${lock ? 'disabled' : ''}><span>${o.icon}</span><b>${k === 'callcat' ? `${esc(this.catName())} herrufen` : o.label}</b><small>${info}</small></button>`;
    });
    this.popAlts = ppl; this.popAt = [sx, sy];
    ppl.forEach((v, i) => rows.push(`<button data-who="${i}"><span>${v === this.cat ? '🐱' : '💬'}</span><b>${esc(this.whoName(v))}</b><small>ansprechen …</small></button>`));
    if (!rows.length) { this.toast(NOTHING[id] || 'Hier gibt es gerade nichts zu tun.'); return; }
    this.showPop(sx, sy, ob.label, rows);
  }
  socialMenu(sx, sy, tg) {
    const isCat = tg === this.cat, partner = !!tg.id, rel = this.rel[this.relKey(tg)] || 0;
    const opts = Object.entries(SOC).filter(([, o]) => (isCat ? o.cat || o.animal : tg.pet ? o.animal : partner ? !o.cat && !o.animal && !o.guest : !o.partner && !o.cat && !o.animal));
    const rows = opts.map(([k, o]) => { const lock = o.minRel && rel < o.minRel; return `<button data-soc="${k}" ${lock ? 'disabled' : ''}><span>${o.icon}</span><b>${o.label}</b><small>${lock ? '🔒 erst besser kennenlernen' : `${o.dur} Min.`}</small></button>`; });
    this.popTarget = tg;
    this.showPop(sx, sy, `${this.whoName(tg)} · ❤️ ${Math.round(rel)}`, rows);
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
      body.innerHTML = `<div class="sm-row"><span class="sm-ic">🍕</span><span class="sm-tx"><b>Pizza bestellen</b><small>Kommt in einer halben Stunde auf den Esstisch</small></span><button class="btn" data-phone="pizza" ${this.money < 20 ? 'disabled' : ''}>20 €</button></div>
        <div class="sm-row"><span class="sm-ic">🎉</span><span class="sm-tx"><b>Party schmeißen</b><small>${ppl.length >= 3 ? 'Bis zu sechs Leute kommen vorbei – mach Musik an!' : 'Dafür musst du erst mehr Leute kennen'}</small></span><button class="btn" data-phone="party" ${this.money < 80 || ppl.length < 3 ? 'disabled' : ''}>80 €</button></div>
        <h3>Jemanden einladen</h3>${ppl.length ? `<div class="sm-ppl">${ppl.map((f) => `<button class="sm-person" data-invite="${f}"><img src="${faceSrc(f)}" alt=""><span>${esc(this.guestName(f))}</span></button>`).join('')}</div>` : '<p class="hint">Du kennst noch niemanden – warte, bis Besuch klingelt.</p>'}`;
    } else if (kind === 'rel') {
      title.textContent = '👥 Beziehungen';
      const lvl = (v) => (v >= 85 ? 'Beste Freunde' : v >= 60 ? 'Gute Freunde' : v >= 35 ? 'Freunde' : 'Bekannte');
      const rows = [['him', this.rel.partner, (v) => (v >= 60 ? 'Verliebt ❤️' : 'Es kriselt …'), `${this.name(this.sims.kim)} & ${this.name(this.sims.him)}`], ['fips', this.rel.fips, lvl, this.catName()]];
      for (const f of this.known) rows.push([f, this.rel[f] || 0, lvl, this.guestName(f)]);
      body.innerHTML = rows.map(([f, v, fn, nm]) => `<div class="sm-row"><img class="sm-av" src="${faceSrc(f)}" alt=""><span class="sm-tx"><b>${esc(nm)}</b><small>${fn(v)}</small></span>${bar(v)}</div>`).join('');
    } else if (kind === 'skills') {
      title.textContent = '⭐ Fähigkeiten & Job';
      const jobs = (s) => this.cfg.jobs?.[s.id] || DEFAULT_JOB;
      body.innerHTML = this.people.map((s) => `<h3><img class="sm-av" src="${simFace(s.id)}" alt=""> ${esc(this.name(s))} · ${esc(jobs(s)[s.job[0]])} (${PAY[s.job[0]]} € pro Schicht)</h3>`
        + Object.entries(SKILLS).map(([k, [ic, nm]]) => `<div class="sm-row"><span class="sm-ic">${ic}</span><span class="sm-tx"><b>${nm}</b><small>Stufe ${s.skills[k][0]}${s.skills[k][0] >= 5 ? ' (max)' : ''}</small></span>${bar(s.skills[k][1], xpFor(s.skills[k][0]))}</div>`).join('')).join('')
        + `<div class="sm-row"><span class="sm-ic">🧠</span><span class="sm-tx"><b>Freier Wille</b><small>Kümmert sich selbst um dringende Bedürfnisse</small></span><button class="btn" data-will="1">${this.freeWill ? 'An' : 'Aus'}</button></div>`;
    } else if (kind === 'log') {
      title.textContent = '📖 Tagebuch – eure Geschichten';
      const cur = this.q?.arc.id, next = this.pickArc()?.id;
      body.innerHTML = '<p class="hint">Wähle, welche Geschichte als Nächstes weitergeht. Besuch klingelt zwischendurch von allein.</p>' + this.arcList.map((a) => {
        const n = a.chapters.length, c = Math.min(this.arcs[a.id] || 0, n), done = c >= n, open = this.unlocked(a), auto = a.id === 'home' || a.id === 'visits';
        const st = done ? '<span class="sm-ok">✓ geschafft</span>' : !open ? `<span class="sm-lock">🔒 ${a.id === 'home' ? '' : `nach ${a.need} Geschichten`}</span>` : cur === a.id ? '<span class="sm-ok">läuft gerade</span>' : auto ? '<span class="sm-lock">kommt von allein</span>'
          : `<button class="btn ${next === a.id || this.sel === a.id ? 'primary' : ''}" data-arc="${a.id}">${this.sel === a.id || (!this.sel && next === a.id) ? '✓ gewählt' : 'Wählen'}</button>`;
        const chT = !done && open ? this.tpl(a.chapters[c].t) : '';
        return `<div class="sm-row"><span class="sm-ic">${a.icon}</span><span class="sm-tx"><b>${esc(this.tpl(a.title))}</b><small>Kapitel ${c}/${n}${chT ? ` · als Nächstes: ${esc(chT)}` : ''}</small>${bar(c, n)}</span>${st}</div>`;
      }).join('');
    }
    this.$('#sm-modal').classList.remove('hidden');
  }
  buy(id) {
    const it = ITEMS.find((i) => i[0] === id); if (!it || this.has(id) || this.money < it[3]) return;
    this.money -= it[3]; this.items.add(id); sfx('collect'); this.toast(`${it[1]} ${it[2]} gekauft!`); this.emit([`buy:${id}`, 'buy', ...(DECO.includes(id) ? ['buy:deco'] : [])]); this.persist(); this.openPanel('shop');
  }
  paintWall(i) { if (this.money < 20) { sfx('bad'); return; } this.money -= 20; this.walls[i] = (this.walls[i] + 1) % WALLS[i].length; sfx('zip'); this.emit(['buy:paint', 'buy', 'buy:deco']); this.openPanel('shop'); }
  phone(what) {
    if (what === 'pizza' && this.money >= 20) { this.money -= 20; this.orders.push({ kind: 'pizza', at: 30 }); this.toast('🍕 Pizza ist unterwegs!'); this.closeModal(); }
    if (what === 'party' && this.money >= 80) {
      this.money -= 80; const ppl = [...this.known].filter((f) => !this.visitors.some((v) => v.face === f)).sort(() => Math.random() - 0.5).slice(0, 6);
      ppl.forEach((f, i) => this.addVisitor({ face: f }, i, { stay: 240, casual: true })); this.toast('🎉 Die Gäste sind unterwegs – mach Musik an!'); sfx('beep'); this.closeModal(); this.emit(['party', 'invite']);
    }
  }
  invite(f) { const keep = this.q?.ch.as === 'him'; this.addVisitor({ face: f }, this.visitors.length, { stay: keep ? 9999 : 150, casual: true }); this.toast(`📱 ${this.guestName(f)} kommt vorbei!`); sfx('beep'); this.emit(['invite']); }

  // ------------------------------------------------------------------ Dialoge
  speaker(who) {
    if (who === 'narr') return { name: '', src: '', actor: null };
    if (who === 'kim' || who === 'him') return { name: this.name(this.sims[who]), src: simFace(who), actor: this.sims[who] };
    if (who === 'cat') return { name: this.catName(), src: faceSrc('fips'), actor: this.cat.hidden ? null : this.cat };
    const f = this.cast(who) || who; return { name: this.guestName(f), src: faceSrc(f), actor: this.visitors.find((v) => v.face === f) || null };
  }
  say(lines, done) { for (const [who, text] of lines || []) if (text) this.dlg.push({ who, text }); if (done) this.dlg.push({ done }); this.dlgPump(); }
  ask(who, q, answers, cb) { this.dlg.push({ who, text: q, answers, cb }); this.dlgPump(); }
  dlgPump() {
    if (this.dlgCur || !this.ui) return;
    let d = this.dlg.shift();
    while (d && d.done && !d.text) { d.done(); d = this.dlgCur ? null : this.dlg.shift(); }
    const box = this.$('#sm-dialog');
    if (!d) { if (!this.dlgCur) box.classList.add('hidden'); return; }
    const sp = this.speaker(d.who); this.dlgCur = { ...d, actor: sp.actor };
    const img = this.$('#sm-dface'); img.classList.toggle('hidden', !sp.src); if (sp.src) img.src = sp.src;
    this.$('#sm-dname').textContent = sp.name; this.$('#sm-dline').textContent = this.tpl(d.text);
    this.$('#sm-dopts').innerHTML = (d.answers || []).map((a, i) => `<button class="btn" data-ans="${i}">${esc(this.tpl(a.t))}</button>`).join('');
    box.classList.toggle('ask', !!d.answers); box.classList.toggle('narr', d.who === 'narr'); box.classList.remove('hidden'); this.closePop();
    sfx(d.who === 'cat' ? 'meow' : 'tap', 5);
  }
  dlgNext() { if (!this.dlgCur || this.dlgCur.answers) return; this.dlgCur = null; this.dlgPump(); }
  dlgAnswer(i) { const d = this.dlgCur; if (!d?.answers) return; this.dlgCur = null; sfx('collect'); d.cb?.(d.answers[i]); this.dlgPump(); }

  // ------------------------------------------------------------------ Besuch
  addVisitor(w, i, extra = {}) {
    const slot = 470 - (i % 7) * 23, lane = 0.6 + ((i * 3) % 5) * 0.09;
    const v = { ...mkActor(DOOR_X + 20 + i * 14, 0, lane), ...w, slot, arrived: false, wait: rand(20, 60), ...extra };
    v.look = guestLook(w.face, { color: w.color || assets.config.guestColors?.[w.face], male: this.men.has(w.face), oma: w.oma, suit: w.suit });
    v.scale = w.oma ? 0.9 : (this.men.has(w.face) ? 1.02 : 0.95) + (v.seed % 1) * 0.05;
    goTo(v, Math.max(HX + 170, slot), 0, lane); this.visitors.push(v);
    if (!w.pet && w.face) this.known.add(w.face);
    if (i === 0) { sfx('beep'); this.pop(DOOR_X - 12, laneY(0, 0) - 74, '🔔 Ding dong!', '#ffd23f', 11); }
    return v;
  }
  sendHome(v) { if (v.leaving) return; v.leaving = true; v.hidden = false; v.busy = 0; v.react = null; goTo(v, DOOR_X + 46, 0, v.z); }

  // ------------------------------------------------------------------ Handlungsstränge
  arcDone(a) { return (this.arcs[a.id] || 0) >= a.chapters.length; }
  unlocked(a) { if (a.id === 'home') return true; if (!this.arcDone(this.arcList[0])) return false; return !a.need || this.arcList.filter((x) => x.id !== 'home' && x.id !== 'visits' && this.arcDone(x)).length >= a.need; }
  pickArc() {
    const L = this.arcList, home = L[0], visits = L[1];
    if (!this.arcDone(home)) return home;
    const open = L.filter((a) => a !== home && a !== visits && !this.arcDone(a) && this.unlocked(a));
    const sel = open.find((a) => a.id === this.sel) || open[0] || null;
    const mid = sel && (sel.chapters[this.arcs[sel.id] || 0]?.keep); // mitten in einer zusammenhängenden Szene nicht unterbrechen
    if (!this.arcDone(visits) && !mid && (!this.lastVisit || !sel)) return visits;
    return sel;
  }
  goalWants(ev) { return this.q?.phase === 'active' && this.q.goals.some((g) => g.ev === ev && !g.done); }
  startChapter(arc) {
    const ci = this.arcs[arc.id] || 0, ch = arc.chapters[ci];
    const q = this.q = { arc, ci, ch, goals: (ch.goals || []).map((g) => ({ ...g, c: 0, n: g.n || 1, done: false })), phase: 'wait', guests: [], t: 0 };
    if (ch.as && this.activeId !== ch.as) { this.activeId = ch.as; this._hud = null; this.cam.follow = true; }
    for (const g of q.goals) if (this.ownedGoal(g)) { g.done = true; g.c = g.n; }
    const needPpl = Math.max(0, ...q.goals.map((g) => (g.ev === 'invite' ? g.n : g.ev === 'party' ? 3 : 0)));
    if (needPpl) this.ensureKnown(needPpl + this.visitors.length); // sonst ließe sich niemand einladen
    for (const s of [].concat(ch.setup || [])) this.setup(s);
    (ch.guests || []).forEach((w, i) => { const o = typeof w === 'string' ? { face: this.cast(w) } : w; if (o.face && !this.visitors.some((v) => v.face === o.face)) q.guests.push(this.addVisitor(o, i, { story: true })); });
    if (ch.keep) for (const v of this.visitors) { v.story = true; v.stay = 9999; if (!q.guests.includes(v)) q.guests.push(v); }
    if (ch.flee) { const fl = { ...mkActor(DOOR_X - 30, 0, 0.8), face: ch.flee.face, fleeing: true, line: ch.flee.line, hide: ch.flee.hide, run: true }; fl.look = guestLook(fl.face, { male: true, suit: 'track' }); goTo(fl, FURN.shower.x, 1, 0.7, true); this.visitors.push(fl); this.known.add(fl.face); }
    if (ch.music) { this.music = true; playMusic(ch.music); }
    for (const g of q.goals) { const m = /^soc:(\w+)@guest$/.exec(g.ev || ''), min = m && SOC[m[1]]?.minRel; if (min) for (const v of this.visitors) if (v.face && !v.pet) this.rel[v.face] = Math.max(this.rel[v.face] || 0, min); } // nötige Vertrautheit ist da
  }
  /** Kaufziele gelten als erfüllt, wenn der Gegenstand schon im Haus steht */
  ownedGoal(g) { const m = /^buy:(\w+)$/.exec(g.ev || ''); if (!m) return false; return m[1] === 'deco' ? DECO.every((d) => this.has(d)) : ITEMS.some((i) => i[0] === m[1]) && this.has(m[1]); }
  ensureKnown(n) {
    const pool = [...['friend1', 'friend2', 'friend3', 'mom', 'dad'].map((r) => this.cfg.cast?.[r]), ...(assets.config.allGuests || [])].filter((f) => f && f !== 'kim' && faceSrc(f));
    for (const f of pool) { if (this.known.size >= n) break; this.known.add(f); }
  }
  setup(s) {
    const c = this.cat;
    if (s.startsWith('dirt:')) for (let i = 0; i < +s.slice(5); i++) this.addDirt();
    else if (s === 'catHungry') { this.catFood = 0; c.hunger = 0; }
    else if (s === 'catChaos') { this.addDirt('🧦', this.A.x + 18, this.A.f); this.addDirt('🪴', rand(300, 420), 0); c.zoom = 5; }
    else if (s === 'catHide') { c.hidden = pick(HIDEOUTS); c.perch = null; c.anchor = null; }
    else if (s === 'catLaptop') { this.catPerch('laptop'); c.stay = 9999; }
    else if (s === 'gifts') { this.items.add('tree'); this.gifts = true; }
    else if (s === 'nap') { const k = this.sims.kim; this.flags.kimSleeps = true; if (k.act?.opt !== 'sleep') { if (k.act) this.endAct(k, true); k.queue = [{ kind: 'obj', obj: 'bed', opt: 'sleep' }]; } }
    else if (s === 'surprise') {
      this.flags.kimSleeps = false; this.power = false; this.cake = Math.max(this.cake, 1);
      const k = this.sims.kim, h = this.sims.him; if (k.act) this.endAct(k, true); k.queue = [];
      if (h.act) this.endAct(h, true); h.queue = []; goTo(h, 372, 0, 0.9); h.hiding = true;
      this.visitors.forEach((v, i) => { v.hiding = true; v.casual = false; goTo(v, 296 + i * 22, 0, 0.6 + (i % 3) * 0.15); });
    }
  }
  reveal() {
    this.q.revealed = true; this.power = true; this.cake = 2; this.party = 90; this.music = true; playMusic('bday30'); sfx('fanfare');
    for (const v of [...this.visitors, this.sims.him]) { v.hiding = false; v.cheer = 8; }
    for (let i = 0; i < 40; i++) this.parts.push({ e: pick(['🎉', '🎊', '✨', '🎈']), x: rand(HX + 160, HX + 330), y: laneY(0, 0) - rand(40, 90), vx: rand(-30, 30), vy: rand(-40, 30), t: 0, life: rand(1.5, 3), s: rand(9, 15) });
    this.say([[this.visitors[0]?.face || 'him', 'ÜBERRASCHUNG!!! 🎉'], ['him', this.cfg.bdayLine || 'Happy Birthday, mein Schatz!']]);
  }
  /** Ereignis melden: zählt für Ziele, Zwischenfälle und Wünsche */
  emit(tokens, s) {
    const q = this.q;
    if (q?.phase === 'active' && !(q.ch.as && s && s.id !== q.ch.as)) {
      if (tokens.includes('room:4') && q.ch.setup === 'surprise' && !q.revealed) this.reveal();
      for (const g of q.goals) if (!g.done && g.ev && tokens.includes(g.ev)) { g.c++; if (g.c >= g.n) { g.done = true; sfx('collect'); this.pop(this.A.px, this.A.py - 104, '✓ Ziel erreicht', '#3ee6b4', 11); } break; }
      this._qh = null;
    }
    const I = this.inc && INCIDENTS[this.inc.id];
    if (I && tokens.includes(I[3]) && ++this.inc.c >= I[4]) { this.addMoney(30, this.A); this.toast(`${I[0]} Erledigt! (+30 €)`); sfx('fanfare'); this.inc = null; this.incIn = rand(420, 800); }
    const w = this.wish; if (w && tokens.includes(w.ev)) { this.addMoney(w.reward, this.A); this.toast(`⭐ Wunsch erfüllt: ${w.text} (+${w.reward} €)`); sfx('fanfare'); this.wish = null; this.wishIn = 120; }
  }
  cond(st) {
    const m = /^([a-z:]+)(>=|=)?(\d+)?$/i.exec(st); if (!m) return true;
    const [, key, op, num] = m, n = +num, A = this.A;
    const v = key === 'dirt' ? this.dirt.length : key === 'guests' ? this.visitors.filter((x) => x.arrived && !x.leaving).length : key === 'mood' ? this.mood(A) : key === 'music' ? +this.music : key === 'job' ? A.job[0]
      : key.startsWith('skill:') ? Math.max(...this.people.map((s) => s.skills[key.slice(6)][0])) : key.startsWith('rel:') ? this.rel[key.slice(4)] || 0 : key.startsWith('has:') ? +this.has(key.slice(4)) : 0;
    return op === '=' ? v === n : op === '>=' ? v >= n : !!v;
  }
  stepStory(dt, dm) {
    const q = this.q;
    if (!q) {
      if (this.dlgCur) return;
      this.nextIn -= dm;
      if (this.nextIn > 0) return;
      const arc = this.pickArc(), ch = arc && arc.chapters[this.arcs[arc.id] || 0];
      const awake = !this.asleep(this.A), dayOk = this.min > 7.5 * 60 && this.min < 21.5 * 60;
      if (arc && (ch.as === 'him' || ch.keep || (awake && (dayOk || !(ch.guests || []).length && !this.night()))) && this.party <= 0 && !this.inc) this.startChapter(arc);
      else if (!arc && dayOk && awake && !this.inc && this.party <= 0) { // alles erlebt: ab und zu kommt wieder Besuch vorbei
        const v = this.arcList[1], i = (Math.random() * v.chapters.length) | 0; if (!v.chapters[i].partyEnd) { this.arcs.visits = i; this.replay = true; this.startChapter(v); } else this.nextIn = 120;
      } else this.nextIn = 8;
      return;
    }
    q.t += dt;
    if (q.phase === 'wait') { // warten, bis der Besuch im Haus steht
      const g0 = q.guests[0];
      if (!g0 || g0.arrived || q.t > 9) { q.phase = 'intro'; this._qh = null; this.say(q.ch.say, () => { const c = q.ch.choice; if (c?.first) this.ask(c.who, c.q, c.a, (a) => this.choose(a, () => { q.phase = 'active'; })); else q.phase = 'active'; }); }
    } else if (q.phase === 'active') {
      if (Math.floor(q.t * 2) !== Math.floor((q.t - dt) * 2)) { let ch = false; for (const g of q.goals) if (g.st) { const d = this.cond(g.st); if (d !== g.done) { g.done = d; ch = true; } } else if (!g.done && this.ownedGoal(g)) { g.done = true; g.c = g.n; ch = true; } if (ch) this._qh = null; }
      if (q.goals.every((g) => g.done)) {
        q.phase = 'outro'; sfx('fanfare');
        const fin = () => this.say(q.ch.end, () => this.finishChapter());
        const c = q.ch.choice; if (c && !c.first) this.ask(c.who, c.q, c.a, (a) => this.choose(a, fin)); else fin();
      }
    }
  }
  choose(a, then) {
    const fx = a.fx || {}, A = this.A;
    if (fx.money) this.addMoney(fx.money, A);
    for (const k of ['fun', 'energy', 'social']) if (fx[k]) A.needs[k] = clamp(A.needs[k] + fx[k], 0, 100);
    for (const [k, n] of Object.entries(fx.rel || {})) { if (k === 'guests') for (const v of this.visitors) this.rel[v.face] = clamp((this.rel[v.face] || 0) + n, 0, 100); else this.rel[k] = clamp((this.rel[k] || 0) + n, 0, 100); }
    if (a.say) this.say([a.say], then); else then();
  }
  finishChapter() {
    const q = this.q, r = q.ch.reward || {}, A = this.A, arc = q.arc;
    if (r.money) this.addMoney(r.money, A);
    if (r.taler) { const n = this.o.onTaler?.(r.taler) ?? 0; if (n) this.pop(A.px, A.py - 110, `+${n} 🪙`, '#ffd23f', 12); }
    for (const [k, n] of Object.entries(r.rel || {})) this.rel[k] = clamp((this.rel[k] || 0) + n, 0, 100);
    if (r.relGuests) for (const v of q.guests) if (v.face && !v.pet) this.rel[v.face] = clamp((this.rel[v.face] || 0) + r.relGuests, 0, 100);
    if (r.job) for (const s of this.people) if (s.job[0] < 3) { s.job = [s.job[0] + 1, 0]; break; }
    if (r.flag) this.flags[r.flag] = true;
    if (r.fx) for (let i = 0; i < 26; i++) this.parts.push({ e: r.fx === 'hearts' ? pick(['❤️', '💖', '✨']) : pick(['🎉', '🎊', '✨']), x: A.px + rand(-70, 70), y: A.py - rand(30, 100), vx: rand(-20, 20), vy: rand(-50, 10), t: 0, life: rand(1.4, 2.6), s: rand(9, 15) });
    if (q.ch.partyEnd) { this.party = 60; this.music = true; playMusic('bday30'); }
    if (q.ch.setup === 'surprise') { this.cake = 0; this.meal = { icon: '🎂', hunger: 30, fun: 30, portions: 6, t: 0 }; this.party = 120; for (const v of this.visitors) { v.casual = true; v.stay = 200; } }
    if (this.cat.perch === 'laptop') { this.cat.stay = 0; }
    const next = arc.chapters[q.ci + 1];
    if (!next?.keep && q.ch.setup !== 'surprise') for (const v of q.guests) if (!q.ch.partyEnd) v.leaveIn = 4; else { v.casual = true; v.stay = 120; }
    if (this.replay) { this.replay = false; this.arcs.visits = arc.chapters.length; }
    else { this.arcs[arc.id] = q.ci + 1; if (this.arcDone(arc)) { this.toast(arc.id === 'visits' ? (this.cfg.endToast || '🔔 Alle waren zu Besuch!') : `${arc.icon} Geschichte abgeschlossen: ${arc.title}`); if (this.sel === arc.id) this.sel = null; } }
    this.lastVisit = arc.id === 'visits'; this.q = null; this.nextIn = next?.keep ? 2 : rand(35, 60); this._qh = null; this.persist();
  }
  startIncident(id) {
    id ||= pick(['pkg', 'pkg', 'blackout', 'spider', 'leak', 'mischief'].filter((k) => (k !== 'blackout' || this.min > 18 * 60) && (k !== 'spider' || !this.asleep(this.sims.him))));
    if (!id) return;
    this.inc = { id, c: 0, t: 0 }; this._qh = null; sfx(id === 'pkg' ? 'beep' : 'bad');
    if (id === 'fire') { this.fire = { t: 0 }; }
    else if (id === 'blackout') { this.power = false; if (this.music) { this.music = false; playMusic('minuet'); } }
    else if (id === 'spider') { this.spider = { x: rand(336, 420), y: laneY(1, 0) - rand(40, 70) }; }
    else if (id === 'pkg') { this.pkg = true; this.pop(DOOR_X - 12, laneY(0, 0) - 74, '🔔 Ding dong!', '#ffd23f', 11); }
    else if (id === 'leak') { for (let i = 0; i < 3; i++) this.addDirt('💧', rand(290, 420), 1); }
    else if (id === 'mischief') { this.addDirt('🪴', rand(300, 430), 0); this.cat.zoom = 6; this.bubble(this.cat, 'Miau?! (Ich war das nicht.)', 3); }
    const I = INCIDENTS[id]; this.toast(`${I[0]} ${I[1]}`);
  }

  // ------------------------------------------------------------------ Aktionen
  enqueue(s, q, replaceWalk) {
    if (replaceWalk) s.queue = s.queue.filter((x) => x.kind !== 'walk');
    if (q.player) { for (const x of s.queue) if (!x.player && x.going) s.path = []; s.queue = s.queue.filter((x) => x.player); } // eigene Vorhaben machen dem Befehl Platz
    if (s.queue.length >= 4) { this.toast('Die Warteschlange ist voll.'); return; }
    if (s.collapsed > 0) return;
    if (q.player && s.act && (s.act.until || !s.act.player || q.kind === 'walk' && s.act.kind === 'soc')) this.endAct(s, true); // Schlafen/eigene Beschäftigung macht dem Befehl Platz
    s.queue.push(q); s.idle = 0; sfx('tap', 4);
  }
  cancel(s, i) { if (i < 0) { if (s.act) this.endAct(s, true); } else s.queue.splice(i, 1); }
  /** Ziel einer Aktion: Standpunkt, Etage, Laufspur und ggf. Sitz-/Liegeplatz */
  target(s, q) {
    if (q.kind === 'obj') {
      const ob = FURN[q.obj], o = OPT[q.opt], taken = this.people.filter((x) => x !== s && (x.act?.obj === q.obj || x.queue[0]?.obj === q.obj && x.queue[0].going)).map((x) => x.act?.slot ?? x.queue[0].slot);
      let slot = ob.spots.findIndex((_, i) => !taken.includes(i)); if (slot < 0) slot = 0;
      const sp = ob.spots[slot], seat = sp.mode && !o.stand;
      return { x: o.stand && sp.mode ? ob.x + (q.obj === 'sofa' ? 30 : 0) : ob.x + sp.dx, f: ob.f, z: sp.z ?? (seat ? 0.55 : 0.66), slot, sp, seat };
    }
    if (q.kind === 'soc') { const o = SOC[q.opt], w = q.who, side = s.f === w.f && s.x > w.x ? 1 : -1, d = o.far || o.close || (w === this.cat ? 16 : 26); return { x: clamp(w.x + side * d, HX + 10, HX + HW - 10), f: w.f, z: clamp(w.anchor ? 0.75 : w.z + (o.close ? 0.04 : 0), 0.5, 1) }; }
    if (q.kind === 'dirt') return { x: q.dirt.x - 15, f: q.dirt.f, z: q.dirt.z };
    if (q.kind === 'spider') return { x: this.spider ? this.spider.x - 12 : s.x, f: 1, z: 0.6 };
    return { x: q.x, f: q.f, z: q.z ?? 0.7 };
  }
  beginAct(s, q) {
    if (q.kind === 'walk') { this.emit([`room:${roomOf(s.x, s.f)}`], s); return; }
    if (q.kind === 'obj') {
      const ob = FURN[q.obj], o = OPT[q.opt], tg = q.tg;
      if (!this.optVisible(q.opt, q.obj)) return;
      if (s.id === 'kim' && this.spider && ob.f === 1 && roomOf(ob.x, 1) === 1) { s.react = { pose: 'scared', expr: 'shock', t: 2 }; this.bubble(s, 'IHH! Eine SPINNE! 🕷️', 2.2); sfx('bad'); return; }
      if (q.opt === 'work' && this.cat.perch === 'laptop' && this.cat.stay > 100) { this.bubble(this.cat, '(liegt auf der Tastatur)', 2.5); this.toast('🐱 {cat} liegt auf dem Laptop – lock ihn mit dem Laserpointer weg!'); return; }
      const users = this.people.filter((x) => x !== s && x.act?.obj === q.obj);
      if (users.length >= ob.spots.length) { // besetzt: wer von allein dort ist, macht Platz
        const u = q.player && users.find((x) => !x.act.player);
        if (u) { this.endAct(u, true); u.idle = 0; } else { if (q.player) this.pop(s.px, s.py - 90, 'Besetzt!', '#ff9c9c', 11); return; }
      }
      s.act = { ...q, t: 0, dur: o.dur, until: o.until, rate: q.opt === 'sleep' && this.has('boxbed') ? 18 : o.rate, slot: tg.slot, at: true };
      if (tg.seat) { const y0 = laneY(ob.f, ob.z); s.anchor = { x: ob.x + tg.sp.dx, y: tg.sp.mode === 'in' ? y0 - 1 : y0 - tg.sp.h, z: ob.z + 0.012 - tg.slot * 0.002, mode: tg.sp.mode }; s.trans = 0.35; }
      s.dir = tg.sp.dir || 1;
      if (q.obj === 'sofa' && q.opt !== 'search' && tg.slot === 1 && this.users('sofa').length > 1) s.dir = 1;
      if (o.asleep) s.pjOn = true;
      else if (s.pjOn && this.min > 7 * 60 && this.min < 21 * 60 && !['teeth', 'pee', 'coffee', 'shower', 'change', 'snack'].includes(q.opt)) { s.pjOn = false; this.burst(s.px, s.py - 50, 3, '✨'); }
      if (q.obj === 'stereo' && q.opt === 'dance') { if (!this.music && this.power) { this.music = true; sfx('power'); playMusic('bday30'); } if (this.visitors.some((v) => v.arrived && !v.leaving)) this.party = Math.max(this.party, 45); }
    } else if (q.kind === 'soc') {
      const w = q.who, o = SOC[q.opt];
      if (!w || w.gone || w.leaving || w.hidden) return;
      if (w.id && this.asleep(w)) { this.pop(s.px, s.py - 90, 'Pssst – schläft!', '#9fd3ff', 11); return; }
      if (o.sofa) { // Kuscheln: beide gehen zum Sofa
        if (this.users('sofa').length) { for (const u of this.users('sofa')) this.endAct(u, true); }
        const y0 = laneY(0, FURN.sofa.z), sp = FURN.sofa.spots;
        s.act = { ...q, t: 0, dur: o.dur, sofa: true, phase: 0 }; goTo(s, FURN.sofa.x + sp[0].dx, 0, 0.55); if (w.act) this.endAct(w, true); w.queue = []; goTo(w, FURN.sofa.x + sp[1].dx, 0, 0.55); w.busy = 99; s.cud = { y0, sp };
        return;
      }
      if (w.act && w.id) this.endAct(w, true);
      s.act = { ...q, t: 0, dur: o.dur }; w.busy = 2; s.dir = w.px > s.px ? 1 : -1;
      if (w !== this.cat && !w.pet) w.dir = -s.dir;
      if (o.music && !this.music && this.power) { this.music = true; playMusic('bday30'); }
      if (q.opt === 'play') this.cat.laser = { x: this.cat.x, t: 0 };
    } else if (q.kind === 'dirt') { if (!this.dirt.includes(q.dirt)) return; s.act = { ...q, t: 0, dur: 6 }; s.dir = 1; }
    else if (q.kind === 'spider') {
      if (!this.spider) return;
      if (s.id === 'kim') { s.react = { pose: 'scared', expr: 'shock', t: 2.2 }; this.bubble(s, 'Niemals! Das macht {him}!', 2.4); sfx('bad'); return; }
      s.act = { ...q, t: 0, dur: 4 }; s.dir = 1;
    }
  }
  tickAct(s, dm, dt) {
    const a = s.act, N = s.needs;
    if (a.sofa && a.phase === 0) { // Kuscheln: erst hinsetzen, wenn beide am Sofa sind
      const w = a.who, m1 = stepMove(s, dt * this.mvK), m2 = stepMove(w, dt * this.mvK);
      if (m1 && m2) { a.phase = 1; const { y0, sp } = s.cud; s.anchor = { x: FURN.sofa.x + sp[0].dx, y: y0 - sp[0].h, z: FURN.sofa.z + 0.012, mode: 'seat' }; w.anchor = { x: FURN.sofa.x + sp[1].dx, y: y0 - sp[1].h, z: FURN.sofa.z + 0.01, mode: 'seat' }; s.trans = w.trans = 0.35; s.dir = 1; w.dir = -1; }
      else return;
    }
    a.t += dm;
    if (a.kind === 'obj') {
      const o = OPT[a.opt], k = dm / (a.dur || 60);
      if (a.until) { N[a.until] = clamp(N[a.until] + a.rate * dm / 60, 0, this.flags.kimSleeps && s.id === 'kim' ? 60 : 100); }
      else for (const [key, v] of Object.entries(o.gain || {})) N[key] = clamp(N[key] + v * k * (key === 'fun' && a.opt === 'tv' && this.has('bigtv') ? 1.4 : 1), 0, 100);
      if (a.opt === 'shower' && this.has('rain')) N.fun = clamp(N.fun + 14 * k, 0, 100);
      if (a.opt === 'dine' && this.meal) { N.hunger = clamp(N.hunger + this.meal.hunger * k, 0, 100); N.fun = clamp(N.fun + this.meal.fun * k, 0, 100); }
      if (a.opt === 'paint') this.paintP = a.t / a.dur;
      if (a.opt === 'tv' && this.cat.perch === 'sofa') N.fun = clamp(N.fun + 8 * k, 0, 100); // Katze auf dem Sofa = Extra-Gemütlichkeit
    } else if (a.kind === 'soc') {
      const o = SOC[a.opt], w = a.who; w.busy = a.sofa ? 99 : 2;
      if (!a.sofa) { s.dir = w.px > s.px ? 1 : -1; if (w !== this.cat && !w.pet && !w.anchor) w.dir = -s.dir; }
      for (const [key, v] of Object.entries(o.gain || {})) { N[key] = clamp(N[key] + v * dm / a.dur, 0, 100); if (w.needs) w.needs[key] = clamp(w.needs[key] + v * dm / a.dur, 0, 100); }
      // Gegenüber reagiert, Gesprächssymbole wechseln sich ab
      const turn = o.swap ? Math.floor(a.t / 4) % 2 : 0;
      if (o.pose[1] && w !== this.cat && !w.pet) w.react = { pose: turn ? o.pose[0] : o.pose[1], prop: o.prop && o.pose[1] === 'drink' ? o.prop : null, expr: 'happy', t: 0.3 };
      a.turn = turn;
      if (o.topics && Math.floor(a.t / 4) !== Math.floor((a.t - dm) / 4)) a.topic = pick(o.topics);
      if (a.opt === 'play' && this.cat.laser) { const L = this.cat.laser; L.t += dt; L.x = clamp(s.x + s.dir * (40 + Math.sin(L.t * 2.3) * 26 + Math.sin(L.t * 5.1) * 8), HX + 12, HX + HW - 12); }
    }
    if (s.act === a && (a.until ? N[a.until] >= 100 : a.t >= a.dur)) this.endAct(s, false);
  }
  release(s) { if (s.anchor) { s.anchor = null; s.trans = 0.3; } s.prop = null; }
  endAct(s, aborted) {
    const a = s.act; if (!a) return;
    if (this.tech && s.id) this.endTech(false);
    s.act = null; this.release(s);
    const y = s.py - 86;
    if (a.kind === 'soc') { const w = a.who; w.busy = 0; w.react = null; if (a.sofa && w.anchor) { w.anchor = null; w.trans = 0.3; } if (w === this.cat) this.cat.laser = null; }
    if (a.opt === 'paint') this.paintP = 0;
    if (aborted) return;
    if (a.kind === 'obj') {
      const o = OPT[a.opt], ev = [`opt:${a.opt}`, `obj:${a.obj}`];
      if (o.say) this.bubble(s, o.say, 1.6);
      if (o.xp) this.gainXp(s, o.xp[0], o.xp[1]);
      if (o.sell) { this.addMoney(o.sell[0] + o.sell[1] * s.skills.art[0], s); this.bubble(s, 'Bild verkauft! 🖼️', 2); }
      if (o.job) this.payday(s);
      if (o.buff) this.buff[o.buff] = 1440;
      if (o.cook) { // Essen kommt auf den Tisch, alle werden gerufen
        ev.push('cook');
        if (s.skills.cook[0] < 2 && Math.random() < (s === this.A && this.q ? 0 : 0.12) && !this.inc && !this.q) { this.startIncident('fire'); this.bubble(s, 'OH NEIN! 🔥', 2); }
        else { this.meal = { ...o.cook, portions: o.cook.n, t: 0 }; this.dishes = false; this.bubble(s, 'Essen ist fertig! 🍽️', 2.2); for (const p of this.people) if (!this.asleep(p) && !(p.act?.player) && p.queue.length < 3) { if (p !== s && p.act) this.endAct(p, true); p.queue.unshift({ kind: 'obj', obj: 'table', opt: 'dine', player: p === s && a.player }); } }
      }
      if (a.opt === 'dine' && this.meal) { this.meal.portions--; if (this.meal.portions <= 0) { this.meal = null; this.dishes = true; } ev.push('meal'); this.bubble(s, pick(['Lecker! 😋', 'Mmmh!', 'Satt und glücklich.']), 1.6); for (const v of this.visitors) if (v.arrived && !v.leaving && this.meal && this.meal.portions > 2) { this.meal.portions--; this.rel[v.face] = clamp((this.rel[v.face] || 0) + 4, 0, 100); this.burst(v.px, v.py - 80, 2, '😋'); } }
      if (a.opt === 'clear') this.dishes = false;
      if (a.opt === 'cake') { this.cake = 1; this.bubble(s, 'Perfekt. 🎂', 2); }
      if (a.opt === 'blow') { this.cake = 1; this.burst(240, laneY(0, 0.26) - 46, 8, '✨'); sfx('fanfare'); for (const v of [...this.visitors, this.other(s)]) v.cheer = 5; }
      if (a.opt === 'extinguish') { this.fire = null; this.addDirt('⚫', 176, 0); this.burst(170, laneY(0, 0.12) - 50, 8, '💨'); }
      if (a.opt === 'fuse') { this.power = true; sfx('power'); }
      if (a.opt === 'lightsoff') { this.power = false; for (const v of this.visitors) v.hiding = true; }
      if (a.opt === 'musicoff') { this.music = false; this.party = 0; playMusic('minuet'); }
      if (a.opt === 'pkg') { this.pkg = false; const free = DECO.filter((d) => !this.has(d) && d !== 'tree'); if (free.length && Math.random() < 0.4) { const d = pick(free); this.items.add(d); this.toast(`📦 Im Paket: ${ITEMS.find((i) => i[0] === d)[2]}!`); } else this.addMoney(Math.round(rand(40, 90)), s); }
      if (a.opt === 'unwrap') { this.gifts = false; this.burst(478, laneY(0, 0.05) - 20, 10, '🎁'); }
      if (a.opt === 'change') { s.pjOn = !s.pjOn; this.burst(s.px, s.py - 60, 4, '✨'); }
      if (a.opt === 'feed') { this.catFood = 100; }
      if (a.opt === 'callcat') { this.catPerch('scratch'); }
      if (a.opt === 'search') {
        if (this.cat.hidden === a.obj) { const c = this.cat; c.hidden = null; c.x = FURN[a.obj].x + 14; c.f = FURN[a.obj].f; c.z = 0.8; c.zoom = 1.5; sfx('meow'); this.bubble(c, 'MIAU! 🐾', 2); this.burst(c.x, laneY(c.f, 0.8) - 20, 6, '✨'); ev.push('find'); }
        else this.bubble(s, pick(['Hier nicht …', 'Nur eine alte Socke. 🧦', 'Nichts. Nur Staub.', 'Ein Kassenzettel von 2019?', 'Fehlanzeige.']), 2);
      }
      sfx(a.obj === 'bar' ? 'wine' : 'collect');
      this.emit(ev, s);
    } else if (a.kind === 'dirt') { this.dirt = this.dirt.filter((d) => d !== a.dirt); this.pop(s.px + 14, y + 50, '✨', '#fff', 14); sfx('zip'); this.emit(['clean'], s); }
    else if (a.kind === 'spider') { this.spider = null; this.burst(s.px + 10, s.py - 40, 4, '✨'); const k = this.sims.kim; this.bubble(k, 'Mein Held! 😍', 2.4); this.rel.partner = clamp(this.rel.partner + 6, 0, 100); this.emit(['spider'], s); }
    else if (a.kind === 'soc') {
      const o = SOC[a.opt], w = a.who, key = this.relKey(w), ok = !o.chance || Math.random() < o.chance + s.skills.cha[0] * 0.08;
      this.rel[key] = clamp((this.rel[key] || 0) + (ok ? o.rel : o.fail), 0, 100);
      if (ok) { this.burst((s.px + w.px) / 2, y + 22, o.partner ? 7 : 4, w === this.cat ? '🐾' : o.partner ? '❤️' : a.opt === 'joke' ? '😂' : '💬'); sfx(w === this.cat ? 'meow' : 'heart'); if (a.opt === 'joke' && w !== this.cat) w.react = { pose: 'laugh', expr: 'happy', t: 1.6 }; }
      else { w.react = { pose: 'listen', expr: 'normal', t: 1.5 }; this.bubble(w, '… 😐', 1.6); sfx('bad'); }
      if (a.opt === 'bye' && !w.id) this.sendHome(w);
      if (a.opt === 'play' && this.cat.perch === 'laptop') { this.cat.stay = 0; this.cat.perch = null; this.cat.anchor = null; }
      if (o.xp) this.gainXp(s, 'cha', o.xp);
      const kind = w === this.cat ? 'cat' : w.id ? 'partner' : 'guest';
      this.emit([`soc:${a.opt}`, `soc:${a.opt}@${kind}`, `soc@${kind}`, 'soc'], s);
    }
  }
  gainXp(s, k, n) {
    const sk = s.skills[k]; if (sk[0] >= 5) return;
    sk[1] += n * (0.7 + this.mood(s) / 160);
    if (sk[1] >= xpFor(sk[0])) { sk[1] -= xpFor(sk[0]); sk[0]++; sfx('fanfare'); this.toast(`⭐ ${this.name(s)}: ${SKILLS[k][1]} Stufe ${sk[0]}!`); this.burst(s.px, s.py - 80, 6, '⭐'); }
  }
  payday(s) {
    this.addMoney(Math.round(PAY[s.job[0]] * (0.7 + this.mood(s) / 200) + s.skills.art[0] * 6), s); s.job[1]++;
    if (s.job[0] < 3 && s.job[1] >= JOB_XP[s.job[0]]) { s.job = [s.job[0] + 1, 0]; sfx('fanfare'); this.toast(`🎉 Beförderung! ${this.name(s)}: ${(this.cfg.jobs?.[s.id] || DEFAULT_JOB)[s.job[0]]}`); }
  }
  /** Freier Wille: dringende Bedürfnisse zuerst; wer gerade nicht gesteuert wird, lebt selbstständig */
  autonomy(s) {
    const N = s.needs, free = (o) => (!FURN[o].item || this.has(FURN[o].item)) && this.people.filter((x) => x.act?.obj === o).length < FURN[o].spots.length;
    const q = (obj, opt) => { if (free(obj) && this.optVisible(opt, obj)) s.queue.push({ kind: 'obj', obj, opt }); };
    if (s.hiding) return null;
    if (N.bladder < 30) return q('toilet', 'pee');
    if (N.energy < 22 || (this.night() && N.energy < 70)) return q('bed', 'sleep');
    if (N.hunger < 32) return this.meal ? q('table', 'dine') : s.skills.cook[0] >= 2 && N.hunger < 18 ? q('stove', 'gulasch') : Math.random() < 0.6 ? q('stove', 'pasta') : q('fridge', 'snack');
    if (N.hygiene < 28) return q('shower', 'shower');
    if (N.fun < 28) return Math.random() < 0.6 ? q('sofa', 'tv') : q('shelf', 'read');
    if (N.social < 25) { const o = this.other(s); if (!this.asleep(o) && !o.act?.player) return s.queue.push({ kind: 'soc', who: o, opt: pick(['chat', 'kiss', 'hug']) }); }
    if (s === this.A) return null;
    if (this.catFood < 20) return q('bowl', 'feed');
    if (this.dishes) return q('table', 'clear');
    if (this.dirt.length > 2 && Math.random() < 0.5) return s.queue.push({ kind: 'dirt', dirt: this.dirt[0] });
    if (this.music && Math.random() < 0.5) return q('stereo', 'dance');
    const opts = [['sofa', 'tv'], ['sofa', 'mag'], ['shelf', 'read'], ['bar', 'wine'], ['desk', 'sketch'], ['desk', 'surf'], ['sink', 'teeth'], ['coffee', 'coffee'], ['yoga', 'yoga'], ['easel', 'paint'], ['sink', 'mirror']];
    if (this.min > 9 * 60 && this.min < 17 * 60) opts.push(['desk', 'work'], ['desk', 'work'], ['desk', 'work']);
    if (Math.random() < 0.15) { const cat = this.cat; if (!cat.hidden && !cat.perch) return s.queue.push({ kind: 'soc', who: cat, opt: 'pet' }); }
    const [obj, opt] = pick(opts); return q(obj, opt);
  }

  // ------------------------------------------------------------------ Katze
  catPerch(id) { const c = this.cat, p = PERCH[id]; if (!p) return; c.goal = id; c.hidden = null; c.anchor = null; c.perch = null; goTo(c, p[0] - 12, p[1], 0.6, true); c.mode = 'walk'; }
  stepCat(dt, dm) {
    const c = this.cat, mdt = dt * this.mvK;
    this.catFood = clamp(this.catFood - 9 * dm / 60, 0, 100); c.hunger = clamp(c.hunger - 6 * dm / 60, 0, 100);
    if (c.hidden) { if (Math.floor(this.t / 7) !== Math.floor((this.t - dt) / 7)) { const ob = FURN[c.hidden]; this.pop(ob.x, laneY(ob.f, ob.z) - ob.h - 4, 'miau?', '#ffd9a0', 9); sfx('meow'); } return; }
    if (c.busy > 0) { c.busy -= dt; c.moving = false; c.mode = 'sit'; if (c.laser) this.catChase(dt); return; }
    if (c.perch) { // sitzt/schläft auf einem Lieblingsplatz
      c.stay -= dm; c.moving = false; c.mode = c.perch === 'bed' || c.stay > 30 && c.perch !== 'laptop' ? 'sleep' : 'sit';
      if (c.stay <= 0 || (c.perch === 'scratch' && !this.has('scratch'))) { const p = PERCH[c.perch]; c.perch = null; c.anchor = null; c.x = p[0] - 10; c.f = p[1]; c.z = 0.7; c.wait = 1; }
      return;
    }
    const arrived = stepMove(c, mdt * (c.zoom > 0 ? 2.2 : 1));
    if (c.zoom > 0) { c.zoom -= dt; c.run = true; if (arrived) goTo(c, rand(HX + 20, HX + HW - 30), c.f, rand(0.55, 1), true); c.mode = 'walk'; return; }
    if (!arrived) { c.mode = 'walk'; return; }
    if (c.goal) { const id = c.goal, p = PERCH[id]; c.goal = null; if (id === 'bowl') { if (this.catFood > 5) { c.eat = 4; c.hunger = 100; this.burst(c.x, laneY(0, 0.4) - 20, 4); sfx('meow'); } } else if (p) { c.perch = id; c.anchor = { x: p[0], y: laneY(p[1], p[3]) - p[2], z: p[3] }; c.x = p[0]; c.f = p[1]; c.stay = id === 'laptop' ? c.stay || 9999 : rand(60, 200); c.dir = id === 'laptop' ? -1 : 1; } }
    c.mode = 'sit'; if (c.eat > 0) { c.eat -= dt; return; }
    if ((c.wait -= mdt) > 0) return;
    c.wait = rand(3, 8); c.run = false;
    if (c.hunger < 40 && this.catFood > 5) { c.goal = 'bowl'; goTo(c, FURN.bowl.x - 14, 0, 0.5); c.dir = 1; return; }
    if (c.hunger < 15 && !this.asleep(this.A)) { goTo(c, this.A.x - 16, this.A.f, clamp(this.A.z + 0.1, 0.5, 1)); if (Math.random() < 0.5) { this.bubble(c, 'Miau!! 🥺 (Napf leer)', 2.2); sfx('meow'); } return; }
    const r = Math.random(), bedOk = this.flags.catBed && this.night();
    if (bedOk || r < 0.3) { const spots = ['sofa', ...(this.has('scratch') ? ['scratch', 'scratch'] : []), ...(bedOk ? ['bed', 'bed', 'bed'] : [])].filter((id) => id !== 'sofa' || this.users('sofa').length < 2); if (spots.length) return this.catPerch(pick(spots)); }
    if (r > 0.92) { c.zoom = 3; return; }
    goTo(c, rand(HX + 20, HX + HW - 40), Math.random() < 0.78 ? c.f : 1 - c.f, rand(0.55, 1));
  }
  catChase(dt) { const c = this.cat, L = c.laser, dx = L.x - c.x; if (Math.abs(dx) > 5) { c.dir = dx > 0 ? 1 : -1; c.x += c.dir * Math.min(Math.abs(dx), 150 * dt * this.mvK); c.ph += dt * 26; c.mode = 'walk'; } else { c.mode = 'sit'; c.pounce = (c.pounce || 0) + dt; } }

  // ------------------------------------------------------------------ Easteregg: beide machen gleichzeitig einen Powernap
  stepTech(ds, dm) {
    const [k, h] = this.people, nap = (s) => s.act?.opt === 'powernap' && s.act.at && s.anchor;
    if (this.techCd > 0) this.techCd -= dm;
    const T = this.tech;
    if (!T) {
      for (const s of this.people) if (nap(s) && this.other(s).queue.some((q) => q.opt === 'powernap')) s.act.t = Math.min(s.act.t, s.act.dur - 4); // warten, bis der andere auch da ist
      if (nap(k) && nap(h) && this.techCd <= 0 && !(k.trans > 0) && !(h.trans > 0)) this.startTech();
      return;
    }
    if (!nap(k) || !nap(h)) { this.endTech(false); return; }
    const bed = FURN.bed, y0 = laneY(bed.f, bed.z);
    T.t += ds; k.act.t = h.act.t = 2;
    if ((T.next -= ds) <= 0) { // Stellungswechsel
      T.next = rand(1.1, 1.6); T.n++; T.flip = !T.flip;
      if (T.n > TECH_POS.length) { this.endTech(true); return; }
      const cfg = TECH_POS[T.n - 1];
      [k, h].forEach((s, i) => { const [pose, dx, up, dir] = cfg[T.flip ? 1 - i : i]; s.tp = pose; s.anchor.x = bed.x + dx; s.anchor.y = y0 - up; s.dir = dir; s.trans = 0.28; });
      if (T.n > 1) this.pop(bed.x + rand(-20, 20), y0 - 84, pick(['Stellungswechsel! 🔄', 'Und Wechsel! 🔄', 'Andersrum! 🙃', 'Hoppla! 😅', 'Huiii! 🎢']), '#ff9fcd', 9);
      sfx('heart');
    }
    if ((T.cloth -= ds) <= 0) { // Wäsche fliegt durchs Zimmer
      T.cloth = rand(0.28, 0.5); const d = Math.random() < 0.5 ? -1 : 1;
      this.parts.push({ e: T.c < TECH_WEAR.length ? TECH_WEAR[T.c] : pick(TECH_WEAR), x: bed.x + rand(-18, 18), y: y0 - 34, vx: d * rand(25, 75), vy: -rand(70, 115), g: 190, r: d * rand(4, 9), t: 0, life: 1.7, s: rand(11, 14) }); T.c++;
      if (T.c % 2) sfx('zip');
    }
    if (Math.random() < ds * 5) this.parts.push({ e: pick(['❤️', '💕', '✨', '💋']), x: bed.x + rand(-40, 40), y: y0 - rand(30, 60), vx: rand(-8, 8), vy: -rand(18, 36), t: 0, life: rand(1, 1.6), s: rand(7, 11) });
  }
  startTech() {
    const c = this.cat;
    this.tech = { t: 0, next: 0.7, cloth: 0.25, n: 0, c: 0, flip: Math.random() < 0.5 };
    for (const s of this.people) { s.queue = s.queue.filter((q) => q.player && q.opt !== 'powernap'); s.act.t = 0; s.react = null; s.pjOn = false; }
    this.closePop(); sfx('heart');
    this.toast(this.flags.techtel ? '💕 Techtelmechtel!' : '🥚 Easteregg entdeckt: Techtelmechtel! 💕');
    if (c.perch === 'bed' || (c.f === 1 && c.x < HX + RW && !c.hidden)) { c.perch = null; c.anchor = null; c.goal = null; c.x = Math.max(c.x, PERCH.bed[0] + 24); c.f = 1; c.z = 0.85; c.zoom = 3.5; this.bubble(c, '🙀', 2); sfx('meow'); }
    const v = this.visitors.find((x) => x.arrived && !x.leaving && !x.pet); if (v) { this.bubble(v, '😳 Ähm … wir hören nichts!', 3); v.react = { pose: 'scared', expr: 'shock', t: 2.5 }; }
  }
  endTech(ok) {
    const T = this.tech; if (!T) return; this.tech = null; this.techCd = 180;
    const bed = FURN.bed, y0 = laneY(bed.f, bed.z);
    this.people.forEach((s, i) => { s.tp = null; s.dir = 1; if (s.anchor && s.act?.obj === 'bed') { const sp = bed.spots[s.act.slot ?? i] || bed.spots[0]; s.anchor.x = bed.x + sp.dx; s.anchor.y = y0 - sp.h; s.trans = 0.3; s.act.t = Math.max(0, s.act.dur - 8); s.pjOn = true; } });
    if (!ok) { this.bubble(this.sims.him, 'Och menno! 🙄', 2.2); return; }
    for (const s of this.people) { const N = s.needs; N.fun = clamp(N.fun + 40, 0, 100); N.social = clamp(N.social + 50, 0, 100); N.hygiene = clamp(N.hygiene - 12, 0, 100); N.energy = clamp(N.energy - 6, 0, 100); }
    this.rel.partner = clamp(this.rel.partner + 12, 0, 100);
    this.burst(bed.x, y0 - 40, 14, '❤️'); sfx('fanfare');
    this.bubble(this.sims.kim, pick(['😇', 'Powernap. Ganz klar. 😇', 'Hach. 🥰']), 2.6);
    this.addDirt('🧦', bed.x + 62, 1); this.addDirt('👙', bed.x - 22, 1); // jemand muss das wieder aufräumen
    if (!this.flags.techtel) { const n = this.o.onTaler?.(10) ?? 0; if (n) this.pop(bed.x, y0 - 70, `+${n} 🪙`, '#ffd23f', 12); }
    this.flags.techtel = (this.flags.techtel || 0) + 1; this.emit(['techtel']); this.persist();
  }
  /** Bildbereich (Weltkoordinaten) grob verpixeln */
  mosaic(g, x0, y0, x1, y1, cell) {
    const m = g.getTransform(), cv = g.canvas;
    const sx = Math.max(0, Math.floor(m.a * x0 + m.e)), sy = Math.max(0, Math.floor(m.d * y0 + m.f));
    const sw = Math.min(cv.width, Math.ceil(m.a * x1 + m.e)) - sx, sh = Math.min(cv.height, Math.ceil(m.d * y1 + m.f)) - sy;
    if (sw < 4 || sh < 4) return;
    const c = Math.max(4, cell * m.a), tw = Math.max(1, Math.round(sw / c)), th = Math.max(1, Math.round(sh / c));
    const off = this._mos || (this._mos = document.createElement('canvas')); off.width = tw; off.height = th;
    off.getContext('2d').drawImage(cv, sx, sy, sw, sh, 0, 0, tw, th);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(off, 0, 0, tw, th, sx, sy, sw, sh); g.restore();
  }
  drawTechBanner(g, t) {
    const x = FURN.bed.x, y = laneY(FURN.bed.f, FURN.bed.z) - 88 + Math.sin(t * 6) * 1.5, k = 1 + Math.sin(t * 9) * 0.04;
    g.save(); g.translate(x, y); g.scale(k, k); g.rotate(Math.sin(t * 4) * 0.03);
    g.font = '900 12px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 3.5; g.strokeStyle = '#5a0f3c'; g.strokeText('Techtelmechtel', 0, 0); g.fillStyle = '#ff7ac0'; g.fillText('Techtelmechtel', 0, 0);
    g.restore(); emoji(g, '💕', x - 54, y - 4, 10, Math.sin(t * 5) * 0.2); emoji(g, '💕', x + 54, y - 4, 10, -Math.sin(t * 5) * 0.2);
  }

  // ------------------------------------------------------------------ Update
  update(dt, V) {
    this.layout(V); this.t += dt;
    const sims = this.people, talking = !!this.dlgCur;
    this.autoFast = sims.every((s) => s.act?.opt === 'sleep' && s.anchor) && this.speed > 0 && !this.q && !this.inc;
    const sp = this.modal || talking ? 0 : this.tech ? Math.min(1, SPEEDS[this.speed]) : this.autoFast ? 8 : SPEEDS[this.speed];
    const dm = dt * MIN_PER_SEC * sp; this.mvK = Math.min(sp, 3); const mdt = dt * this.mvK;
    this.min += dm;
    if (this.min >= 1440) { this.min -= 1440; this.day++; this.persist(); }
    for (const k of Object.keys(this.buff)) if ((this.buff[k] -= dm) <= 0) delete this.buff[k];
    for (const s of sims) {
      const N = s.needs, sleeping = this.asleep(s);
      for (const [k, , rate] of NEEDS) {
        if (s.act?.until === k) continue;
        let mul = sleeping ? (k === 'fun' || k === 'social' || k === 'energy' ? 0 : 0.5) : k === 'fun' ? 1 - this.comfort() * 0.06 : 1;
        if (k === 'energy' && this.flags.fit) mul *= 0.8; if (k === 'hygiene' && this.buff.fresh) mul *= 0.7;
        N[k] = clamp(N[k] - rate * mul * dm / 60, 0, 100);
      }
      if (s.react && (s.react.t -= dt) <= 0) s.react = null;
      if (s.cheer > 0) s.cheer -= dt;
      if (s.collapsed > 0) { s.collapsed -= dm; N.energy = clamp(N.energy + 14 * dm / 60, 0, 100); continue; }
      if (N.bladder <= 0 && s.act?.opt !== 'pee') { N.bladder = 70; N.hygiene = clamp(N.hygiene - 45, 0, 100); N.fun = clamp(N.fun - 15, 0, 100); this.addDirt('💦', s.x, s.f); this.bubble(s, 'Ups … 🙈', 2); sfx('bad'); }
      if (N.energy <= 0 && !sleeping) { if (s.act) this.endAct(s, true); s.queue = []; s.collapsed = 120; this.bubble(s, 'Zzz …', 3); sfx('sad'); continue; }
      if (s.act) { this.tickAct(s, dm, dt); continue; }
      if (s.busy > 0) { s.busy -= dt; if (s.busy < 50) s.moving = false; if (s.busy > 50) stepMove(s, mdt); continue; } // jemand redet gerade mit mir
      if (s.hiding) { stepMove(s, mdt); continue; }
      const q0 = s.queue[0];
      if (q0) {
        if (!q0.going) { const tg = this.target(s, q0); q0.tg = tg; q0.slot = tg.slot; goTo(s, tg.x, tg.f, tg.z, q0.run); q0.going = true; q0.tx = tg.x; q0.tf = tg.f; }
        if (q0.kind === 'soc' && q0.who) { const tg = this.target(s, q0); if (Math.abs(tg.x - q0.tx) > 26 || tg.f !== q0.tf) { goTo(s, tg.x, tg.f, tg.z); q0.tx = tg.x; q0.tf = tg.f; } if (q0.who.f === s.f && Math.abs(q0.who.x - s.x) < 80) q0.who.busy = Math.max(q0.who.busy || 0, 1); }
        if (q0.run) s.run = true;
        if (stepMove(s, mdt)) { s.queue.shift(); this.beginAct(s, q0); }
        const r = roomOf(s.x, s.f); if (r !== s.room) { s.room = r; if (s === this.A) this.emit([`room:${r}`], s); }
      } else {
        stepMove(s, mdt); s.idle += dm;
        if (s.pjOn && !this.night() && s.idle > 5 && !sleeping && this.min > 7 * 60 && this.min < 20 * 60) s.pjOn = false; // morgens wieder umziehen
        if (s === this.A ? (this.freeWill && s.idle > 30 && !this.q?.ch.as) : s.idle > (s.nextIdle ||= rand(8, 30))) { s.idle = 0; s.nextIdle = 0; this.autonomy(s); }
        if ((s.fidT -= dt) <= 0) { s.fidT = rand(6, 13); s.react = { pose: pick(N.energy < 30 ? ['yawn'] : ['phone', 'listen', 'yawn', 'wave']), prop: null, expr: null, t: 2.2, fid: true }; if (s.react.pose === 'phone') s.react.prop = 'phone'; if (s.react.pose === 'wave') s.react = null; }
      }
    }
    this.stepCat(dt, dm);
    this.stepTech(dm / MIN_PER_SEC, dm);
    // Besuch
    const guests = this.visitors;
    for (const v of guests) {
      if (v.react && (v.react.t -= dt) <= 0) v.react = null;
      if (v.cheer > 0) v.cheer -= dt;
      if (v.leaveIn > 0 && (v.leaveIn -= dt) <= 0) this.sendHome(v);
      if (v.busy > 0 && !v.leaving) { v.busy -= dt; if (v.busy < 50) { v.moving = false; continue; } }
      const arr = stepMove(v, mdt);
      if (arr && !v.arrived) { v.arrived = true; if (v.fleeing) { v.gone = true; this.pop(FURN.shower.x, laneY(1, 0) - 90, this.tpl(v.hide || '🙈 versteckt sich in der Dusche'), '#fff', 9); sfx('zip'); } else if (!v.hiding) v.react = { pose: 'wave', expr: 'happy', t: 1.6 }; }
      if (arr && v.leaving) v.gone = true;
      if (v.fleeing && v.line && !v.said) { v.said = true; this.bubble(v, v.line, 3); }
      if (v.casual && v.arrived && !v.leaving && !v.hiding) {
        v.stay -= dm;
        if ((v.wait -= dm) <= 0 && arr) { v.wait = rand(25, 70); const o = guests.find((g) => g !== v && g.arrived && !g.leaving && !g.busy && Math.abs(g.x - v.x) < 120 && g.f === 0);
          if (o && Math.random() < 0.5) { goTo(v, o.x - 22, 0, o.z); v.talkTo = o; v.talkT = rand(5, 9); } else { v.talkTo = null; goTo(v, pick([300, 356, 392, 228, 455, 270]) + rand(-8, 8), 0, rand(0.55, 1)); } }
        if (v.talkTo && arr) { v.talkT -= dt; v.dir = v.talkTo.x > v.x ? 1 : -1; if (v.talkT <= 0 || v.talkTo.leaving) v.talkTo = null; }
        if (v.stay <= 0 || (this.party <= 0 && (this.night() || sims.every((x) => this.asleep(x))))) { this.sendHome(v); this.bubble(v, 'Tschüss! 👋', 1.6); }
      }
    }
    this.visitors = guests.filter((v) => !v.gone);
    // Bestellungen, Essen, Feuer
    for (const o of this.orders) { o.at -= dm; if (o.at <= 0 && !o.done) { o.done = true; sfx('beep'); this.pop(DOOR_X - 12, laneY(0, 0) - 74, '🍕 Pizza ist da!', '#ffd23f', 11); this.meal = { icon: '🍕', hunger: 70, fun: 12, portions: 2, t: 0 }; this.dishes = false; for (const p of sims) if (!this.asleep(p) && p.queue.length < 3) p.queue.push({ kind: 'obj', obj: 'table', opt: 'dine', player: p === this.A }); } }
    this.orders = this.orders.filter((o) => !o.done);
    if (this.meal && (this.meal.t += dm) > 360) { this.meal = null; this.dishes = true; }
    if (this.fire && (this.fire.t += dm) > 50) { this.fire = null; this.addDirt('⚫', 172, 0); this.addDirt('⚫', 190, 0); for (const s of sims) s.needs.fun = clamp(s.needs.fun - 15, 0, 100); if (this.inc?.id === 'fire') { this.inc = null; this.incIn = 500; } this.toast('🔥 Ausgebrannt … das Essen ist hin.'); }
    // Geschichten, Zwischenfälle, Wünsche
    this.stepStory(dt, dm);
    if (!this.q && !this.inc && this.arcDone(this.arcList[0]) && !this.night() && (this.incIn -= dm) <= 0 && !this.asleep(this.A)) this.startIncident();
    if (!this.q && !this.inc && !this.wish && this.arcDone(this.arcList[0]) && (this.wishIn -= dm) <= 0) { const w = pick(WISHES.filter((x) => !x[3] || this.has(x[3]))); this.wish = { text: this.tpl(w[0]), ev: w[1], reward: w[2] }; this._qh = null; }
    // Musik & Party
    if (this.party > 0) {
      this.party -= dm; if (Math.random() < dt * 10) this.parts.push({ e: pick(['🎉', '🎊', '✨']), x: rand(HX + 160, HX + 330), y: FY[1] + 14, vx: rand(-10, 10), vy: rand(30, 70), t: 0, life: 2.4, s: rand(8, 12) });
      for (const s of sims) { s.needs.fun = clamp(s.needs.fun + 30 * dm / 60, 0, 100); s.needs.social = clamp(s.needs.social + 30 * dm / 60, 0, 100); }
    }
    if (this.music && (!this.power || (this.party <= 0 && !this.users('stereo').length && !sims.some((s) => s.act?.opt === 'slow') && !this.q?.ch.music))) { this.music = false; playMusic('minuet'); }
    if (dm > 0 && Math.floor(this.min / 210) !== Math.floor((this.min - dm) / 210) && !this.q) this.addDirt();
    // Figuren: Zeichenposition, Pose, Mimik
    for (const a of [...sims, ...this.visitors]) this.pose(a, dt);
    const c = this.cat; this.place(c, dt);
    if (this.mark && (this.mark.t += dt) > 1.2) this.mark = null;
    for (const b of this.bubbles) b.t += dt; this.bubbles = this.bubbles.filter((b) => b.t < b.dur);
    for (const p of this.pops) { p.t += dt; p.y -= 14 * dt; } this.pops = this.pops.filter((p) => p.t < 1.8);
    for (const p of this.parts) { p.t += dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.parts = this.parts.filter((p) => p.t < p.life);
    if (Math.floor(this.t / 20) !== Math.floor((this.t - dt) / 20)) this.persist();
    this.stepCam(dt); this.refreshUi(false);
  }
  place(a, dt) {
    const ty = a.climb ? a.cy : laneY(a.f, a.z), tx = a.anchor ? a.anchor.x : a.x, tyy = a.anchor ? a.anchor.y : ty;
    if (a.trans > 0) { a.trans -= dt; const k = 1 - Math.exp(-dt * 14); a.px += (tx - a.px) * k; a.py += (tyy - a.py) * k; } else { a.px = tx; a.py = tyy; }
  }
  /** Pose, Gegenstand und Gesichtsausdruck aus dem, was die Figur gerade tut */
  pose(a, dt) {
    this.place(a, dt);
    a.nude = a.act?.opt === 'shower' && !!a.anchor; // geduscht wird ohne Klamotten
    if (this.tech && a.tp) { a.pose = a.tp; a.prop = null; a.expr = 'happy'; a.pj = false; stepRig(a, dt, this.t); return; }
    const act = a.act, md = a.needs ? this.mood(a) : 70;
    let pose = 'stand', prop = null, expr = a.needs ? (md < 30 ? 'sad' : md > 65 ? 'happy' : 'normal') : 'happy';
    if (a.collapsed > 0) { pose = 'collapse'; expr = 'sad'; }
    else if (a.climb) pose = 'climb';
    else if (a.moving) pose = a.run || a.fleeing ? 'run' : 'walk';
    else if (act?.kind === 'obj') {
      const o = OPT[act.opt], fr = this.actFrac(a);
      if (Array.isArray(o.pose)) { const st = o.pose.find((p) => fr <= p[1]) || o.pose.at(-1); pose = st[0]; prop = st[2] || null; } else { pose = o.pose || 'stand'; prop = o.prop || null; }
      if (o.asleep && !a.anchor) pose = 'stand';
      if (pose === 'dance' || act.opt === 'tv') expr = 'happy';
    } else if (act?.kind === 'soc') { const o = SOC[act.opt]; pose = act.sofa && !a.anchor ? 'walk' : act.turn ? o.pose[1] || o.pose[0] : o.pose[0]; prop = o.prop || null; expr = 'happy'; }
    else if (act?.kind === 'dirt') pose = 'vacuum';
    else if (act?.kind === 'spider') pose = 'crouch';
    else if (a.anchor && a.busy > 50) { pose = 'sitCuddle'; expr = 'happy'; }
    else if (a.hiding) { pose = 'hide'; }
    else if (a.react) { pose = a.react.pose; prop = a.react.prop || null; if (a.react.expr) expr = a.react.expr; }
    else if (a.cheer > 0) { pose = 'cheer'; expr = 'happy'; }
    else if (a.talkTo && !a.moving) pose = Math.floor(this.t / 3 + a.seed) % 2 ? 'talk' : 'listen';
    else if (this.party > 0 && this.music && !a.fleeing && (a.arrived || a.needs)) { pose = 'dance'; expr = 'happy'; }
    else if (a.needs?.bladder < 14) pose = 'urgent';
    else if (a.needs && md < 25) pose = 'sad';
    a.pose = pose; a.prop = prop; a.expr = a.look.face === 'her' && expr === 'happy' && pose === 'dance' ? 'party' : expr; a.pj = !!a.pjOn;
    stepRig(a, dt * Math.max(1, Math.min(this.mvK || 1, 2)), this.t);
  }

  // ------------------------------------------------------------------ Zeichnen
  draw(g, V) {
    this.layout(V); if (!this.cam.init) this.stepCam(0.016);
    const t = this.t, sims = this.people;
    const day = drawSky(g, V, this.min, t), nightK = 1 - day;
    g.save(); g.translate(this.scx, this.scy); g.scale(this.k, this.k); g.translate(-this.cam.x, -this.cam.y);
    const used = {}; for (const s of sims) if (s.act?.obj && s.act.at) (used[s.act.obj] ||= []).push(s);
    const none = [];
    const S = { t, day, walls: this.walls, has: (i) => this.has(i), users: (id) => used[id] || none, power: this.power, music: this.music && this.power, tvOn: sims.some((s) => s.act?.opt === 'tv'), fire: !!this.fire, catFood: this.catFood,
      meal: this.meal, cake: this.cake, pkg: this.pkg, gifts: this.gifts, paintP: this.paintP, smoke: (used.stove || none).length > 0 || !!this.fire };
    drawShell(g, S);
    if (this.party > 0 && this.power) { g.save(); g.globalAlpha = 0.2; for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff4fa3', '#3ee6b4', '#ffd23f', '#7cc6ff'][(i + Math.floor(t * 4)) % 4]; g.beginPath(); g.moveTo(352, FY[1] + 8); g.lineTo(272 + i * 30, FY[0]); g.lineTo(300 + i * 30, FY[0]); g.fill(); } g.restore(); }
    // Tiefensortierung: Möbel hinten → wer sie benutzt → Möbelfront → wer vorne läuft
    const list = [];
    for (const [id, ob] of Object.entries(FURN)) {
      if (ob.item && !this.has(ob.item)) continue;
      const y = laneY(ob.f, ob.z);
      if (BACK[id]) list.push({ z: ob.z, fn: () => BACK[id](g, y, S) });
      if (FRONT[id]) list.push({ z: ob.z + 0.02, fn: () => FRONT[id](g, y, S) });
    }
    if (this.dishes && !this.meal) list.push({ z: FURN.table.z + 0.03, fn: () => { emoji(g, '🍽️', 232, laneY(0, FURN.table.z) - 33, 9); emoji(g, '🥣', 248, laneY(0, FURN.table.z) - 33, 8); } });
    for (const d of this.dirt) list.push({ z: d.z - 0.02, fn: () => emoji(g, d.e, d.x, laneY(d.f, d.z) - 5, 12, Math.sin(t * 2 + d.x) * 0.1) });
    if (this.mark) { const m = this.mark; list.push({ z: 0.45, fn: () => { const u = m.t / 1.2; g.strokeStyle = `rgba(255,210,63,${1 - u})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(m.x, laneY(m.f, m.z), 5 + u * 9, 2 + u * 3.5, 0, 0, TAU); g.stroke(); } }); }
    const A = this.A;
    for (const a of [...sims, ...this.visitors]) {
      if (a.hidden) continue;
      const z = a.anchor ? a.anchor.z : a.climb ? SZ + 0.02 : a.z;
      if (a === A && !a.anchor) list.push({ z: z - 0.004, fn: () => { g.fillStyle = 'rgba(255,210,63,0.5)'; g.beginPath(); g.ellipse(a.px, a.py, 13, 4, 0, 0, TAU); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 1.2; g.stroke(); } });
      else if (!a.anchor) list.push({ z: z - 0.004, fn: () => { g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(a.px, a.py, 11, 3, 0, 0, TAU); g.fill(); } });
      list.push({ z: z + (a === A ? 0.0005 : 0), fn: () => this.drawPerson(g, a, t) });
    }
    const c = this.cat; if (!c.hidden) list.push({ z: c.anchor ? c.anchor.z + 0.03 : c.z, fn: () => this.drawCat(g, t) });
    list.sort((p, q) => p.z - q.z).forEach((e) => e.fn());
    if (this.tech) { const y0 = laneY(FURN.bed.f, FURN.bed.z); this.mosaic(g, FURN.bed.x - 58, y0 - 102, FURN.bed.x + 58, y0 + 4, 6.5); }
    if (this.spider) { const s = this.spider; g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(s.x, 60); g.lineTo(s.x, s.y); g.stroke(); emoji(g, '🕷️', s.x + Math.sin(t * 3) * 2, s.y + Math.sin(t * 2) * 3, 12); }
    if (c.laser) { const y = laneY(c.f, c.z) - 2, lx = c.laser.x + Math.sin(t * 9) * 2; g.strokeStyle = 'rgba(255,40,40,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(A.px + A.dir * 10, A.py - 46); g.lineTo(lx, y); g.stroke(); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(lx, y, 2.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,60,60,0.35)'; g.beginPath(); g.arc(lx, y, 4.5, 0, TAU); g.fill(); }
    // Licht: nachts sind nur Zimmer hell, in denen jemand wach ist; bei Stromausfall ist alles dunkel
    const lit = [0, 0, 0, 0, 0, 0]; for (const s of [...sims, ...this.visitors]) if (this.tech || !(s.needs && this.asleep(s))) lit[roomOf(s.px, s.climb ? s.climb.to : s.f)] = 1;
    S.dark = lit.map((on) => (!this.power ? 0.62 * Math.max(0.55, nightK) : nightK > 0.5 ? (on ? 0 : (nightK - 0.5) * 1.1) : 0));
    drawDark(g, S);
    if (this.power && nightK > 0.5) for (let ri = 0; ri < 6; ri++) if (lit[ri]) { const f = ri < 3 ? 1 : 0, rx = HX + (ri % 3) * RW; g.fillStyle = `rgba(255,214,130,${(nightK - 0.5) * 0.16})`; g.fillRect(rx, f ? 58 : FY[1] + 6, RW, FY[f] - (f ? 58 : FY[1] + 6)); }
    // Überlagerungen: Fortschritt, Gedanken, Sprechblasen, Effekte
    for (const s of sims) this.drawOverlay(g, s, t);
    for (const v of this.visitors) if (v.talkTo && !v.moving && Math.floor(t / 3 + v.seed) % 2) iconBubble(g, v.px + 12, v.py - 96, ['☀️', '🍷', '😂', '🏡', '🎵'][Math.floor(t / 3 + v.seed * 3) % 5]);
    for (const p of this.parts) { g.globalAlpha = clamp(1 - p.t / p.life, 0, 1); emoji(g, p.e, p.x, p.y, p.s, p.r ? p.r * p.t : 0); } g.globalAlpha = 1;
    if (this.tech) this.drawTechBanner(g, t);
    for (const b of this.bubbles) { const a = b.a; if (a.hidden) continue; speech(g, a.px, a.py - (a === c ? 30 : a.anchor ? 52 : 88), b.text, a === this.sims.kim ? '#d62f86' : '#222'); }
    for (const p of this.pops) { g.globalAlpha = clamp(1.8 - p.t, 0, 1); g.font = `900 ${p.size}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); } g.globalAlpha = 1;
    g.restore();
  }
  drawPerson(g, a, t) {
    if (a.pet) { g.save(); if (a.dir > 0) { g.translate(a.px, 0); g.scale(-1, 1); g.translate(-a.px, 0); } drawPerson(g, a.px, a.py, { faceKey: a.face, t, pet: true, scale: 0.62 }); g.restore(); return; }
    if (a.act?.kind === 'dirt') { const sx = a.px + 17 + Math.sin(t * 5) * 4, y = a.py; g.fillStyle = '#263238'; g.save(); g.translate(sx, y - 2); g.rotate(-0.55); g.fillRect(-1.2, -36, 2.4, 36); g.fillStyle = '#2bb3d9'; roundRect2(g, -4, -24, 8, 14, 3); g.restore(); g.fillStyle = '#eceff1'; roundRect2(g, sx - 1, y - 5, 14, 5, 2); }
    drawActor(g, a.px, a.py, a, t);
    if (a.act?.opt === 'pee' && a.anchor) for (let i = 0; i < 9; i++) { g.fillStyle = ['#f3c4a2', '#e8b08a', '#d9a47f', '#fff'][(i + Math.floor(t * 6)) % 4]; g.fillRect(a.px - 8 + (i % 3) * 5, a.py - 6 + Math.floor(i / 3) * 5, 5, 5); }
    if (a.prop === 'waffle' && !a.act && !a.moving) { /* Gäste mit festem Requisit zeichnet das Posen-System über prop */ }
    if (a.act?.opt === 'extinguish') { g.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 6; i++) { const u = (t * 2 + i / 6) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.arc(a.px + 14 + u * 22, a.py - 44 - u * 6 + Math.sin(i) * 4, 2 + u * 4, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  }
  drawCat(g, t) {
    const c = this.cat, sleep = c.mode === 'sleep';
    g.save();
    if (sleep) { g.translate(c.px, c.py + 2); g.scale(1.12, 0.72); g.translate(-c.px, -(c.py + 2)); }
    const hop = c.laser && c.mode === 'sit' ? -Math.abs(Math.sin(t * 9)) * 5 : 0;
    drawCat(g, c.px, c.py + 2 + hop, { phase: c.ph * 0.6, scale: 0.6, t, flip: c.dir < 0, pose: c.mode === 'walk' ? 'run' : 'sit' });
    g.restore();
    if (sleep) { g.fillStyle = '#fff'; g.font = '900 8px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 2; i++) { const u = (t * 0.5 + i / 2) % 1; g.globalAlpha = 1 - u; g.fillText('z', c.px + 10 + u * 8, c.py - 22 - u * 16); } g.globalAlpha = 1; }
    if (c.eat > 0) emoji(g, '😋', c.px + 10, c.py - 26, 9);
  }
  // Fortschritt und Gedanken über dem Kopf
  drawOverlay(g, s, t) {
    if (this.tech) return;
    const a = s.act, lying = s.anchor?.mode === 'lie';
    const x = s.px - (lying ? 26 : 0), top = s.py - (s.anchor ? (lying ? 26 : s.anchor.mode === 'in' ? 92 : 58) : 96);
    if (a) {
      const u = this.actFrac(s); g.fillStyle = 'rgba(27,16,53,0.78)'; g.beginPath(); g.arc(x, top, 8, 0, TAU); g.fill();
      g.strokeStyle = s === this.A ? '#ffd23f' : '#9fd3ff'; g.lineWidth = 2.2; g.beginPath(); g.arc(x, top, 8, -Math.PI / 2, -Math.PI / 2 + u * TAU); g.stroke();
      emoji(g, a.kind === 'obj' ? OPT[a.opt].icon : a.kind === 'soc' ? SOC[a.opt].icon : a.kind === 'spider' ? '🕷️' : '🧹', x, top, 9);
      if (a.kind === 'soc' && a.topic && a.who !== this.cat) { const sp = a.turn ? a.who : s; iconBubble(g, sp.px + (sp === s ? -14 : 14), sp.py - 104, a.topic); }
      if (lying || OPT[a.opt]?.asleep) { g.fillStyle = '#fff'; g.font = '900 9px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const v = (t * 0.5 + i / 3 + s.seed) % 1; g.globalAlpha = 1 - v; g.fillText('z', x + 12 + v * 12, top - 2 - v * 20); } g.globalAlpha = 1; }
    } else if (s === this.A && !s.moving) { const by = top + 6 + Math.sin(t * 4) * 1.5; g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(x - 5, by - 5); g.lineTo(x + 5, by - 5); g.lineTo(x, by + 3); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.8; g.stroke(); }
    const low = NEEDS.filter(([k]) => s.needs[k] < 20);
    if (low.length && !a && Math.floor(t / 1.5) % 2 === 0) iconBubble(g, x + 17, top - 4, low[Math.floor(t / 3) % low.length][1], true);
  }
}

function roundRect2(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); }
function speech(g, x, y, text, color = '#222') {
  g.font = '800 8.5px ui-rounded, system-ui, sans-serif';
  const maxW = 120, words = String(text).split(' '), lines = []; let line = '';
  for (const w of words) { const tl = line ? `${line} ${w}` : w; if (g.measureText(tl).width > maxW && line) { lines.push(line); line = w; } else line = tl; }
  if (line) lines.push(line);
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 12, h = lines.length * 10.5 + 7;
  const bx = clamp(x - w / 2, HX + 2, HX + HW - w - 2), by = Math.max(60, y - h);
  g.fillStyle = 'rgba(0,0,0,0.18)'; roundRect2(g, bx + 1, by + 1.5, w, h, 7);
  g.fillStyle = '#fff'; roundRect2(g, bx, by, w, h, 7);
  g.beginPath(); g.moveTo(clamp(x - 4, bx + 6, bx + w - 14), by + h - 1); g.lineTo(clamp(x, bx + 8, bx + w - 8), by + h + 5); g.lineTo(clamp(x + 5, bx + 14, bx + w - 6), by + h - 1); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, bx + w / 2, by + 12 + i * 10.5));
}

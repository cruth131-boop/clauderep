// Lebens-Sim: Bewegungs- und Posen-System. Alle Figuren nutzen denselben gelenkigen Körper (drawCharacter mit
// frei vorgegebener Pose); zwischen Posen wird weich überblendet, Gegenstände sitzen in der Hand.
import { drawCharacter, drawWaffleCup } from './character.js';
import { emoji } from './emoji.js';

const PI = Math.PI, H = PI / 2;
export const SC = 0.56;        // Figurgröße im Haus
const LEG = 24;                // Ober-/Unterschenkel (wie in character.js)
const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max;

// Pose als Zahlenreihe: [lean, hipY, dy, head, l0t, l0s, l1t, l1s, a0u, a0f, a1u, a1f, rot, ox, oy]
// Winkel: 0 = nach unten, π/2 = nach vorn, π = nach oben. dy = NaN → Füße stehen auf dem Boden.
// Bei Sitz-/Liegeposen (seat) liegt der Ursprung in der Hüfte statt an den Füßen.
const mk = ({ lean = 0, hipY = -46, head = 0, legs, arms, rot = 0, ox = 0, oy = 0, seat = false }) => {
  const p = [lean, hipY, NaN, head, legs[0][0], legs[0][1], legs[1][0], legs[1][1], arms[0][0], arms[0][1], arms[1][0], arms[1][1], rot, ox, oy];
  p[2] = seat ? -hipY : -(max(hipY + cos(p[4]) * LEG + cos(p[5]) * LEG, hipY + cos(p[6]) * LEG + cos(p[7]) * LEG) + 5);
  return p;
};
const STAND_L = [[0.07, 0.03], [-0.07, -0.03]], STAND_A = [[0.14, 0.42], [-0.1, 0.32]];
const SIT_L = [[1.3, 0.1], [1.2, -0.02]];
const gait = (ph, amp, bend0, bendK, arm, armF) => {
  const legs = [], arms = [];
  for (const off of [0, PI]) { const a = ph + off, th = sin(a) * amp; legs.push([th, th - bend0 - max(0, -sin(a + 0.9)) * bendK]); const up = -sin(a) * arm; arms.push([up, up + armF]); }
  return { legs, arms };
};

const POSES = {
  stand: (t, a) => mk({ lean: 0.02 + sin(t * 1.7 + a.seed) * 0.012, legs: STAND_L, arms: [[0.14 + sin(t * 1.7 + a.seed) * 0.03, 0.42], [-0.1, 0.32]] }),
  walk: (t, a) => mk({ lean: 0.06, ...gait(a.ph, 0.42, 0.08, 0.75, 0.38, 0.3) }),
  run: (t, a) => mk({ lean: 0.15, ...gait(a.ph, 0.8, 0.15, 1.25, 0.9, 1.3) }),
  climb: (t, a) => { const g = gait(a.ph, 0.5, 0.45, 0.8, 0.45, 0.6); g.legs = g.legs.map(([th, sh]) => [th + 0.4, sh + 0.1]); return mk({ lean: 0.16, ...g }); },
  carry: (t, a) => mk({ lean: 0.04, legs: gait(a.ph, a.moving ? 0.36 : 0.04, 0.06, a.moving ? 0.6 : 0, 0, 0).legs, arms: [[0.15, 0.4], [1.12, 1.57]] }),
  sit: () => mk({ seat: true, lean: -0.12, legs: SIT_L, arms: [[0.35, 1.2], [0.25, 1.1]] }),
  sitTv: (t) => mk({ seat: true, lean: -0.22, head: 0.08, legs: [[1.32, 0.25], [1.22, 0.1]], arms: [[0.3, 1.25], [0.2 + sin(t * 0.7) * 0.05, 1.1]] }),
  sitType: (t) => mk({ seat: true, lean: 0.1, head: 0.06, legs: [[1.35, 0.05], [1.25, -0.05]], arms: [[0.95, 1.55 + sin(t * 14) * 0.12], [0.85, 1.5 + sin(t * 14 + 2) * 0.12]] }),
  sitDraw: (t) => mk({ seat: true, lean: 0.16, head: 0.14, legs: [[1.35, 0.05], [1.25, -0.05]], arms: [[0.8, 1.4], [0.9 + sin(t * 5) * 0.1, 1.5 + sin(t * 7) * 0.2]] }),
  sitEat: (t) => { const u = (sin(t * 3.2) + 1) / 2; return mk({ seat: true, lean: 0.08, legs: SIT_L, arms: [[0.6, 1.5], [0.7 + 0.5 * u, 1.6 + 1.2 * u]] }); },
  sitRead: (t) => mk({ seat: true, lean: -0.06, head: 0.16, legs: [[1.32, 0.3], [1.2, 0.05]], arms: [[0.85, 2.15], [0.75 + sin(t * 0.8) * 0.03, 2.05]] }),
  sitPhone: () => mk({ seat: true, lean: 0.12, head: 0.2, legs: SIT_L, arms: [[0.3, 1.2], [0.6, 2.3]] }),
  sitCuddle: (t) => mk({ seat: true, lean: 0.24 + sin(t * 1.3) * 0.02, head: 0.12, legs: SIT_L, arms: [[1.1, 1.4], [0.9, 1.3]] }),
  sitNap: (t) => mk({ seat: true, lean: -0.3, head: 0.3 + sin(t * 1.2) * 0.03, legs: [[1.3, 0.35], [1.2, 0.2]], arms: [[0.2, 0.9], [0.1, 0.8]] }),
  lie: (t) => mk({ seat: true, rot: -H + 0.02, legs: [[0.05, 0.02], [-0.03, -0.05]], arms: [[0.15, 0.25 + sin(t * 1.2) * 0.02], [-0.1, 0.1]] }),
  collapse: () => mk({ seat: true, rot: -H, oy: -9, legs: [[0.5, -0.4], [-0.1, -0.1]], arms: [[2.6, 2.9], [0.4, 0.2]] }),
  cook: (t) => mk({ lean: 0.1, legs: STAND_L, arms: [[-0.25, 0.7], [1.05 + sin(t * 5) * 0.12, 1.75 + cos(t * 5) * 0.3]] }),
  reach: (t) => mk({ lean: 0.08, legs: STAND_L, arms: [[0.2, 0.5], [1.75 + sin(t * 4) * 0.1, 1.95 + sin(t * 4 + 1) * 0.15]] }),
  search: (t) => mk({ lean: 0.35, head: 0.1, legs: [[0.25, -0.1], [-0.2, -0.3]], arms: [[1.3 + sin(t * 7) * 0.3, 1.6], [1.4 + sin(t * 7 + 2) * 0.3, 1.7]] }),
  drink: (t) => { const s = max(0, sin(t * 2.4)) ** 2; return mk({ lean: 0.02, head: -0.16 * s, legs: STAND_L, arms: [[0.14, 0.42], [0.55 + 0.75 * s, 1.7 + 1.25 * s]] }); },
  talk: (t, a) => { const u = t + a.seed; return mk({ lean: 0.04 + sin(u * 2.2) * 0.03, head: sin(u * 3) * 0.06, legs: STAND_L, arms: [[0.2 + sin(u * 2) * 0.1, 0.9], [0.75 + sin(u * 3.1) * 0.3, 1.9 + sin(u * 4.3 + 1) * 0.45]] }); },
  listen: (t, a) => mk({ lean: 0.02, head: max(0, sin((t + a.seed) * 1.3)) * sin(t * 9) * 0.07, legs: STAND_L, arms: [[-0.45, 0.85], [0.5, -0.6]] }),
  laugh: (t) => mk({ lean: -0.12 + sin(t * 18) * 0.04, head: -0.15, oy: -abs(sin(t * 9)) * 1.5, legs: STAND_L, arms: [[0.9, 2.0], [0.8, 1.9]] }),
  wave: (t) => mk({ lean: 0.02, legs: STAND_L, arms: [[0.14, 0.42], [2.55 + sin(t * 9) * 0.25, 2.9 + sin(t * 9) * 0.45]] }),
  hug: (t) => mk({ lean: 0.18, head: 0.1, legs: [[0.14, 0.05], [-0.12, -0.08]], arms: [[1.35, 1.75 + sin(t * 2) * 0.05], [1.2, 1.6]] }),
  kiss: () => mk({ lean: 0.22, head: -0.05, legs: [[0.05, 0], [-0.25, -1.15]], arms: [[1.1, 1.6], [0.5, 1.2]] }),
  slow: (t, a) => { const u = t * 2 + a.seed; return mk({ lean: 0.1, ox: sin(u) * 2.5, legs: [[0.1 + sin(u) * 0.1, 0.03], [-0.1 + sin(u) * 0.1, -0.05]], arms: [[1.3, 1.7], [1.2, 1.5]] }); },
  dance: (t, a) => {
    const b = t * 7.3 + a.seed, sb = sin(b), k = (Math.floor(t / 4 + a.seed) % 3 + 3) % 3, hop = -abs(sb) * 3;
    const legs = [[0.22 * sb, 0.22 * sb - 0.25 - 0.2 * abs(sb)], [-0.22 * sb, -0.22 * sb - 0.25 - 0.2 * abs(sb)]];
    if (k === 0) return mk({ lean: 0.05 * sb, oy: hop, legs, arms: [[2.5 + 0.3 * sb, 2.9 + 0.3 * sb], [2.9 - 0.3 * sb, 3.2 - 0.3 * sb]] });
    if (k === 1) return mk({ lean: 0.1 * sb, oy: hop, legs, arms: [[0.9 + 0.5 * sb, 2.0], [0.9 - 0.5 * sb, 2.0]] });
    const up = sin(b * 0.5) > 0; return mk({ lean: up ? -0.08 : 0.1, oy: hop, legs, arms: [[-0.6, 0.8], up ? [2.3, 2.3] : [0.9, 0.9]] });
  },
  yoga: (t) => {
    const k = Math.floor(t / 5) % 3, w = sin(t * 1.5) * 0.02;
    if (k === 0) return mk({ lean: w, legs: [[0.03, 0.03], [1.1, -0.9]], arms: [[2.95, 3.2], [3.05, 3.3]] });
    if (k === 1) return mk({ lean: w, legs: [[0.75, 0.35], [-0.7, -0.75]], arms: [[-H, -H], [H, H]] });
    return mk({ lean: 1.35 + w, head: 0.3, legs: [[0.02, 0.02], [-0.02, -0.02]], arms: [[0.2, 0.2], [0.1, 0.1]] });
  },
  crouch: (t) => mk({ lean: 0.55, hipY: -44, legs: [[1.15, -0.35], [0.75, -0.95]], arms: [[0.6, 0.9], [1.0 + sin(t * 5) * 0.15, 1.25]] }),
  hide: (t) => mk({ lean: 0.6, hipY: -44, head: 0.2, ox: sin(t * 20) * 0.4, legs: [[1.15, -0.35], [0.75, -0.95]], arms: [[2.2, 3.0], [2.4, 3.2]] }),
  vacuum: (t) => mk({ lean: 0.22, ox: sin(t * 5) * 3, legs: [[0.2 + sin(t * 5) * 0.1, 0.02], [-0.25, -0.3]], arms: [[0.75, 1.05], [0.85, 1.15]] }),
  brush: (t) => mk({ lean: 0.03, legs: STAND_L, arms: [[0.14, 0.42], [1.25, 2.75 + sin(t * 26) * 0.12]] }),
  wash: (t) => mk({ lean: 0.15, legs: STAND_L, arms: [[0.95, 1.35 + sin(t * 9) * 0.1], [0.85, 1.3 + sin(t * 9 + 2) * 0.1]] }),
  showering: (t) => mk({ lean: 0, legs: STAND_L, arms: [[2.5 + sin(t * 4) * 0.2, 3.3], [2.7 + sin(t * 4 + 1) * 0.2, 3.5]] }),
  paint: (t) => mk({ lean: 0.04, legs: STAND_L, arms: [[0.5, 1.7], [1.35 + sin(t * 2.3) * 0.25, 1.75 + sin(t * 3.1 + 1) * 0.35]] }),
  read: (t) => mk({ lean: 0.03, head: 0.18, legs: STAND_L, arms: [[0.7, 2.0], [0.6 + sin(t * 0.8) * 0.03, 1.95]] }),
  phone: () => mk({ lean: 0.04, head: 0.2, legs: STAND_L, arms: [[-0.1, 0.3], [0.55, 2.45]] }),
  call: (t) => mk({ lean: 0.02, head: -0.05, legs: STAND_L, arms: [[0.2 + sin(t * 2) * 0.15, 0.8], [1.0, 2.95]] }),
  cheer: (t, a) => { const w = sin(t * 12 + a.seed) * 0.15; return mk({ oy: -abs(sin(t * 8 + a.seed)) * 4, legs: [[0.15, 0.1], [-0.15, -0.1]], arms: [[PI * 0.82 + w, PI * 0.95 + w], [PI * 1.18 - w, PI * 1.05 - w]] }); },
  sad: () => mk({ lean: 0.22, head: 0.25, legs: STAND_L, arms: [[0.08, 0.12], [-0.02, 0.05]] }),
  yawn: (t) => mk({ lean: -0.1, head: -0.12, legs: STAND_L, arms: [[-0.6 - sin(t * 2) * 0.2, -0.9], [1.2, 2.85]] }),
  urgent: (t) => { const j = sin(t * 16) * 0.06; return mk({ lean: 0.12, ox: sin(t * 13) * 1.5, legs: [[0.14 + j, -0.12], [-0.1 - j, 0.14]], arms: [[0.5, 1.4], [0.4, 1.3]] }); },
  scared: (t) => mk({ lean: -0.2, ox: sin(t * 30) * 0.8, legs: [[0.2, 0.1], [-0.25, -0.2]], arms: [[2.2, 2.9], [2.4, 3.1]] }),
  spray: (t) => mk({ lean: 0.12, legs: [[0.25, 0.1], [-0.25, -0.2]], arms: [[1.3, 1.5], [1.45 + sin(t * 8) * 0.05, 1.6]] }),
  hold: () => mk({ lean: 0.02, legs: STAND_L, arms: [[1.1, 1.57], [1.1, 1.57]] }),
  blow: (t) => mk({ lean: 0.32, head: 0.05 + sin(t * 6) * 0.03, legs: STAND_L, arms: [[-0.3, 0.2], [-0.2, 0.3]] }),
};
export const hasPose = (n) => !!POSES[n];

/** Zielpose berechnen und weich dorthin überblenden. a: { pose, ph, seed, moving, rig } */
export function stepRig(a, dt, t) {
  const tgt = (POSES[a.pose] || POSES.stand)(t, a);
  const r = a.rig || (a.rig = { cur: tgt.slice(), name: a.pose });
  const fast = a.pose === 'walk' || a.pose === 'run' || a.pose === 'climb' || a.pose === 'carry';
  const k = 1 - Math.exp(-dt * (r.name === a.pose && fast ? 40 : 11));
  for (let i = 0; i < tgt.length; i++) r.cur[i] += (tgt[i] - r.cur[i]) * k;
  if (abs(r.cur[12] - tgt[12]) < 0.01 && abs(r.cur[2] - tgt[2]) < 0.4) r.name = a.pose;
}

// Gegenstände in der Hand (lokale Koordinaten der Figur; hb = hintere, hf = vordere Hand)
const PROPS = {
  wine: (g, hb, hf) => { g.strokeStyle = '#e8eef2'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hf[0] + 2, hf[1] - 1); g.lineTo(hf[0] + 2, hf[1] - 8); g.stroke(); g.fillStyle = 'rgba(232,238,242,0.75)'; g.beginPath(); g.moveTo(hf[0] - 3, hf[1] - 17); g.lineTo(hf[0] + 7, hf[1] - 17); g.lineTo(hf[0] + 5, hf[1] - 8); g.lineTo(hf[0] - 1, hf[1] - 8); g.fill(); g.fillStyle = '#9b1b30'; g.fillRect(hf[0] - 1.6, hf[1] - 13, 7.2, 5); },
  cup: (g, hb, hf) => { g.fillStyle = '#fff'; g.fillRect(hf[0] - 2, hf[1] - 9, 9, 9); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(hf[0] + 8, hf[1] - 4.5, 3, -H, H); g.stroke(); g.fillStyle = '#6b4226'; g.fillRect(hf[0] - 1, hf[1] - 8, 7, 2); },
  waffle: (g, hb, hf) => drawWaffleCup(g, hf[0] + 2, hf[1] - 4, 1.3),
  book: (g, hb, hf) => { g.fillStyle = '#b5452c'; g.save(); g.translate((hb[0] + hf[0]) / 2 + 3, (hb[1] + hf[1]) / 2 - 3); g.rotate(-0.25); g.fillRect(-9, -7, 18, 13); g.fillStyle = '#fff8e8'; g.fillRect(-8, -6, 7.4, 11); g.fillRect(0.6, -6, 7.4, 11); g.restore(); },
  phone: (g, hb, hf) => { g.fillStyle = '#1c1c22'; g.save(); g.translate(hf[0] + 1, hf[1] - 5); g.rotate(-0.2); g.fillRect(-3.5, -7, 7, 13); g.fillStyle = '#9fd3ff'; g.fillRect(-2.5, -6, 5, 10); g.restore(); },
  brush: (g, hb, hf) => { g.strokeStyle = '#3ee6b4'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hf[0], hf[1]); g.lineTo(hf[0] + 9, hf[1] - 5); g.stroke(); g.fillStyle = '#fff'; g.fillRect(hf[0] + 7, hf[1] - 8, 4, 3); },
  spoon: (g, hb, hf) => { g.strokeStyle = '#a07a50'; g.lineWidth = 2; g.beginPath(); g.moveTo(hf[0], hf[1]); g.lineTo(hf[0] + 5, hf[1] + 14); g.stroke(); },
  plate: (g, hb, hf) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(hf[0] + 4, hf[1] - 2, 11, 3.2, 0, 0, 7); g.fill(); g.fillStyle = '#e0a03a'; g.beginPath(); g.ellipse(hf[0] + 4, hf[1] - 4, 7, 3.4, 0, PI, 0); g.fill(); },
  cake: (g, hb, hf) => { const x = (hb[0] + hf[0]) / 2 + 4, y = hf[1] - 2; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 15, 3.5, 0, 0, 7); g.fill(); g.fillStyle = '#f7b6cf'; g.fillRect(x - 11, y - 14, 22, 13); g.fillStyle = '#fff'; g.fillRect(x - 11, y - 15, 22, 4); g.fillStyle = '#ffd23f'; for (let i = -1; i <= 1; i++) { g.fillRect(x + i * 6 - 0.8, y - 22, 1.6, 7); } g.fillStyle = '#ff7a1a'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.arc(x + i * 6, y - 23.5, 1.8, 0, 7); g.fill(); } },
  paint: (g, hb, hf) => { g.fillStyle = '#c8a26a'; g.beginPath(); g.ellipse(hb[0] + 2, hb[1] - 2, 9, 6, -0.3, 0, 7); g.fill(); for (const [dx, dy, c] of [[-3, -3, '#e53935'], [2, -4, '#1e88e5'], [5, -1, '#fdd835']]) { g.fillStyle = c; g.beginPath(); g.arc(hb[0] + 2 + dx, hb[1] - 2 + dy, 1.8, 0, 7); g.fill(); } g.strokeStyle = '#5d3f2a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hf[0], hf[1]); g.lineTo(hf[0] + 11, hf[1] - 6); g.stroke(); g.fillStyle = '#e53935'; g.beginPath(); g.arc(hf[0] + 11.5, hf[1] - 6.5, 1.8, 0, 7); g.fill(); },
  laser: (g, hb, hf) => { g.fillStyle = '#444'; g.save(); g.translate(hf[0], hf[1]); g.rotate(0.5); g.fillRect(-1.5, -2, 12, 4); g.restore(); },
  pencil: (g, hb, hf) => { g.strokeStyle = '#ffd23f'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hf[0], hf[1] - 2); g.lineTo(hf[0] + 4, hf[1] + 7); g.stroke(); },
  remote: (g, hb, hf) => { g.fillStyle = '#222'; g.fillRect(hf[0] - 1, hf[1] - 3, 9, 4); },
  sponge: (g, hb, hf) => { g.fillStyle = '#ffd23f'; g.fillRect(hf[0] - 2, hf[1] - 2, 8, 5); },
  ext: (g, hb, hf) => { g.fillStyle = '#d32f2f'; g.fillRect(hf[0] - 4, hf[1] - 4, 8, 20); g.fillStyle = '#222'; g.fillRect(hf[0] - 2, hf[1] - 8, 4, 4); g.fillRect(hf[0] + 2, hf[1] - 8, 10, 2.5); },
  gift: (g, hb, hf) => { const x = (hb[0] + hf[0]) / 2 + 3, y = hf[1] - 2; g.fillStyle = '#e53935'; g.fillRect(x - 9, y - 14, 18, 14); g.fillStyle = '#ffd23f'; g.fillRect(x - 1.5, y - 14, 3, 14); g.fillRect(x - 9, y - 8.5, 18, 3); },
  jar: (g, hb, hf) => { g.fillStyle = '#c62828'; g.fillRect(hf[0] - 3, hf[1] - 8, 8, 10); g.fillStyle = '#fff'; g.fillRect(hf[0] - 3, hf[1] - 5, 8, 3); },
  bag: (g, hb, hf) => { g.fillStyle = '#c8a26a'; g.fillRect(hf[0] - 6, hf[1], 12, 14); g.strokeStyle = '#8a6a44'; g.lineWidth = 1.2; g.beginPath(); g.arc(hf[0], hf[1], 4, PI, 0); g.stroke(); },
};

/**
 * Figur zeichnen. (x, y) = Fußpunkt bzw. bei Sitz-/Liegeposen die Hüfte.
 * a: { rig, dir, look: { outfit, build, face }, expr, prop, pj }
 */
const NUDE = { top: 'nude', topColor: 'a', bottom: 'nude', socks: 'none', shoes: 'none', extra: [] };
export function drawActor(g, x, y, a, t) {
  const c = a.rig?.cur; if (!c) return;
  const look = a.look, P = { lean: c[0], hipY: c[1], dy: c[2], legs: [[c[4], c[5]], [c[6], c[7]]], arms: [[c[8], c[9]], [c[10], c[11]]] };
  g.save();
  g.translate(x + c[13] * SC * a.dir, y + c[14] * SC);
  g.scale(a.dir * (a.scale || 1), a.scale || 1);
  if (c[12]) g.rotate(c[12]);
  const prop = a.prop && PROPS[a.prop];
  drawCharacter(g, 0, 0, { P, outfit: a.nude ? NUDE : a.pj && look.pj ? look.pj : look.outfit, build: look.build, faceKey: look.face, expr: a.expr || 'normal', scale: SC, t, headTilt: c[3],
    after: prop ? (gg, o) => prop(gg, o.hands[0], o.hands[1], t) : null });
  g.restore();
}

// Standard-Outfits für Mitbewohner und Gäste (die Spielerin trägt ihre Garderobe aus dem Hauptspiel)
const PALETTE = ['#5b7bd5', '#d55b8f', '#3ea37a', '#d58a3e', '#8e5aa8', '#c8553d', '#2f8f9d', '#7a8f3a'];
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export function guestLook(face, { color, male = false, oma = false, suit = null } = {}) {
  const h = hash(face), col = color || PALETTE[h % PALETTE.length];
  const pj = { top: 'pyjama', topColor: 'a', bottom: 'pyshorts', socks: 'none', shoes: 'sneaker', extra: [] };
  if (suit === 'track') return { face, build: 'm', pj, outfit: { top: 'track', topColor: 'a', bottom: 'trackpants', socks: 'plain', shoes: 'sneaker', extra: [] } };
  if (male) return { face, build: 'm', pj, outfit: { top: h % 3 === 0 ? 'carhartt' : 'ripp', topHex: col, topColor: 'a', bottom: h % 2 ? 'jeans' : 'doubleknee', socks: 'none', shoes: h % 4 === 1 ? 'docs' : 'sneaker', extra: [] } };
  if (oma) return { face, build: 'f', pj, outfit: { top: 'blazer', topHex: color || '#8a5aa8', topColor: 'a', bottom: 'culotte', socks: 'plain', shoes: 'sailor', extra: [] } };
  return { face, build: 'f', pj, outfit: { top: ['ripp', 'matrose', 'blazer', 'ripp'][h % 4], topHex: col, topColor: 'a', bottom: h % 3 === 0 ? 'culotte' : 'jeans', socks: h % 2 ? 'none' : 'plain', shoes: ['sneaker', 'docs', 'sailor'][h % 3], extra: [] } };
}

/** Sprech-/Denkblase mit Symbol über dem Kopf (Gesprächsthemen, Wünsche …) */
export function iconBubble(g, x, y, ch, think = false) {
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
  g.beginPath(); if (think) { g.arc(x - 7, y + 10, 2.4, 0, 7); g.arc(x - 10, y + 15, 1.4, 0, 7); } else { g.moveTo(x - 5, y + 6); g.lineTo(x - 8, y + 13); g.lineTo(x + 1, y + 8); } g.fill();
  emoji(g, ch, x, y, 11);
}

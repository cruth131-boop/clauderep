// Lebens-Sim: das Haus im Querschnitt – mit Tiefe. Jede Etage hat einen Bodenstreifen: Möbel stehen hinten an der Wand,
// gelaufen wird vorne. Möbel haben einen hinteren und (wo nötig) einen vorderen Teil; nur wer das Möbel benutzt,
// sitzt/liegt dazwischen. Wer vorbeiläuft, wird nie verdeckt.
import { roundRect } from './character.js';
import { emoji } from './emoji.js';

const TAU = Math.PI * 2;
export const HX = 112, RW = 160, HW = 480, TOP = 58;
export const FY = [290, 172];              // Vorderkante des Bodens (unten / oben)
export const DZ = 15;                      // Tiefe des Bodenstreifens
export const laneY = (f, z) => FY[f] - DZ + z * DZ; // z: 0 = Rückwand … 1 = Vorderkante
export const STAIR = { x: [498, 552], z: 0.42 };
export const DOOR_X = 581;
export const BOUNDS = { x0: 92, x1: 612, y0: 14, y1: 300 };
export const ROOMS = ['Schlafzimmer', 'Bad', 'Büro', 'Küche', 'Wohnzimmer', 'Flur'];
export const roomOf = (x, f) => (f ? 0 : 3) + Math.max(0, Math.min(2, Math.floor((x - HX) / RW)));
export const WALLS = [['#f6e3c0', '#f3c9d4', '#cfe0f2', '#d9ecd0', '#efe0f5', '#fff3c4'], ['#cfe6ee', '#f6e3c0', '#d9ecd0', '#f3c9d4', '#e6dcf2', '#fdf6e3'], ['#e6dcf2', '#cfe6ee', '#fff3c4', '#f6e3c0', '#d9ecd0', '#f3c9d4'],
  ['#ffe9b8', '#d9ecd0', '#cfe6ee', '#f6d8c8', '#efe0f5', '#fdf6e3'], ['#f3d9c4', '#cfe0f2', '#fff3c4', '#d9ecd0', '#f3c9d4', '#e9e4da'], ['#e9e4da', '#f6e3c0', '#cfe6ee', '#efe0f5', '#d9ecd0', '#ffe9b8']];
const FLOORS = [['#c9a67c', '#b8946a'], ['#d6e6ee', '#bcd3de'], ['#b98f62', '#a57d52'], ['#efe6d2', '#d9cdb4'], ['#c39a6b', '#b08858'], ['#a98660', '#977650']];

// Möbel: x, Etage f, Tiefe z, Tippfläche w×h (ty = Unterkante über dem Boden), item = muss gekauft werden.
// spots: wo man steht/sitzt/liegt (dx, dir = Blickrichtung, mode, h = Sitz-/Liegehöhe)
export const FURN = {
  fridge: { x: 128, f: 0, z: 0.1, w: 30, h: 66, label: 'Kühlschrank', spots: [{ dx: 20, dir: -1 }] },
  stove: { x: 166, f: 0, z: 0.12, w: 34, h: 36, label: 'Herd', spots: [{ dx: -8, dir: 1 }] },
  coffee: { x: 191, f: 0, z: 0.12, w: 16, h: 20, ty: 36, item: 'coffee', label: 'Kaffeemaschine', spots: [{ dx: -14, dir: 1 }] },
  bowl: { x: 208, f: 0, z: 0.4, w: 18, h: 9, label: 'Napf', spots: [{ dx: 15, dir: -1 }] },
  table: { x: 240, f: 0, z: 0.26, w: 44, h: 30, label: 'Esstisch', spots: [{ dx: -16, dir: 1, mode: 'seat', h: 15 }, { dx: 16, dir: -1, mode: 'seat', h: 15 }] },
  bar: { x: 288, f: 0, z: 0.1, w: 26, h: 62, label: 'Bar', spots: [{ dx: 18, dir: -1 }] },
  sofa: { x: 340, f: 0, z: 0.2, w: 82, h: 36, label: 'Sofa', spots: [{ dx: -16, dir: 1, mode: 'seat', h: 15 }, { dx: 10, dir: 1, mode: 'seat', h: 15 }] },
  stereo: { x: 416, f: 0, z: 0.1, w: 26, h: 40, label: 'Musikanlage', spots: [{ dx: -26, dir: 1, z: 0.7 }, { dx: -48, dir: 1, z: 0.95 }, { dx: -8, dir: -1, z: 1 }] },
  tree: { x: 478, f: 0, z: 0.05, w: 34, h: 74, item: 'tree', label: 'Weihnachtsbaum', spots: [{ dx: -20, dir: 1 }] },
  yoga: { x: 470, f: 0, z: 0.9, w: 38, h: 7, item: 'yoga', label: 'Yogamatte', spots: [{ dx: 0, dir: 1, z: 0.9 }] },
  fuse: { x: 452, f: 0, z: 0.02, w: 14, h: 18, ty: 58, label: 'Sicherungskasten', spots: [{ dx: 12, dir: -1 }] },
  door: { x: DOOR_X, f: 0, z: 0.02, w: 20, h: 68, label: 'Haustür', spots: [{ dx: -16, dir: 1 }] },
  wardrobe: { x: 130, f: 1, z: 0.08, w: 30, h: 68, label: 'Kleiderschrank', spots: [{ dx: 20, dir: -1 }] },
  bed: { x: 195, f: 1, z: 0.2, w: 88, h: 30, label: 'Bett', spots: [{ dx: 4, dir: 1, mode: 'lie', h: 20 }, { dx: 9, dir: 1, mode: 'lie', h: 25 }] },
  easel: { x: 256, f: 1, z: 0.14, w: 24, h: 50, item: 'easel', label: 'Staffelei', spots: [{ dx: -15, dir: 1 }] },
  shower: { x: 306, f: 1, z: 0.1, w: 42, h: 84, label: 'Dusche', spots: [{ dx: 0, dir: 1, mode: 'in' }] },
  sink: { x: 353, f: 1, z: 0.1, w: 26, h: 60, label: 'Waschbecken', spots: [{ dx: -13, dir: 1 }] },
  toilet: { x: 387, f: 1, z: 0.25, w: 22, h: 34, label: 'WC', spots: [{ dx: -3, dir: -1, mode: 'seat', h: 16 }] },
  basket: { x: 417, f: 1, z: 0.25, w: 20, h: 22, label: 'Wäschekorb', spots: [{ dx: -15, dir: 1 }] },
  desk: { x: 480, f: 1, z: 0.24, w: 56, h: 44, label: 'Schreibtisch', spots: [{ dx: -19, dir: 1, mode: 'seat', h: 16 }] },
  shelf: { x: 527, f: 1, z: 0.08, w: 30, h: 70, label: 'Bücherregal', spots: [{ dx: -19, dir: 1 }] },
  scratch: { x: 576, f: 1, z: 0.15, w: 24, h: 50, item: 'scratch', label: 'Kratzbaum', spots: [{ dx: -16, dir: 1 }] },
};
// Lieblingsplätze der Katze: [x, Etage, Höhe über dem Boden, Tiefe z, zugehöriges Möbel]
export const PERCH = { sofa: [368, 0, 16, 0.26], bed: [228, 1, 22, 0.26], scratch: [576, 1, 49, 0.2], laptop: [488, 1, 29, 0.3], sill: [224, 1, 0, 0.5] };

const rr = (g, x, y, w, h, r, c) => { g.fillStyle = c; roundRect(g, x, y, w, h, r); g.fill(); };

// ------------------------------------------------------------------ Himmel & Außenwelt (Bildschirm-Koordinaten)
export function drawSky(g, V, min, t) {
  const h = min / 60, day = Math.max(0, Math.min(1, 1 - Math.abs(h - 13) / 8.5)) ** 0.6, dusk = Math.max(0, 1 - Math.abs(h - 19.5) / 1.6) + Math.max(0, 1 - Math.abs(h - 6.5) / 1.4);
  const sk = g.createLinearGradient(0, 0, 0, V.h);
  sk.addColorStop(0, `rgb(${18 + day * 96 | 0},${28 + day * 150 | 0},${72 + day * 160 | 0})`);
  sk.addColorStop(1, `rgb(${70 + day * 150 + dusk * 60 | 0},${70 + day * 150 + dusk * 10 | 0},${120 + day * 110 - dusk * 30 | 0})`);
  g.fillStyle = sk; g.fillRect(0, 0, V.w, V.h);
  if (day < 0.5) { g.fillStyle = `rgba(255,255,255,${(0.5 - day) * 1.8})`; for (let i = 0; i < 26; i++) { const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7); g.globalAlpha = tw; g.beginPath(); g.arc((i * 97 + 13) % V.w, (i * 53) % (V.h * 0.5), 0.9, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  const a = ((h - 6) / 12) * Math.PI, sx = V.w * (0.5 - Math.cos(a) * 0.46), sy = V.h * (0.62 - Math.sin(a) * 0.52);
  if (h > 5.5 && h < 18.5) { g.fillStyle = 'rgba(255,236,150,0.35)'; g.beginPath(); g.arc(sx, sy, 22, 0, TAU); g.fill(); g.fillStyle = '#ffe98a'; g.beginPath(); g.arc(sx, sy, 13, 0, TAU); g.fill(); }
  else { const b = (((h + 6) % 24) / 12) * Math.PI, mx = V.w * (0.5 - Math.cos(b) * 0.4), my = V.h * (0.5 - Math.sin(b) * 0.4); g.fillStyle = '#f4f1dc'; g.beginPath(); g.arc(mx, my, 11, 0, TAU); g.fill(); g.fillStyle = `rgb(${18 + day * 96 | 0},${28 + day * 150 | 0},${72 + day * 160 | 0})`; g.beginPath(); g.arc(mx + 5, my - 3, 9.5, 0, TAU); g.fill(); }
  g.fillStyle = `rgba(255,255,255,${0.25 + day * 0.55})`;
  for (let i = 0; i < 4; i++) { const cx = ((t * (4 + i) + i * 260) % (V.w + 160)) - 80, cy = 20 + i * 17; g.beginPath(); g.ellipse(cx, cy, 30, 8, 0, 0, TAU); g.ellipse(cx + 18, cy - 5, 18, 8, 0, 0, TAU); g.fill(); }
  return day;
}

// ------------------------------------------------------------------ Haus: Hülle, Zimmer, Böden, Treppe, Wanddeko
export function drawShell(g, S) {
  const x0 = HX, x1 = HX + HW, t = S.t, day = S.day;
  // Garten
  g.fillStyle = '#5f9a3c'; g.fillRect(-600, FY[0] + 4, 1800, 1600); g.fillStyle = '#4f8a32'; g.fillRect(-600, FY[0] + 4, 1800, 3);
  for (const [bx, s] of [[60, 1], [84, 0.7], [640, 1.1], [668, 0.75]]) { g.fillStyle = '#3f7d2c'; g.beginPath(); g.arc(bx, FY[0] + 2, 13 * s, Math.PI, 0); g.arc(bx + 11 * s, FY[0] + 2, 9 * s, Math.PI, 0); g.fill(); }
  g.fillStyle = '#7a5234'; g.fillRect(34, FY[0] - 46, 6, 50); g.fillStyle = '#3f8a3a'; g.beginPath(); g.arc(37, FY[0] - 58, 22, 0, TAU); g.arc(24, FY[0] - 46, 14, 0, TAU); g.arc(51, FY[0] - 48, 15, 0, TAU); g.fill();
  g.fillStyle = '#c9c2b6'; g.fillRect(x1 + 5, FY[0] + 2, 110, 4); // Weg zur Haustür
  g.fillStyle = '#5d4b3d'; g.fillRect(626, FY[0] - 22, 3, 26); rr(g, 619, FY[0] - 30, 17, 10, 3, '#c62828'); // Briefkasten
  // Dach + Schornstein
  g.fillStyle = '#6d3a2c'; g.fillRect(x0 + 92, 22, 22, 26);
  if (S.smoke) { g.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 4; i++) { const u = (t * 0.4 + i / 4) % 1; g.globalAlpha = (1 - u) * 0.6; g.beginPath(); g.arc(x0 + 103 + Math.sin(u * 5 + i) * 6, 20 - u * 26, 4 + u * 6, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  g.fillStyle = '#8d3b2b'; g.beginPath(); g.moveTo(x0 - 16, TOP); g.lineTo(x0 + 56, 26); g.lineTo(x1 - 56, 26); g.lineTo(x1 + 16, TOP); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.13)'; for (let i = 0; i < 4; i++) g.fillRect(x0 - 10 + i * 13, TOP - 6 - i * 7, x1 - x0 + 20 - i * 26, 1.5);
  // Zimmer
  for (let f = 1; f >= 0; f--) for (let r = 0; r < 3; r++) {
    const rx = x0 + r * RW, ry = f ? TOP : FY[1] + 6, yb = FY[f] - DZ, ri = f ? r : 3 + r;
    g.fillStyle = WALLS[ri][S.walls[ri] || 0]; g.fillRect(rx, ry, RW, yb - ry);
    g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(rx, yb - 12, RW, 12); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(rx, yb - 3, RW, 3); // Sockelleiste
    // Boden mit Tiefe
    const [c1, c2] = FLOORS[ri]; g.fillStyle = c1; g.fillRect(rx, yb, RW, DZ);
    g.fillStyle = c2;
    if (ri === 1 || ri === 3) { for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect(rx + i * 16, yb + j * DZ / 2, 16, DZ / 2); }
    else for (let i = 0; i < 3; i++) g.fillRect(rx, yb + 4 + i * 5, RW, 0.8);
    g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(rx, yb, RW, 2.5);
    // Fenster
    if (!(f === 0 && r === 2)) {
      const wx = rx + (ri === 3 ? 62 : ri === 4 ? 24 : ri === 1 ? 98 : 100), wy = ry + 14;
      g.fillStyle = `rgb(${40 + day * 150 | 0},${60 + day * 150 | 0},${110 + day * 125 | 0})`; g.fillRect(wx, wy, 38, 30);
      if (day > 0.4) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(wx + 12, wy + 9, 8, 3, 0, 0, TAU); g.fill(); }
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(wx, wy, 38, 30); g.beginPath(); g.moveTo(wx + 19, wy); g.lineTo(wx + 19, wy + 30); g.stroke();
      g.fillStyle = '#fff'; g.fillRect(wx - 3, wy + 30, 44, 3);
    }
  }
  // Decke/Boden-Platten und Wände
  g.fillStyle = '#8a6a44'; g.fillRect(x0, FY[1], HW, 6); g.fillStyle = '#6b4f30'; g.fillRect(x0, FY[1] + 4.5, HW, 1.5);
  g.fillStyle = '#74573a'; g.fillRect(x0 - 5, FY[0], HW + 10, 5);
  // Treppenöffnung in der Decke
  g.fillStyle = WALLS[5][S.walls[5] || 0]; g.fillRect(STAIR.x[0] + 6, FY[1] - 1, STAIR.x[1] - STAIR.x[0] + 2, 8);
  g.fillStyle = '#6d5a4a'; for (let r = 1; r < 3; r++) { g.fillRect(x0 + r * RW - 2, TOP, 4, FY[1] - DZ - TOP); g.fillRect(x0 + r * RW - 2, FY[1] + 6, 4, FY[0] - DZ - FY[1] - 6); }
  for (let f = 0; f < 2; f++) for (let r = 1; r < 3; r++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x0 + r * RW - 2, FY[f] - DZ, 4, DZ); } // Türschwellen
  g.fillStyle = '#5d4b3d'; g.fillRect(x0 - 5, TOP, 5, FY[0] - TOP + 5); g.fillRect(x1, TOP, 5, FY[0] - TOP + 5);
  // Wanddeko
  const y0 = FY[0] - DZ, y1 = FY[1] - DZ;
  if (S.has('pictures')) for (const [px, py, c] of [[214, y1 - 80, '#7cc6ff'], [312, y0 - 88, '#ffb38a'], [444, y1 - 84, '#b6e3a0']]) { g.fillStyle = '#5d3f2a'; g.fillRect(px, py, 22, 17); g.fillStyle = c; g.fillRect(px + 2, py + 2, 18, 13); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 14, py + 7, 2.2, 0, TAU); g.fill(); g.fillStyle = '#5a8f4a'; g.fillRect(px + 2, py + 11, 18, 4); }
  if (S.has('lights')) { for (let i = 0; i < 15; i++) { const lx = 276 + i * 11, ly = FY[1] + 11 + Math.sin(i / 14 * Math.PI) * 7; g.fillStyle = ['#ffd23f', '#ff8fb1', '#8fd3ff', '#b2ff8f'][i % 4]; g.globalAlpha = S.power ? 0.6 + 0.4 * Math.sin(t * 3 + i) : 0.25; g.beginPath(); g.arc(lx, ly, 2, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  if (S.has('balloons')) for (const [bx, by, c, i] of [[282, y0 - 62, '#ff4fa3', 0], [296, y0 - 74, '#ffd23f', 1], [384, y0 - 86, '#3ee6b4', 2], [396, y0 - 70, '#7cc6ff', 3], [120, y0 - 78, '#ff8f3f', 4]]) { const sw = Math.sin(t * 1.5 + i) * 2; g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(bx + sw, by + 9); g.quadraticCurveTo(bx - 2, by + 24, bx, by + 34); g.stroke(); g.fillStyle = c; g.beginPath(); g.ellipse(bx + sw, by, 7, 9, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(bx + sw - 2, by - 3, 1.8, 3, -0.4, 0, TAU); g.fill(); }
  if (S.has('rug')) { g.fillStyle = '#7fa8c9'; g.beginPath(); g.ellipse(196, FY[1] - 5, 56, 5.5, 0, 0, TAU); g.fill(); g.strokeStyle = '#5f88a9'; g.lineWidth = 1; g.beginPath(); g.ellipse(196, FY[1] - 5, 46, 3.6, 0, 0, TAU); g.stroke(); }
  g.fillStyle = '#c96b4a'; g.beginPath(); g.ellipse(352, FY[0] - 5, 62, 6, 0, 0, TAU); g.fill(); g.strokeStyle = '#a9553a'; g.lineWidth = 1; g.beginPath(); g.ellipse(352, FY[0] - 5, 52, 4, 0, 0, TAU); g.stroke();
  // Fernseher (hängt an der Wand)
  const big = S.has('bigtv'), tw = big ? 58 : 44, th = big ? 34 : 26, tx = 398 - tw / 2 + (big ? -2 : 0), ty = y0 - 86;
  rr(g, tx, ty, tw, th, 2, '#1b1b20'); g.fillStyle = S.tvOn && S.power ? `hsl(${(t * 70) % 360},65%,58%)` : '#2f3b47'; g.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
  if (S.tvOn && S.power) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(tx + 2 + ((t * 30) % (tw - 10)), ty + 2, 6, th - 4); }
  // Treppe
  g.strokeStyle = '#7a5a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(STAIR.x[0] - 8, laneY(0, 0.3)); g.lineTo(STAIR.x[1] - 4, laneY(1, 0.3) + 6); g.stroke();
  for (let i = 0; i < 10; i++) { const u = i / 9.5; g.fillStyle = i % 2 ? '#a07a50' : '#b08a5c'; g.fillRect(STAIR.x[0] - 6 + (STAIR.x[1] - STAIR.x[0]) * u, laneY(0, 0.4) + (laneY(1, 0.4) - laneY(0, 0.4)) * u - 4, 11, 4.5); }
  g.strokeStyle = '#5d4b3d'; g.lineWidth = 2; g.beginPath(); g.moveTo(STAIR.x[0] + 2, laneY(0, 0.4) - 30); g.lineTo(STAIR.x[1] + 4, laneY(1, 0.4) - 30); g.stroke();
  for (let i = 0; i < 4; i++) { const u = i / 3; g.beginPath(); g.moveTo(STAIR.x[0] + 2 + 52 * u, laneY(0, 0.4) + (laneY(1, 0.4) - laneY(0, 0.4)) * u - 30); g.lineTo(STAIR.x[0] + 2 + 52 * u, laneY(0, 0.4) + (laneY(1, 0.4) - laneY(0, 0.4)) * u - 3); g.stroke(); }
  // Staubsauger-Station
  rr(g, 437, y0 - 12, 14, 12, 2, '#eceff1'); g.fillStyle = '#263238'; g.fillRect(443, y0 - 50, 2.4, 40); rr(g, 440, y0 - 34, 8, 16, 3, '#2bb3d9');
  if (S.has('plants')) { emoji(g, '🪴', 266, y1 - 12, 19); emoji(g, '🌿', 428, y0 - 9, 15); emoji(g, '🪴', 566, y0 - 86, 13); g.fillStyle = '#8a6a44'; g.fillRect(556, y0 - 80, 20, 2.5); }
}

// ------------------------------------------------------------------ Möbel: hinterer Teil (y = Standlinie des Möbels)
export const BACK = {
  fridge(g, y, S) { rr(g, 113, y - 66, 30, 66, 3, '#e9edf0'); g.fillStyle = '#c9d2d8'; g.fillRect(113, y - 42, 30, 1.5); g.fillStyle = '#90a4ae'; g.fillRect(139, y - 60, 2, 12); g.fillRect(139, y - 36, 2, 14); if (S.users('fridge').length) { g.fillStyle = 'rgba(255,250,200,0.55)'; g.fillRect(143, y - 64, 5, 62); } },
  stove(g, y, S) {
    g.fillStyle = '#d9d2c4'; g.fillRect(149, y - 34, 52, 34); g.fillStyle = '#8a8378'; g.fillRect(148, y - 37, 54, 3.5); g.fillStyle = '#2b2b2b'; g.fillRect(152, y - 38.5, 28, 2);
    rr(g, 154, y - 27, 24, 19, 2, '#3b3b40'); g.fillStyle = S.users('stove').length ? '#ff9a3c' : '#55555c'; g.fillRect(157, y - 24, 18, 12); g.fillStyle = '#c9c4bc'; g.fillRect(184, y - 28, 14, 2); g.fillRect(184, y - 18, 14, 2);
    if (S.users('stove').length || S.fire) { rr(g, 158, y - 46, 17, 8, 2, '#6f7a85'); g.fillStyle = '#6f7a85'; g.fillRect(174, y - 44, 8, 2); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(163 + i * 4, y - 52 - ((S.t * 14 + i * 5) % 16), 2.2, 0, TAU); g.fill(); } }
    if (S.fire) for (let i = 0; i < 5; i++) emoji(g, '🔥', 158 + i * 6 + Math.sin(S.t * 9 + i) * 2, y - 52 - Math.abs(Math.sin(S.t * 6 + i)) * 10, 13 + (i % 2) * 4);
  },
  coffee(g, y) { rr(g, 184, y - 57, 14, 20, 3, '#2b2b2b'); g.fillStyle = '#c62828'; g.fillRect(186, y - 54, 10, 4); g.fillStyle = '#fff'; g.fillRect(188, y - 45, 6, 6); },
  bowl(g, y, S) { g.fillStyle = '#c62828'; g.beginPath(); g.ellipse(208, y - 2, 9, 4, 0, 0, TAU); g.fill(); g.fillStyle = S.catFood > 8 ? '#8d6e63' : '#7a1f1f'; g.beginPath(); g.ellipse(208, y - 3.5, 6, 2, 0, 0, TAU); g.fill(); },
  table(g, y) { for (const [cx, d] of [[222, -1], [258, 1]]) { g.fillStyle = '#8a6240'; g.fillRect(cx + d * 6 - 1.5, y - 34, 3, 34); rr(g, cx - 7, y - 17, 14, 3.5, 1.5, '#a07a50'); g.fillRect(cx - d * 6 - 1.5, y - 15, 3, 15); } },
  bar(g, y) { g.fillStyle = '#7a5234'; g.fillRect(275, y - 62, 26, 62); g.fillStyle = '#5d3f2a'; for (let r = 0; r < 3; r++) g.fillRect(275, y - 43 + r * 19, 26, 2); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { g.fillStyle = ['#2e7d32', '#f6d64a', '#8e2b2b'][(r + i) % 3]; g.fillRect(278 + i * 8, y - 57 + r * 19, 5, 13); g.fillRect(279.5 + i * 8, y - 60 + r * 19, 2, 4); } },
  sofa(g, y) { rr(g, 301, y - 38, 78, 26, 9, '#c4501f'); rr(g, 298, y - 18, 84, 18, 6, '#d9662b'); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(339, y - 36, 1.5, 20); rr(g, 303, y - 21, 37, 7, 3, '#e87a3c'); rr(g, 341, y - 21, 37, 7, 3, '#e87a3c'); },
  stereo(g, y, S) { g.fillStyle = '#5d3f2a'; g.fillRect(403, y - 40, 26, 40); g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(416, y - 27, 6.5 + (S.music ? Math.sin(S.t * 20) * 1.2 : 0), 0, TAU); g.arc(416, y - 10, 4.5, 0, TAU); g.fill(); g.fillStyle = S.music ? '#3ee6b4' : '#555'; g.fillRect(406, y - 38, 4, 2);
    if (S.music) { g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (S.t * 0.8 + i / 3) % 1; g.globalAlpha = 1 - u; g.fillText(i % 2 ? '♪' : '♫', 416 + Math.sin(u * 6 + i) * 10, y - 46 - u * 30); } g.globalAlpha = 1; } },
  tree(g, y, S) { g.fillStyle = '#7a5234'; g.fillRect(476, y - 10, 4, 10); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#2e7d32' : '#388e3c'; g.beginPath(); g.moveTo(478, y - 76 + i * 14); g.lineTo(478 - 9 - i * 4.5, y - 50 + i * 14); g.lineTo(478 + 9 + i * 4.5, y - 50 + i * 14); g.fill(); }
    for (let i = 0; i < 9; i++) { g.fillStyle = ['#ffd23f', '#e53935', '#8fd3ff'][i % 3]; g.globalAlpha = S.power ? 0.65 + 0.35 * Math.sin(S.t * 4 + i * 2) : 0.4; g.beginPath(); g.arc(478 + Math.sin(i * 2.4) * (5 + i * 1.6), y - 60 + i * 5.8, 1.9, 0, TAU); g.fill(); } g.globalAlpha = 1; emoji(g, '⭐', 478, y - 78, 11);
    if (S.gifts) { emoji(g, '🎁', 466, y - 6, 12); emoji(g, '🎁', 490, y - 5, 10); } },
  yoga(g, y) { rr(g, 451, y - 3, 38, 4.5, 2, '#9c6bd6'); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(455, y - 2, 30, 1); },
  fuse(g, y, S) { rr(g, 445, y - 76, 14, 18, 2, '#b8bec4'); g.fillStyle = S.power ? '#3ee6b4' : '#e53935'; g.fillRect(448, y - 73, 3, 3); g.fillStyle = '#555'; for (let i = 0; i < 3; i++) g.fillRect(447 + i * 4, y - 67, 2.5, 6); if (!S.power && Math.floor(S.t * 3) % 2) emoji(g, '⚡', 452, y - 84, 11); },
  door(g, y, S) { g.fillStyle = '#7a4a2a'; g.fillRect(572, y - 68, 20, 68); g.fillStyle = '#6a3d20'; g.fillRect(575, y - 63, 14, 26); g.fillRect(575, y - 32, 14, 26); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(576, y - 34, 1.8, 0, TAU); g.fill(); if (S.pkg) emoji(g, '📦', 566, y - 5 + Math.abs(Math.sin(S.t * 4)) * -2, 15); },
  wardrobe(g, y, S) { g.fillStyle = '#9c7650'; g.fillRect(115, y - 68, 30, 68); g.fillStyle = '#7a5a3a'; g.fillRect(129.3, y - 66, 1.4, 64); g.fillStyle = '#ffd23f'; g.fillRect(126, y - 36, 2, 5); g.fillRect(132, y - 36, 2, 5); if (S.users('wardrobe').length) { g.fillStyle = '#3a2a1c'; g.fillRect(131, y - 66, 13, 64); for (let i = 0; i < 3; i++) { g.fillStyle = ['#f28fb8', '#2c3157', '#d79a2b'][i]; g.fillRect(133 + i * 3.5, y - 60, 3, 26); } } },
  bed(g, y, S) {
    const box = S.has('boxbed'), bh = box ? 20 : 16;
    g.fillStyle = box ? '#4a4f57' : '#7a5234'; rr(g, 148, y - bh - 22, 7, bh + 22, 3, g.fillStyle); g.fillStyle = box ? '#5a6068' : '#8a6240'; g.fillRect(152, y - bh + 5, 86, bh - 5); g.fillRect(234, y - bh - 3, 4, bh + 3);
    rr(g, 153, y - bh - 3, 82, 9, 4, '#f4f1ea'); rr(g, 156, y - bh - 9, 21, 8, 4, '#fff'); rr(g, 158, y - bh - 12, 19, 7, 3.5, '#f7f3ea');
    if (!S.users('bed').length) { rr(g, 180, y - bh - 5, 55, 10, 4, '#e06a8a'); g.fillStyle = '#f1a7ba'; g.fillRect(180, y - bh - 5, 5, 10); }
  },
  easel(g, y, S) { g.strokeStyle = '#8a6240'; g.lineWidth = 2; g.beginPath(); g.moveTo(248, y); g.lineTo(256, y - 50); g.lineTo(264, y); g.moveTo(256, y - 50); g.lineTo(260, y - 2); g.stroke(); g.fillStyle = '#fff'; g.fillRect(246, y - 45, 20, 25); g.strokeStyle = '#c9c2b6'; g.lineWidth = 0.6; g.strokeRect(246, y - 45, 20, 25);
    const n = S.paintP || 0; if (n > 0) { g.save(); g.beginPath(); g.rect(246, y - 45, 20, 25); g.clip(); g.fillStyle = '#8fd3ff'; g.fillRect(246, y - 45, 20, 25 * Math.min(1, n * 3)); if (n > 0.33) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(261, y - 39, 3.4, 0, TAU); g.fill(); } if (n > 0.55) { g.fillStyle = '#5a8f4a'; g.beginPath(); g.moveTo(246, y - 20); g.lineTo(253, y - 32); g.lineTo(260, y - 24); g.lineTo(266, y - 29); g.lineTo(266, y - 20); g.fill(); } if (n > 0.8) { g.fillStyle = '#ff8f3f'; g.fillRect(250, y - 25, 4, 5); } g.restore(); } },
  shower(g, y, S) { const rain = S.has('rain'); g.fillStyle = rain ? '#cfe8f3' : '#e3eef3'; g.fillRect(286, y - 82, 40, 82); g.fillStyle = 'rgba(0,0,0,0.05)'; for (let i = 0; i < 5; i++) g.fillRect(286, y - 82 + i * 17, 40, 1); g.fillStyle = '#90a4ae'; g.fillRect(rain ? 296 : 304, y - 80, rain ? 20 : 4, rain ? 3 : 6); g.fillStyle = '#d0dde4'; g.fillRect(286, y - 4, 40, 4); },
  sink(g, y) { g.fillStyle = '#b8d8e6'; rr(g, 343, y - 62, 20, 24, 3, '#9fb6c3'); rr(g, 345, y - 60, 16, 20, 2, '#d7eef7'); rr(g, 340, y - 28, 26, 9, 3, '#fff'); g.fillStyle = '#fff'; g.fillRect(350, y - 20, 6, 20); g.fillStyle = '#90a4ae'; g.fillRect(352, y - 33, 2, 6); g.fillRect(352, y - 33, 6, 2); },
  toilet(g, y) { rr(g, 391, y - 32, 8, 18, 2, '#fff'); rr(g, 378, y - 18, 18, 18, 5, '#fff'); rr(g, 376, y - 20, 20, 4, 2, '#eef3f5'); },
  basket(g, y) { g.fillStyle = '#c8a26a'; g.beginPath(); g.moveTo(408, y - 20); g.lineTo(426, y - 20); g.lineTo(424, y); g.lineTo(410, y); g.fill(); g.strokeStyle = '#a07a50'; g.lineWidth = 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(409, y - 15 + i * 5); g.lineTo(425, y - 15 + i * 5); g.stroke(); } g.fillStyle = '#f28fb8'; g.beginPath(); g.ellipse(414, y - 21, 5, 2.6, 0, 0, TAU); g.fill(); g.fillStyle = '#8fd3ff'; g.beginPath(); g.ellipse(421, y - 21.5, 4, 2.4, 0, 0, TAU); g.fill(); },
  desk(g, y) { g.fillStyle = '#3a3f4a'; g.fillRect(452, y - 36, 3, 36); rr(g, 451, y - 19, 18, 4, 2, '#4a5060'); g.fillStyle = '#3a3f4a'; g.fillRect(466, y - 16, 2.5, 16); },
  shelf(g, y) { g.fillStyle = '#b8bec4'; g.fillRect(512, y - 70, 3, 70); g.fillRect(539, y - 70, 3, 70); for (let r = 0; r < 3; r++) { g.fillStyle = '#b8bec4'; g.fillRect(512, y - 62 + r * 21, 30, 2.5); for (let i = 0; i < 5; i++) { g.fillStyle = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'][(i + r) % 5]; g.fillRect(515.5 + i * 4.6, y - 75 + r * 21 + (i % 2), 4, 13 - (i % 2)); } } g.fillStyle = '#b8bec4'; g.fillRect(512, y - 2.5, 30, 2.5); },
  scratch(g, y) { g.fillStyle = '#c8a26a'; g.fillRect(573.5, y - 46, 5, 46); g.strokeStyle = '#a8854f'; g.lineWidth = 0.7; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(573.5, y - 42 + i * 4.6); g.lineTo(578.5, y - 44 + i * 4.6); g.stroke(); } rr(g, 563, y - 50, 26, 6, 3, '#a07a50'); rr(g, 565, y - 5, 22, 5, 2, '#a07a50'); g.strokeStyle = '#d55b8f'; g.lineWidth = 1; g.beginPath(); g.moveTo(566, y - 44); g.lineTo(566, y - 34); g.stroke(); g.fillStyle = '#d55b8f'; g.beginPath(); g.arc(566, y - 32, 2.2, 0, TAU); g.fill(); },
};

// ------------------------------------------------------------------ Möbel: vorderer Teil (verdeckt nur, wer das Möbel benutzt)
export const FRONT = {
  table(g, y, S) {
    g.fillStyle = '#8a6240'; g.fillRect(224, y - 26, 3, 26); g.fillRect(253, y - 26, 3, 26); rr(g, 218, y - 29, 44, 4.5, 2, '#b08a5c'); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(218, y - 25, 44, 1.2);
    const m = S.meal; if (m) for (let i = 0; i < Math.min(2, m.portions); i++) { const px = 229 + i * 22; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(px, y - 30, 8, 2.4, 0, 0, TAU); g.fill(); emoji(g, m.icon, px, y - 35, 10); }
    if (m && m.portions > 2) { rr(g, 235, y - 38, 10, 9, 2, '#6f7a85'); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(238 + i * 4, y - 42 - ((S.t * 10 + i * 6) % 10), 1.6, 0, TAU); g.fill(); } }
    if (S.cake) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(240, y - 30, 11, 2.6, 0, 0, TAU); g.fill(); g.fillStyle = '#f7b6cf'; g.fillRect(232, y - 40, 16, 10); g.fillStyle = '#fff'; g.fillRect(232, y - 41, 16, 3); for (let i = 0; i < 4; i++) { g.fillStyle = '#ffd23f'; g.fillRect(234.2 + i * 3.8, y - 46, 1.1, 5); if (S.cake > 1) { g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(234.8 + i * 3.8, y - 47.5 + Math.sin(S.t * 12 + i) * 0.5, 1.4, 0, TAU); g.fill(); } } }
  },
  sofa(g, y) { rr(g, 294, y - 30, 11, 30, 5, '#c4501f'); rr(g, 375, y - 30, 11, 30, 5, '#c4501f'); },
  bed(g, y, S) { if (!S.users('bed').length) return; const bh = S.has('boxbed') ? 20 : 16; rr(g, 186, y - bh - 13, 50, 17, 6, '#e06a8a'); g.fillStyle = '#f1a7ba'; rr(g, 184, y - bh - 13, 8, 17, 4, '#f1a7ba'); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(192, y - bh - 2, 44, 2); },
  shower(g, y, S) {
    const on = S.users('shower').length > 0;
    g.fillStyle = on ? 'rgba(214,236,246,0.78)' : 'rgba(214,236,246,0.28)'; g.fillRect(286, y - 78, 40, 78);
    g.strokeStyle = '#9fb6c3'; g.lineWidth = 2; g.strokeRect(286, y - 82, 40, 82); g.fillStyle = '#9fb6c3'; g.fillRect(305, y - 82, 1.5, 82);
    if (on) { g.strokeStyle = 'rgba(120,190,255,0.9)'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { const yy = y - 76 + ((S.t * 90 + i * 13) % 72); g.beginPath(); g.moveTo(290 + i * 5, yy); g.lineTo(289 + i * 5, yy + 6); g.stroke(); } g.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 3; i++) { const u = (S.t * 0.5 + i / 3) % 1; g.globalAlpha = 0.6 * (1 - u); g.beginPath(); g.arc(296 + i * 10, y - 84 - u * 14, 5 + u * 4, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  },
  desk(g, y, S) {
    rr(g, 468, y - 31, 40, 4.5, 2, '#8a8378'); g.fillStyle = '#d6301f'; g.fillRect(471, y - 27, 2.5, 27); g.fillRect(503, y - 27, 2.5, 27);
    g.fillStyle = '#c9c4bc'; g.fillRect(480, y - 33, 15, 2); g.save(); g.translate(494, y - 33); g.rotate(-0.25); g.fillStyle = '#c9c4bc'; g.fillRect(-1, -13, 2.4, 13); g.fillStyle = S.users('desk').length && S.power ? '#bfe6ff' : '#7f8a94'; g.fillRect(-2.6, -12, 1.8, 11); g.restore();
    emoji(g, '☕', 503, y - 36, 7);
  },
  toilet() {},
};

/** Schwebender Punkt (Nachtlicht je Zimmer): Zimmer ohne wache Bewohner werden nachts dunkler. */
export function drawDark(g, S) {
  for (let ri = 0; ri < 6; ri++) {
    const a = S.dark[ri]; if (a <= 0.01) continue;
    const f = ri < 3 ? 1 : 0, r = ri % 3, rx = HX + r * RW, ry = f ? TOP : FY[1] + 6;
    g.fillStyle = `rgba(8,12,44,${a})`; g.fillRect(rx, ry, RW, FY[f] - ry);
  }
}

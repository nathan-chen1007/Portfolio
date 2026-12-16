// The six pictures on the cube, drawn at load so nothing needs downloading.
import SPY from './spy.js';

const N = 1536;
const face = (bg, draw) => {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, N, N);
  draw(g);
  return c;
};
const box = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

// Ciena: many threads, one lock.
const ciena = () => face('#d4001c', (g) => {
  const n = 9, mid = N / 2;
  g.lineWidth = 46;
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * N / n, m = mid + (i - (n - 1) / 2) * 10;
    g.strokeStyle = i === 3 ? '#ffd500' : '#ffffff';
    g.beginPath();
    g.moveTo(-20, y);
    g.bezierCurveTo(430, y, 420, m, mid, m);
    g.bezierCurveTo(N - 420, m, N - 430, y, N + 20, y);
    g.stroke();
  }
  g.strokeStyle = '#000000'; g.lineWidth = 78;
  g.beginPath(); g.arc(mid, mid - 170, 150, Math.PI, 0); g.lineTo(mid + 150, mid - 60); g.moveTo(mid - 150, mid - 170); g.lineTo(mid - 150, mid - 60); g.stroke();
  box(g, mid - 250, mid - 120, 500, 410, 60, '#000000');
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(mid, mid + 40, 62, 0, 7); g.fill();
  g.beginPath(); g.moveTo(mid - 28, mid + 60); g.lineTo(mid + 28, mid + 60); g.lineTo(mid + 52, mid + 205); g.lineTo(mid - 52, mid + 205); g.fill();
});

// Portage: its real ranking for Canadian honey, as shipping containers.
const portage = () => face('#0a3fd6', (g) => {
  const rows = [['Japan', 75, '#ffd500', '#000'], ['Netherlands', 61], ['UK', 59], ['Germany', 58], ['Australia', 56], ['China', 53]];
  const h = N / rows.length;
  rows.forEach(([name, score, col = '#ffffff', ink = '#0a3fd6'], i) => {
    const w = N * (0.62 + (score - 53) / 22 * 0.38), y = i * h + 8, hh = h - 16;
    box(g, -30, y, w + 30, hh, 14, col);
    g.fillStyle = 'rgba(0,0,0,.08)';
    for (let x = 24; x < w - 60; x += 44) g.fillRect(x, y + 22, 16, hh - 44);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w - 34, y, 8, hh);
    const fs = 132;
    g.font = `800 ${fs}px Rubik, Arial, sans-serif`;
    g.textBaseline = 'middle';
    const tw = g.measureText(name).width;
    box(g, 40, y + 34, tw + 56, hh - 68, 10, col);
    g.fillStyle = ink;
    g.fillText(name, 66, y + hh / 2 + 8);
  });
});

// FAIR: its ring-buffer algorithm on a year of SPY.
const fair = () => face('#00b865', (g) => {
  const n = 20, ring = new Array(n), lo = 622, hi = 790;
  let head = 0, count = 0, pv = 0, vol = 0;
  const X = (i) => i / (SPY.length - 1) * N, Y = (v) => N - (v - lo) / (hi - lo) * N, avg = [];
  SPY.forEach((b, i) => {
    if (count === n) { const o = ring[head]; pv -= o[1] * o[2]; vol -= o[2]; ring[head] = b; head = (head + 1) % n; }
    else ring[count++] = b;
    pv += b[1] * b[2]; vol += b[2];
    avg.push([X(i), Y(pv / vol)]);
  });
  g.fillStyle = '#008a4b';
  g.beginPath(); g.moveTo(0, N); avg.forEach((p) => g.lineTo(...p)); g.lineTo(N, N); g.fill();
  g.lineJoin = 'round';
  const line = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };
  line(avg, '#ffffff', 40);
});

// Compiler: real MIPS instructions, each 32-bit word wrapped onto two rows, opcode in white.
const compiler = () => face('#ff6a13', (g) => {
  const words = [0x27bdffe0, 0xafbf001c, 0xafb00018, 0x00808021, 0x1200000a, 0x2604ffff, 0x0c100000, 0x00000000];
  const cw = N / 16, pad = 11;
  words.forEach((w, r) => {
    for (let b = 0; b < 32; b++) {
      const on = (w >>> (31 - b)) & 1, x = (b % 16) * cw, y = (r * 2 + (b >> 4)) * cw;
      if (on) box(g, x + pad, y + pad, cw - 2 * pad, cw - 2 * pad, 10, b < 6 ? '#ffffff' : '#000000');
    }
  });
});

// Watopoly: a board and two dice.
const watopoly = () => face('#ffd500', (g) => {
  const corner = 224, cell = (N - 2 * corner) / 9;
  const groups = [...Array(4)].flatMap((_, s) => [1, 0, 1, 0, 0, 1, 0, 1, 1].map((on) => on && ['#d4001c', '#0a3fd6', '#00964f', '#ffffff'][s]));
  for (let s = 0; s < 4; s++) {
    g.save();
    g.translate(N / 2, N / 2); g.rotate(s * Math.PI / 2); g.translate(-N / 2, -N / 2);
    for (let i = 0; i < 9; i++) {
      const c = groups[s * 9 + i], x = N - corner - (i + 1) * cell, y = N - corner;
      if (c) { g.fillStyle = c; g.fillRect(x, y, cell, 78); }
      g.fillStyle = '#000'; g.fillRect(x - 3, y, 6, corner);
    }
    g.fillStyle = '#000'; g.fillRect(0, N - corner - 6, N, 12); g.fillRect(N - corner - 5, N - corner, 10, corner);
    g.restore();
  }
  const die = (x, y, a, pips) => {
    g.save(); g.translate(x, y); g.rotate(a);
    box(g, -195, -195, 390, 390, 70, '#000');
    g.fillStyle = '#fff';
    pips.forEach(([u, v]) => { g.beginPath(); g.arc(u * 105, v * 105, 40, 0, 7); g.fill(); });
    g.restore();
  };
  die(575, 660, -0.3, [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]);
  die(975, 895, 0.24, [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]);
});

// Offline: one octave.
const piano = () => face('#ffffff', (g) => {
  const w = N / 7;
  g.fillStyle = '#0a3fd6'; g.fillRect(4 * w, 0, w, N);
  g.fillStyle = '#000';
  for (let i = 1; i < 7; i++) g.fillRect(i * w - 6, 0, 12, N);
  [1, 2, 4, 5, 6].forEach((i) => box(g, i * w - 68, -40, 136, 960, 22, '#000'));
});

// Order: +x, -x, +y, -y, +z, -z
export const COLOURS = ['#d4001c', '#ff6a13', '#ffffff', '#ffd500', '#00b865', '#0a3fd6'];
export const draw = () => [ciena(), compiler(), piano(), watopoly(), fair(), portage()];

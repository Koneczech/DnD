// Pavučina: razítko, které se samo přichytí ke stěnám. Z místa kliknutí vede vlákna do stran;
// každé končí o stěnu, nebo v plné délce. Mezi vlákny se napnou prověšené kruhy.
// Stačí kliknout doprostřed chodby nebo do rohu, tvar se přizpůsobí.

import { JEMNOST } from './model.js';
import { nahoda } from './sum.js';

/** Délka paprsku v políčkách, než narazí na skálu (nejvýš max). */
function dosahPaprsku(jeskyne, w, h, x, y, uhel, max) {
  const krok = 0.2 / JEMNOST;
  const dx = Math.cos(uhel);
  const dy = Math.sin(uhel);
  for (let d = 0; d <= max; d += krok) {
    const bx = Math.floor((x + dx * d) * JEMNOST);
    const by = Math.floor((y + dy * d) * JEMNOST);
    if (bx < 0 || by < 0 || bx >= w || by >= h || jeskyne[by * w + bx] !== 1) return Math.max(0, d - krok);
  }
  return max;
}

/**
 * Geometrie pavučiny v políčkách: { stred, vlakna: [[x, y]], kruhy: [[[x1, y1, cx, cy, x2, y2], …]] }.
 * Kruh je řada kvadratických křivek (začátek, řídicí bod, konec). Mimo jeskyni vrací null.
 */
export function geometriePavuciny(pavucina, jeskyne, w, h) {
  const { x, y, r } = pavucina;
  const bx = Math.floor(x * JEMNOST);
  const by = Math.floor(y * JEMNOST);
  if (bx < 0 || by < 0 || bx >= w || by >= h || jeskyne[by * w + bx] !== 1) return null;
  const rnd = nahoda(pavucina.semeno || 1);
  const pocet = 7 + Math.floor(rnd() * 4);
  const zaklad = rnd() * Math.PI * 2;
  const vlakna = [];
  for (let i = 0; i < pocet; i++) {
    const uhel = zaklad + (i + (rnd() - 0.5) * 0.5) * (Math.PI * 2 / pocet);
    const delka = dosahPaprsku(jeskyne, w, h, x, y, uhel, r * (0.8 + rnd() * 0.25));
    vlakna.push({ uhel, delka });
  }
  const pocetKruhu = 4 + Math.floor(rnd() * 3);
  const kruhy = [];
  for (let k = 0; k < pocetKruhu; k++) {
    const podil = ((k + 1) / (pocetKruhu + 1)) * (0.92 + rnd() * 0.1);
    const useky = [];
    for (let i = 0; i < pocet; i++) {
      const a = vlakna[i];
      const b = vlakna[(i + 1) % pocet];
      const da = a.delka * podil;
      const db = b.delka * podil;
      if (da < 0.08 || db < 0.08) continue;
      const x1 = x + Math.cos(a.uhel) * da;
      const y1 = y + Math.sin(a.uhel) * da;
      const x2 = x + Math.cos(b.uhel) * db;
      const y2 = y + Math.sin(b.uhel) * db;
      const proves = 0.82 + rnd() * 0.06;
      useky.push([x1, y1, x + ((x1 + x2) / 2 - x) * proves, y + ((y1 + y2) / 2 - y) * proves, x2, y2]);
    }
    kruhy.push(useky);
  }
  return {
    stred: [x, y],
    vlakna: vlakna.map((v) => [x + Math.cos(v.uhel) * v.delka, y + Math.sin(v.uhel) * v.delka]),
    kruhy,
  };
}

/** Nakreslí pavučinu do 2D kontextu. px = pixelů na políčko, skryta = vidí jen DM (čárkovaně). */
export function kreslitPavucinu(ctx, geo, px, { skryta = false, sila = 1 } = {}) {
  if (!geo) return;
  const [sx, sy] = geo.stred;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = skryta ? 'rgba(240, 190, 120, 0.85)' : 'rgba(232, 236, 246, 0.8)';
  ctx.lineWidth = Math.max(0.6, px * 0.035) * sila;
  if (skryta) ctx.setLineDash([px * 0.12, px * 0.1]);
  ctx.beginPath();
  for (const [vx, vy] of geo.vlakna) {
    ctx.moveTo(sx * px, sy * px);
    ctx.lineTo(vx * px, vy * px);
  }
  ctx.stroke();
  ctx.lineWidth = Math.max(0.5, px * 0.025) * sila;
  ctx.beginPath();
  for (const kruh of geo.kruhy) {
    for (const [x1, y1, cx, cy, x2, y2] of kruh) {
      ctx.moveTo(x1 * px, y1 * px);
      ctx.quadraticCurveTo(cx * px, cy * px, x2 * px, y2 * px);
    }
  }
  ctx.stroke();
  ctx.restore();
}

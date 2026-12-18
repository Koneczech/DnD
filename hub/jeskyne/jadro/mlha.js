// Mlha války: maska odkrytých buněk (1 = hráči vidí). Odkrývá se štětcem (model.malovatKruh)
// nebo z bodu: jen to, co je z místa vidět, do dosahu světla. Za roh chodby se nedohlédne.

import { rozsirit, sloucit } from './model.js';

const JE_SKALA = (jeskyne, w, h, x, y) => x < 0 || y < 0 || x >= w || y >= h || jeskyne[y * w + x] !== 1;

/**
 * Buňky viditelné z bodu (cx, cy) do vzdálenosti dosah (vše v buňkách).
 * Paprsky se zastaví o první buňku skály; ta se ještě započítá (stěna je vidět).
 * Přes roh, kde se dotýkají dvě buňky skály, paprsek neprojde.
 * Vrací Uint8Array stejné velikosti jako maska (1 = vidět).
 */
export function viditelnostZBodu(jeskyne, w, h, cx, cy, dosah) {
  const videt = new Uint8Array(w * h);
  const maxDosah = Math.min(dosah, Math.hypot(w, h));
  const paprsku = Math.min(4000, Math.max(360, Math.ceil(2 * Math.PI * maxDosah * 2)));
  const krok = 0.35;
  const sx = Math.floor(cx);
  const sy = Math.floor(cy);
  if (sx >= 0 && sy >= 0 && sx < w && sy < h) videt[sy * w + sx] = 1;
  for (let p = 0; p < paprsku; p++) {
    const uhel = (p / paprsku) * Math.PI * 2;
    const dx = Math.cos(uhel) * krok;
    const dy = Math.sin(uhel) * krok;
    let x = cx;
    let y = cy;
    let bx = sx;
    let by = sy;
    for (let ujito = 0; ujito <= maxDosah; ujito += krok) {
      x += dx;
      y += dy;
      const nx = Math.floor(x);
      const ny = Math.floor(y);
      if (nx === bx && ny === by) continue;
      if (nx !== bx && ny !== by && JE_SKALA(jeskyne, w, h, nx, by) && JE_SKALA(jeskyne, w, h, bx, ny)) break;
      bx = nx;
      by = ny;
      if (bx < 0 || by < 0 || bx >= w || by >= h) break;
      videt[by * w + bx] = 1;
      if (jeskyne[by * w + bx] !== 1) break;
    }
  }
  return videt;
}

/**
 * Odkryje v mlze, co je vidět z bodu. Kolem viditelné podlahy odkryje i pás skály široký `okraj`
 * buněk, aby byl vidět lem stěny. Vrací obdélník změny nebo null.
 */
export function odkrytZBodu(jeskyne, mlha, w, h, cx, cy, dosah, okraj = 3) {
  const videt = viditelnostZBodu(jeskyne, w, h, cx, cy, dosah);
  let zmena = null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!videt[i]) continue;
      if (!mlha[i]) { mlha[i] = 1; zmena = rozsirit(zmena, x, y); }
      if (jeskyne[i] !== 1) continue;
      for (let oy = -okraj; oy <= okraj; oy++) {
        for (let ox = -okraj; ox <= okraj; ox++) {
          const xx = x + ox;
          const yy = y + oy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h || ox * ox + oy * oy > okraj * okraj) continue;
          const j = yy * w + xx;
          if (jeskyne[j] === 1 || mlha[j]) continue;
          mlha[j] = 1;
          zmena = sloucit(zmena, { x0: xx, y0: yy, x1: xx, y1: yy });
        }
      }
    }
  }
  return zmena;
}

/** Obdélník odkrytých buněk, nebo null, když je vše zakryté. */
export function obdelnikOdkryteho(mlha, w, h) {
  let obd = null;
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) if (mlha[r + x]) obd = rozsirit(obd, x, y);
  }
  return obd;
}

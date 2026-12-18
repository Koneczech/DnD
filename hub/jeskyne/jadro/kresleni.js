// Vykreslení podkladu mapy po dlaždicích, inspirované generátory watabou: tmavá podlaha,
// světlý křídový lem, jinovatka ze zrnek do skály, voda s vlnkami u břehu, mřížka jen v jeskyni.
// Čistá funkce: dostane pole vzdálenosti a vrátí pixely RGBA. Plátno a DOM řeší aplikace.

import { JEMNOST } from './model.js';
import { vzorek } from './pole.js';
import { fbm, hash2, sum2 } from './sum.js';
import { vzdalenostKMrizce } from './mrizka.js';

export const PX = 32; // pixelů na políčko v podkladu

export const BARVY = {
  skala: [62, 61, 75],
  podlaha: [44, 43, 60],
  lem: [226, 232, 240],
  voda: [21, 22, 40],
  vlnky: [118, 128, 168],
  breh: [168, 178, 212],
  mrizka: [150, 152, 178],
};

const OKTAVY_OKRAJE = [[0.7, 0.2], [2.1, 0.085], [6.2, 0.032]];
const OKTAVY_VODY = [[1.1, 0.11], [3.4, 0.045]];
const JINOVATKA = 0.55; // jak daleko do skály sahají zrnka (v políčkách)

const omezit01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Pixely dlaždice podkladu.
 * @param {object} p
 * @param {Float32Array} p.poleJeskyne pole vzdálenosti jeskyně (buňky)
 * @param {Float32Array} p.poleVody pole vzdálenosti vody (buňky)
 * @param {number} p.w šířka v buňkách
 * @param {number} p.h výška v buňkách
 * @param {number} p.semeno semeno mapy
 * @param {string} p.mrizka 'ctverec' | 'hex'
 * @param {number} p.kryti krytí mřížky 0–100
 * @param {number} x0 levý okraj dlaždice v pixelech podkladu
 * @param {number} y0 horní okraj
 * @param {number} tw šířka dlaždice v pixelech
 * @param {number} th výška
 * @param {Uint8ClampedArray} [cil] pole RGBA o velikosti tw × th × 4
 */
export function vykreslitDlazdici(p, x0, y0, tw, th, cil = new Uint8ClampedArray(tw * th * 4)) {
  const { poleJeskyne, poleVody, w, h, semeno } = p;
  const kryti = omezit01((p.kryti ?? 40) / 100) * 0.55;
  const typ = p.mrizka || 'ctverec';
  const S = BARVY.skala;
  const P = BARVY.podlaha;
  const L = BARVY.lem;
  const V = BARVY.voda;
  let o = 0;
  for (let py = 0; py < th; py++) {
    const Y = y0 + py;
    const v = (Y + 0.5) / PX;
    for (let px = 0; px < tw; px++, o += 4) {
      const X = x0 + px;
      const u = (X + 0.5) / PX;
      const sdf = vzorek(poleJeskyne, w, h, u * JEMNOST, v * JEMNOST) / JEMNOST;
      if (sdf < -1.1) { // daleko ve skále
        cil[o] = S[0]; cil[o + 1] = S[1]; cil[o + 2] = S[2]; cil[o + 3] = 255;
        continue;
      }
      const f = sdf > 1.1 ? sdf : sdf + fbm(u, v, semeno, OKTAVY_OKRAJE);

      // Vnitřek: podlaha s texturou, stín u stěny, voda, mřížka.
      let ir = 0, ig = 0, ib = 0;
      if (f > -0.03) {
        const tex = sum2(u * 2.3, v * 2.3, semeno + 77) * 4 + sum2(u * 9, v * 9, semeno + 78) * 2.5;
        let r = P[0] + tex, g = P[1] + tex, b = P[2] + tex * 1.2;
        if (hash2(X >> 1, Y >> 1, semeno + 5) < 0.005) { r += 14; g += 14; b += 16; }
        if (f < 0.35) {
          const stin = (1 - f / 0.35) ** 2 * 9;
          r -= stin; g -= stin; b -= stin * 0.8;
        }
        const sdfV = vzorek(poleVody, w, h, u * JEMNOST, v * JEMNOST) / JEMNOST;
        if (sdfV > -0.5) {
          const fw = sdfV + fbm(u, v, semeno + 999, OKTAVY_VODY);
          const aw = omezit01((fw + 0.015) / 0.03);
          if (aw > 0) {
            const vt = sum2(u * 3, v * 3, semeno + 31) * 3;
            let wr = V[0] + vt, wg = V[1] + vt, wb = V[2] + vt * 1.4;
            for (const hladina of [0.2, 0.42]) {
              const a = omezit01(1 - Math.abs(fw - hladina) / 0.022) * 0.22;
              wr += (BARVY.vlnky[0] - wr) * a; wg += (BARVY.vlnky[1] - wg) * a; wb += (BARVY.vlnky[2] - wb) * a;
            }
            r += (wr - r) * aw; g += (wg - g) * aw; b += (wb - b) * aw;
          }
          const ab = omezit01(1 - Math.abs(fw - 0.03) / 0.022) * 0.5;
          if (ab > 0) { r += (BARVY.breh[0] - r) * ab; g += (BARVY.breh[1] - g) * ab; b += (BARVY.breh[2] - b) * ab; }
        }
        if (kryti > 0) {
          const d = vzdalenostKMrizce(typ, u, v) * PX;
          const a = omezit01(1 - (d - 0.35) / 0.9) * kryti;
          if (a > 0) { r += (BARVY.mrizka[0] - r) * a; g += (BARVY.mrizka[1] - g) * a; b += (BARVY.mrizka[2] - b) * a; }
        }
        ir = r; ig = g; ib = b;
      }

      // Vnějšek: skála se září a zrnky jinovatky u stěny.
      let or = S[0], og = S[1], ob = S[2];
      if (f < 0.03) {
        const t = omezit01(-f / JINOVATKA);
        const blizko = 1 - t;
        const zare = blizko ** 2.2 * 0.26;
        or += (L[0] - or) * zare; og += (L[1] - og) * zare; ob += (L[2] - ob) * zare;
        const pst = blizko ** 1.7 * 0.6;
        if (hash2(X, Y, semeno + 3) < pst * 0.55 || hash2(X >> 1, Y >> 1, semeno + 4) < pst * 0.3) {
          const a = 0.2 + 0.65 * blizko;
          or += (L[0] - or) * a; og += (L[1] - og) * a; ob += (L[2] - ob) * a;
        }
      }

      const af = omezit01((f + 0.012) / 0.024);
      let r = or + (ir - or) * af, g = og + (ig - og) * af, b = ob + (ib - ob) * af;
      const lem = omezit01(1 - (Math.abs(f) - 0.018) / 0.024);
      if (lem > 0) { r += (L[0] - r) * lem; g += (L[1] - g) * lem; b += (L[2] - b) * lem; }
      cil[o] = r; cil[o + 1] = g; cil[o + 2] = b; cil[o + 3] = 255;
    }
  }
  return cil;
}

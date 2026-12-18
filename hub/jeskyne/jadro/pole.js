// Znaménkové pole vzdálenosti nad maskou buněk: kladné uvnitř (jeskyně, voda), záporné venku,
// nula na hranici. Z něj vykreslování skládá okraj, lem a jinovatku stejné šířky všude.
// Přesná eukleidovská vzdálenost (Felzenszwalb & Huttenlocher), lineární čas.

const NEKONECNO = 1e20;

function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -NEKONECNO;
  z[1] = NEKONECNO;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = NEKONECNO;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Čtverec vzdálenosti každé buňky k nejbližší buňce, kde je cil(i) pravda. */
function ctverecVzdalenosti(w, h, jeCil) {
  const out = new Float64Array(w * h);
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let i = 0; i < w * h; i++) out[i] = jeCil(i) ? 0 : NEKONECNO;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) f[x] = out[r + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) out[r + x] = d[x];
  }
  return out;
}

/**
 * Pole vzdálenosti v buňkách. Okolí mapy se počítá jako skála (okraj plátna je stěna).
 * Hodnota buňky uvnitř = vzdálenost ke skále − ½, venku = −(vzdálenost k masce − ½),
 * takže mezi sousedními buňkami vnitřní/vnější prochází nulou přesně na jejich hranici.
 * Výsledek je oříznutý na ±limit (vykreslování dál nepotřebuje).
 */
export function poleVzdalenosti(maska, w, h, limit = 24) {
  const pw = w + 2;
  const ph = h + 2;
  const uvnitr = (i) => {
    const x = (i % pw) - 1;
    const y = ((i / pw) | 0) - 1;
    return x >= 0 && y >= 0 && x < w && y < h && maska[y * w + x] === 1;
  };
  const kVenku = ctverecVzdalenosti(pw, ph, (i) => !uvnitr(i));
  const kUvnitr = ctverecVzdalenosti(pw, ph, uvnitr);
  const pole = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pi = (y + 1) * pw + (x + 1);
      const hodnota = maska[y * w + x] === 1 ? Math.sqrt(kVenku[pi]) - 0.5 : -(Math.sqrt(kUvnitr[pi]) - 0.5);
      pole[y * w + x] = hodnota > limit ? limit : hodnota < -limit ? -limit : hodnota;
    }
  }
  return pole;
}

/** Bilineární vzorek pole v buňkových souřadnicích (střed buňky i je i + ½). Mimo mapu = −limit. */
export function vzorek(pole, w, h, x, y, mimo = -24) {
  const fx = x - 0.5;
  const fy = y - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const hodnota = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h ? mimo : pole[yy * w + xx]);
  const a = hodnota(x0, y0);
  const b = hodnota(x0 + 1, y0);
  const c = hodnota(x0, y0 + 1);
  const d = hodnota(x0 + 1, y0 + 1);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

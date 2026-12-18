// Deterministický šum podle souřadnic a semene mapy. Stejná mapa se vykreslí vždy stejně,
// v adminu i u hráčů, a dlaždice na sebe navazují.

export function hash2(x, y, semeno) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(semeno | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const hladko = (t) => t * t * (3 - 2 * t);

/** Hodnotový šum v rozsahu −1 až 1. */
export function sum2(x, y, semeno) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = hladko(x - x0);
  const ty = hladko(y - y0);
  const a = hash2(x0, y0, semeno);
  const b = hash2(x0 + 1, y0, semeno);
  const c = hash2(x0, y0 + 1, semeno);
  const d = hash2(x0 + 1, y0 + 1, semeno);
  return ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) * 2 - 1;
}

/** Součet oktáv: [[frekvence, amplituda], …]. */
export function fbm(x, y, semeno, oktavy) {
  let s = 0;
  for (let i = 0; i < oktavy.length; i++) {
    const [f, a] = oktavy[i];
    s += sum2(x * f + i * 17.3, y * f - i * 9.1, semeno + i * 1013) * a;
  }
  return s;
}

/** Jednoduchý generátor náhodných čísel ze semene (mulberry32). */
export function nahoda(semeno) {
  let a = semeno >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

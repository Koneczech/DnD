// Mapa jeskyně: data, malování štětcem, změna velikosti a formát souboru.
// Čistý modul bez DOM: běží v prohlížeči (samostatná aplikace, později Hub) i v Node (testy).
//
// Mapa je mřížka políček (1 políčko = 5 ft). Každé políčko se dělí na JEMNOST × JEMNOST buněk;
// vrstvy (jeskyně, voda, mlha) jsou masky po buňkách (0/1). Nepravidelný okraj dopočítá vykreslování.

export const FORMAT = 'dnd-jeskyne';
export const VERZE = 1;
export const JEMNOST = 4;
export const MIN_ROZMER = 5;
export const MAX_ROZMER = 100;
export const STOPY_NA_POLICKO = 5;
export const TYPY_MRIZKY = ['ctverec', 'hex'];

const omezit = (v, min, max) => Math.min(max, Math.max(min, v));
const celeCislo = (v, vychozi) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : vychozi);

export function rozmeryJemne(mapa) {
  return { w: mapa.sirka * JEMNOST, h: mapa.vyska * JEMNOST };
}

export function noveSemeno() {
  return Math.floor(Math.random() * 2 ** 31);
}

export function novaMapa({ nazev = 'Nová jeskyně', sirka = 60, vyska = 40, mrizka = 'ctverec', semeno = noveSemeno() } = {}) {
  sirka = omezit(celeCislo(sirka, 60), MIN_ROZMER, MAX_ROZMER);
  vyska = omezit(celeCislo(vyska, 40), MIN_ROZMER, MAX_ROZMER);
  const n = sirka * JEMNOST * vyska * JEMNOST;
  return {
    nazev: String(nazev || 'Nová jeskyně'),
    sirka,
    vyska,
    semeno: semeno >>> 0,
    mrizka: { typ: TYPY_MRIZKY.includes(mrizka) ? mrizka : 'ctverec', dm: 40, hraci: 15 },
    jeskyne: new Uint8Array(n),
    voda: new Uint8Array(n),
    mlha: new Uint8Array(n),
    pavuciny: [],
  };
}

/**
 * Namaluje kruh do masky. Souřadnice a poloměr jsou v buňkách (x = 0 je levý okraj mapy).
 * Vrací obdélník změněných buněk { x0, y0, x1, y1 } (včetně), nebo null, když se nic nezměnilo.
 */
export function malovatKruh(maska, w, h, cx, cy, r, hodnota) {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  const r2 = r * r;
  let zmena = null;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      if (dx * dx + dy * dy > r2) continue;
      const i = y * w + x;
      if (maska[i] === hodnota) continue;
      maska[i] = hodnota;
      zmena = rozsirit(zmena, x, y);
    }
  }
  return zmena;
}

/** Tah štětce z (x0, y0) do (x1, y1): kruhy po čtvrtině poloměru, aby tah neměl zuby. */
export function malovatTah(maska, w, h, x0, y0, x1, y1, r, hodnota) {
  const delka = Math.hypot(x1 - x0, y1 - y0);
  const kroku = Math.max(1, Math.ceil(delka / Math.max(0.5, r / 4)));
  let zmena = null;
  for (let k = 0; k <= kroku; k++) {
    const t = k / kroku;
    zmena = sloucit(zmena, malovatKruh(maska, w, h, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, hodnota));
  }
  return zmena;
}

export function rozsirit(obd, x, y) {
  if (!obd) return { x0: x, y0: y, x1: x, y1: y };
  if (x < obd.x0) obd.x0 = x;
  if (y < obd.y0) obd.y0 = y;
  if (x > obd.x1) obd.x1 = x;
  if (y > obd.y1) obd.y1 = y;
  return obd;
}

export function sloucit(a, b) {
  if (!a) return b ? { ...b } : null;
  if (!b) return a;
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

/** Změní rozměr plátna v políčkách; obsah zůstane uprostřed (přebývající okraje se oříznou). */
export function zmenitVelikost(mapa, sirka, vyska) {
  sirka = omezit(celeCislo(sirka, mapa.sirka), MIN_ROZMER, MAX_ROZMER);
  vyska = omezit(celeCislo(vyska, mapa.vyska), MIN_ROZMER, MAX_ROZMER);
  const posunX = Math.floor((sirka - mapa.sirka) / 2);
  const posunY = Math.floor((vyska - mapa.vyska) / 2);
  const stare = rozmeryJemne(mapa);
  const nw = sirka * JEMNOST;
  const nh = vyska * JEMNOST;
  const prenest = (maska) => {
    const nova = new Uint8Array(nw * nh);
    for (let y = 0; y < stare.h; y++) {
      const ny = y + posunY * JEMNOST;
      if (ny < 0 || ny >= nh) continue;
      for (let x = 0; x < stare.w; x++) {
        const nx = x + posunX * JEMNOST;
        if (nx < 0 || nx >= nw) continue;
        nova[ny * nw + nx] = maska[y * stare.w + x];
      }
    }
    return nova;
  };
  return {
    ...mapa,
    sirka,
    vyska,
    jeskyne: prenest(mapa.jeskyne),
    voda: prenest(mapa.voda),
    mlha: prenest(mapa.mlha),
    pavuciny: mapa.pavuciny
      .map((p) => ({ ...p, x: p.x + posunX, y: p.y + posunY }))
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x <= sirka && p.y <= vyska),
  };
}

export function kopie(mapa) {
  return {
    ...mapa,
    mrizka: { ...mapa.mrizka },
    jeskyne: mapa.jeskyne.slice(),
    voda: mapa.voda.slice(),
    mlha: mapa.mlha.slice(),
    pavuciny: mapa.pavuciny.map((p) => ({ ...p })),
  };
}

// ---------- Formát souboru ----------

/**
 * Masky 0/1 se ukládají jako délky úseků (začíná se nulami), délky jako varint, celé v base64.
 * Prázdná mapa 60 × 40 políček má pár bajtů, kreslená jeskyně jednotky kB.
 */
export function rleZakodovat(maska) {
  const bajty = [];
  const zapsat = (n) => {
    while (n >= 0x80) { bajty.push((n & 0x7f) | 0x80); n >>>= 7; }
    bajty.push(n);
  };
  let hodnota = 0;
  let delka = 0;
  for (let i = 0; i < maska.length; i++) {
    const v = maska[i] ? 1 : 0;
    if (v === hodnota) delka++;
    else { zapsat(delka); hodnota = v; delka = 1; }
  }
  zapsat(delka);
  let s = '';
  for (let i = 0; i < bajty.length; i += 0x8000) s += String.fromCharCode.apply(null, bajty.slice(i, i + 0x8000));
  return btoa(s);
}

export function rleDekodovat(text, n) {
  const maska = new Uint8Array(n);
  if (!text) return maska;
  const s = atob(text);
  let pozice = 0;
  let hodnota = 0;
  let i = 0;
  while (i < s.length) {
    let delka = 0;
    let posun = 0;
    let b;
    do {
      b = s.charCodeAt(i++);
      delka |= (b & 0x7f) << posun;
      posun += 7;
    } while (b & 0x80 && i < s.length);
    if (pozice + delka > n) throw new Error('Vrstva mapy je delší než plátno.');
    if (hodnota) maska.fill(1, pozice, pozice + delka);
    pozice += delka;
    hodnota ^= 1;
  }
  if (pozice !== n) throw new Error('Vrstva mapy neodpovídá velikosti plátna.');
  return maska;
}

export function serializovat(mapa, { sMlhou = true } = {}) {
  return {
    format: FORMAT,
    verze: VERZE,
    nazev: mapa.nazev,
    sirka: mapa.sirka,
    vyska: mapa.vyska,
    jemnost: JEMNOST,
    semeno: mapa.semeno,
    mrizka: { ...mapa.mrizka },
    jeskyne: rleZakodovat(mapa.jeskyne),
    voda: rleZakodovat(mapa.voda),
    pavuciny: mapa.pavuciny.map((p) => ({ x: zaokrouhlit(p.x), y: zaokrouhlit(p.y), r: p.r, semeno: p.semeno, skryta: !!p.skryta })),
    ...(sMlhou ? { mlha: rleZakodovat(mapa.mlha) } : {}),
  };
}

const zaokrouhlit = (v) => Math.round(v * 100) / 100;

/** Načte mapu ze souboru (objekt z JSON). Při chybě vyhodí Error s českou hláškou. */
export function nacist(data) {
  if (!data || typeof data !== 'object') throw new Error('Soubor není mapa jeskyně.');
  if (data.format !== FORMAT) throw new Error('Soubor není mapa jeskyně (chybí "format": "dnd-jeskyne").');
  if (data.verze > VERZE) throw new Error(`Mapu uložila novější verze aplikace (${data.verze}). Stáhni novou verzi.`);
  if (data.jemnost !== JEMNOST) throw new Error('Mapa má jinou jemnost mřížky, než tahle verze umí.');
  const sirka = celeCislo(data.sirka, NaN);
  const vyska = celeCislo(data.vyska, NaN);
  if (!(sirka >= MIN_ROZMER && sirka <= MAX_ROZMER && vyska >= MIN_ROZMER && vyska <= MAX_ROZMER)) {
    throw new Error(`Rozměr mapy musí být ${MIN_ROZMER}–${MAX_ROZMER} políček.`);
  }
  const mapa = novaMapa({ nazev: data.nazev, sirka, vyska, mrizka: data.mrizka?.typ, semeno: Number(data.semeno) || 1 });
  const n = mapa.jeskyne.length;
  mapa.jeskyne = rleDekodovat(data.jeskyne, n);
  mapa.voda = rleDekodovat(data.voda, n);
  mapa.mlha = rleDekodovat(data.mlha, n);
  mapa.mrizka.dm = omezit(celeCislo(data.mrizka?.dm, 40), 0, 100);
  mapa.mrizka.hraci = omezit(celeCislo(data.mrizka?.hraci, 15), 0, 100);
  mapa.pavuciny = (Array.isArray(data.pavuciny) ? data.pavuciny : [])
    .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
    .map((p) => ({ x: p.x, y: p.y, r: omezit(Number(p.r) || 1.5, 0.5, 4), semeno: (Number(p.semeno) || 1) >>> 0, skryta: !!p.skryta }));
  return mapa;
}

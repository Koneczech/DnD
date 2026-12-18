// Jeskyně: jádro (model, formát, pole vzdálenosti, mlha, mřížka, pavučiny, vykreslení) a sestavení.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  JEMNOST, novaMapa, malovatKruh, malovatTah, rozmeryJemne, serializovat, nacist,
  rleZakodovat, rleDekodovat, zmenitVelikost, FORMAT,
} from '../jeskyne/jadro/model.js';
import { poleVzdalenosti, vzorek } from '../jeskyne/jadro/pole.js';
import { viditelnostZBodu, odkrytZBodu, obdelnikOdkryteho } from '../jeskyne/jadro/mlha.js';
import { vzdalenostKMrizce, stredHexu } from '../jeskyne/jadro/mrizka.js';
import { geometriePavuciny } from '../jeskyne/jadro/pavuciny.js';
import { vykreslitDlazdici, BARVY, PX } from '../jeskyne/jadro/kresleni.js';
import { sestavit, CIL } from '../skripty/jeskyne.js';

const J = JEMNOST;

function mapaSMistnostmi() {
  // Dvě místnosti spojené chodbou se zatáčkou: vodorovně, pak dolů.
  const m = novaMapa({ sirka: 30, vyska: 20, semeno: 5 });
  const { w, h } = rozmeryJemne(m);
  malovatKruh(m.jeskyne, w, h, 5 * J, 5 * J, 3 * J, 1);
  malovatTah(m.jeskyne, w, h, 5 * J, 5 * J, 20 * J, 5 * J, 0.6 * J, 1);
  malovatTah(m.jeskyne, w, h, 20 * J, 5 * J, 20 * J, 15 * J, 0.6 * J, 1);
  malovatKruh(m.jeskyne, w, h, 20 * J, 15 * J, 3 * J, 1);
  return { m, w, h };
}

test('nová mapa má rozměr v mezích a prázdné vrstvy', () => {
  const m = novaMapa({ sirka: 500, vyska: 2, mrizka: 'nesmysl' });
  assert.equal(m.sirka, 100);
  assert.equal(m.vyska, 5);
  assert.equal(m.mrizka.typ, 'ctverec');
  assert.equal(m.jeskyne.length, 100 * J * 5 * J);
  assert.ok(m.jeskyne.every((v) => v === 0));
});

test('štětec maluje kruh a vrací obdélník změny', () => {
  const m = novaMapa({ sirka: 10, vyska: 10 });
  const { w, h } = rozmeryJemne(m);
  const obd = malovatKruh(m.jeskyne, w, h, 20, 20, 4, 1);
  assert.ok(obd.x0 >= 16 && obd.x1 <= 24 && obd.y0 >= 16 && obd.y1 <= 24);
  assert.equal(m.jeskyne[20 * w + 20], 1);
  assert.equal(m.jeskyne[20 * w + 26], 0);
  assert.equal(malovatKruh(m.jeskyne, w, h, 20, 20, 4, 1), null, 'podruhé se nic nemění');
  assert.ok(malovatKruh(m.jeskyne, w, h, 20, 20, 2, 0), 'guma');
  assert.equal(m.jeskyne[20 * w + 20], 0);
});

test('RLE: zakódování a dekódování vrátí stejnou masku', () => {
  const { m } = mapaSMistnostmi();
  const text = rleZakodovat(m.jeskyne);
  assert.deepEqual(rleDekodovat(text, m.jeskyne.length), m.jeskyne);
  assert.ok(text.length < m.jeskyne.length / 10, 'jeskyně se zkomprimuje');
  assert.throws(() => rleDekodovat(text, m.jeskyne.length - 1), /delší|velikosti/);
});

test('soubor: uložení a načtení zachová mapu, cizí soubor se odmítne', () => {
  const { m, w, h } = mapaSMistnostmi();
  malovatKruh(m.voda, w, h, 5 * J, 5 * J, J, 1);
  malovatKruh(m.mlha, w, h, 5 * J, 5 * J, 2 * J, 1);
  m.pavuciny.push({ x: 5.2, y: 4.8, r: 1.5, semeno: 9, skryta: true });
  m.mrizka = { typ: 'hex', dm: 55, hraci: 10 };
  const json = JSON.parse(JSON.stringify(serializovat(m)));
  assert.equal(json.format, FORMAT);
  const zpet = nacist(json);
  assert.deepEqual(zpet.jeskyne, m.jeskyne);
  assert.deepEqual(zpet.voda, m.voda);
  assert.deepEqual(zpet.mlha, m.mlha);
  assert.deepEqual(zpet.mrizka, m.mrizka);
  assert.deepEqual(zpet.pavuciny, m.pavuciny);
  assert.equal(zpet.semeno, m.semeno);
  assert.throws(() => nacist({ format: 'jiny' }), /není mapa jeskyně/);
  assert.throws(() => nacist({ ...json, verze: 99 }), /novější verze/);
  assert.throws(() => nacist({ ...json, sirka: 1000 }), /Rozměr/);
  const bezMlhy = nacist(serializovat(m, { sMlhou: false }));
  assert.ok(bezMlhy.mlha.every((v) => v === 0));
});

test('změna velikosti nechá jeskyni uprostřed a posune pavučiny', () => {
  const m = novaMapa({ sirka: 10, vyska: 10 });
  const { w, h } = rozmeryJemne(m);
  malovatKruh(m.jeskyne, w, h, 5 * J, 5 * J, J, 1);
  m.pavuciny.push({ x: 5, y: 5, r: 1, semeno: 1, skryta: false });
  const vetsi = zmenitVelikost(m, 20, 14);
  const nw = 20 * J;
  assert.equal(vetsi.sirka, 20);
  assert.equal(vetsi.jeskyne[(7 * J) * nw + 10 * J], 1, 'střed jeskyně je na novém středu');
  assert.deepEqual([vetsi.pavuciny[0].x, vetsi.pavuciny[0].y], [10, 7]);
  const mensi = zmenitVelikost(vetsi, 5, 5);
  assert.equal(mensi.pavuciny.length, 1);
});

test('pole vzdálenosti: kladné uvnitř, záporné venku, nula na hranici, okraj plátna je stěna', () => {
  const w = 20;
  const h = 20;
  const maska = new Uint8Array(w * h);
  for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) maska[y * w + x] = 1;
  const pole = poleVzdalenosti(maska, w, h);
  assert.equal(pole[10 * w + 10], 4.5);
  assert.equal(pole[10 * w + 5], 0.5);
  assert.equal(pole[10 * w + 4], -0.5);
  assert.ok(Math.abs(vzorek(pole, w, h, 5, 10.5)) < 1e-6, 'hranice mezi buňkami');
  const plna = poleVzdalenosti(new Uint8Array(w * h).fill(1), w, h);
  assert.equal(plna[0], 0.5, 'u okraje plátna je skála');
});

test('odkrytí z bodu nevidí za roh chodby a kolem podlahy odkryje lem', () => {
  const { m, w, h } = mapaSMistnostmi();
  const videt = viditelnostZBodu(m.jeskyne, w, h, 5 * J, 5 * J, Infinity);
  assert.equal(videt[5 * J * w + 12 * J], 1, 'chodba přímo je vidět');
  assert.equal(videt[15 * J * w + 20 * J], 0, 'místnost za zatáčkou vidět není');
  const kratky = viditelnostZBodu(m.jeskyne, w, h, 5 * J, 5 * J, 4 * J);
  assert.equal(kratky[5 * J * w + 12 * J], 0, 'dosah světla');
  const obd = odkrytZBodu(m.jeskyne, m.mlha, w, h, 5 * J, 5 * J, 6 * J);
  assert.ok(obd);
  const stena = 5 * J * w + (5 * J - 3 * J - 1);
  assert.equal(m.jeskyne[stena], 0);
  assert.equal(m.mlha[stena], 1, 'skála u stěny je odkrytá kvůli lemu');
  assert.equal(odkrytZBodu(m.jeskyne, m.mlha, w, h, 5 * J, 5 * J, 6 * J), null, 'podruhé nic nového');
  const o = obdelnikOdkryteho(m.mlha, w, h);
  assert.ok(o.x0 < 5 * J && o.x1 < 15 * J);
});

test('odkrytí z bodu neprojde mezerou mezi dvěma rohy skály', () => {
  const w = 10;
  const h = 10;
  // Podlaha všude kromě dvou buněk skály, které se dotýkají jen rohem.
  const diagonala = new Uint8Array(w * h).fill(1);
  diagonala[2 * w + 3] = 0;
  diagonala[3 * w + 2] = 0;
  const videt = viditelnostZBodu(diagonala, w, h, 1.5, 1.5, Infinity);
  assert.equal(videt[4 * w + 4], 0, 'za diagonální mezerou není vidět');
});

test('mřížka: vzdálenost k čarám čtverců i šestiúhelníků', () => {
  assert.equal(vzdalenostKMrizce('ctverec', 3, 4.5), 0);
  assert.equal(vzdalenostKMrizce('ctverec', 3.5, 4.5), 0.5);
  const s = stredHexu(0.02, 0.01);
  assert.deepEqual([s.q, s.r], [0, 0]);
  assert.ok(Math.abs(vzdalenostKMrizce('hex', 0, 0) - 0.5) < 1e-9, 'střed šestiúhelníku je ½ políčka od hrany');
  assert.ok(vzdalenostKMrizce('hex', 0, 0.5) < 1e-9, 'horní hrana');
  const soused = stredHexu(0, 1);
  assert.ok(Math.abs(Math.hypot(soused.x, soused.y) - 1) < 1e-9, 'sousední středy 1 políčko od sebe');
});

test('pavučina se přichytí ke stěnám a mimo jeskyni nevznikne', () => {
  const { m, w, h } = mapaSMistnostmi();
  assert.equal(geometriePavuciny({ x: 15, y: 15, r: 2, semeno: 1 }, m.jeskyne, w, h), null);
  const geo = geometriePavuciny({ x: 12, y: 5, r: 3, semeno: 4 }, m.jeskyne, w, h);
  assert.ok(geo.vlakna.length >= 7);
  for (const [x, y] of geo.vlakna) {
    assert.ok(m.jeskyne[Math.floor(y * J) * w + Math.floor(x * J)] === 1, 'vlákno končí v jeskyni');
  }
  assert.ok(geo.vlakna.some(([, y]) => Math.abs(y - 5) < 1), 'v úzké chodbě jsou vlákna krátká napříč');
  assert.deepEqual(geometriePavuciny({ x: 12, y: 5, r: 3, semeno: 4 }, m.jeskyne, w, h), geo, 'stejné semeno = stejný tvar');
});

test('vykreslení: podlaha uvnitř, skála daleko, světlý lem na hranici', () => {
  const { m, w, h } = mapaSMistnostmi();
  const p = { poleJeskyne: poleVzdalenosti(m.jeskyne, w, h), poleVody: poleVzdalenosti(m.voda, w, h), w, h, semeno: m.semeno, mrizka: 'ctverec', kryti: 0 };
  const px = (x, y) => [...vykreslitDlazdici(p, x, y, 1, 1)].slice(0, 3);
  const jas = ([r, g, b]) => (r + g + b) / 3;
  assert.deepEqual(px(28 * PX, 18 * PX), BARVY.skala, 'daleko ve skále');
  const stred = px(5 * PX + 7, 5 * PX + 5);
  assert.ok(Math.abs(jas(stred) - jas(BARVY.podlaha)) < 12, 'uprostřed místnosti podlaha');
  // Po sloupci ze skály nad místností dolů do místnosti musí být někde světlý lem.
  let max = 0;
  for (let y = 1 * PX; y < 3 * PX; y++) max = Math.max(max, jas(px(5 * PX, y)));
  assert.ok(max > 180, `lem je světlý (${max})`);
});

test('sestavená aplikace Apps/Jeskyne/jeskyne.html odpovídá zdroji (npm run jeskyne)', async () => {
  const ulozena = (await fs.readFile(CIL, 'utf8')).replace(/\r\n/g, '\n');
  const nova = await sestavit();
  assert.ok(ulozena === nova, 'Apps/Jeskyne/jeskyne.html je zastaralá: spusť v hub/ příkaz npm run jeskyne');
  assert.ok(!/\bimport\s*\(|^\s*import\s/m.test(nova.split('<script>')[1]), 'skript nemá importy (soubor se otvírá bez serveru)');
});

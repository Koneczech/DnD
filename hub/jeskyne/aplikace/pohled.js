// Pohled na mapu v plátně prohlížeče: podklad po dlaždicích, pavučiny, mlha, posun a přiblížení.
// Stejná třída kreslí admina (role 'dm') i hráčskou obrazovku (role 'hraci').

import { JEMNOST, rozmeryJemne } from '../jadro/model.js';
import { poleVzdalenosti } from '../jadro/pole.js';
import { vykreslitDlazdici, PX } from '../jadro/kresleni.js';
import { geometriePavuciny, kreslitPavucinu } from '../jadro/pavuciny.js';

const DLAZDICE = 256;
const ROZPOCET_MS = 12;
const MIN_ZOOM = 0.08;
const MAX_ZOOM = 4;
const ZVETSENI_MLHY = 3;
const OKRAJ_MLHY = 3; // buňky zakryté mlhy kolem mapy: rozmazání u kraje pak nezesvětlá

export class Pohled {
  constructor(platno, { role = 'dm', pozadi = '#11131a' } = {}) {
    this.platno = platno;
    this.ctx = platno.getContext('2d');
    this.role = role;
    this.pozadi = pozadi;
    this.mapa = null;
    this.zoom = 1;
    this.posunX = 0;
    this.posunY = 0;
    this.ukazatMlhu = true;
    this.priKresleni = null; // (ctx, pohled) – kreslí se v souřadnicích podkladu (px)
    this.priHotovemPodkladu = null;
    this.fronta = new Set();
    this.animace = null;
    this.prolnutiMlhy = null;
    this._snimek = 0;
    this._dpr = 1;
    new ResizeObserver(() => this._prizpusobit()).observe(platno);
    this._prizpusobit();
  }

  get kryti() {
    return this.mapa ? (this.role === 'dm' ? this.mapa.mrizka.dm : this.mapa.mrizka.hraci) : 0;
  }

  /** Nová mapa (nebo načtená ze souboru): vše se přepočítá a vykreslí. */
  nastavitMapu(mapa, { vejitSe = true } = {}) {
    const zmenaRozmeru = !this.mapa || this.mapa.sirka !== mapa.sirka || this.mapa.vyska !== mapa.vyska;
    this.mapa = mapa;
    const { w, h } = rozmeryJemne(mapa);
    this.w = w;
    this.h = h;
    if (zmenaRozmeru || !this.podklad) {
      this.podklad = document.createElement('canvas');
      this.podklad.width = mapa.sirka * PX;
      this.podklad.height = mapa.vyska * PX;
      const c = this.podklad.getContext('2d');
      c.fillStyle = 'rgb(62, 61, 75)';
      c.fillRect(0, 0, this.podklad.width, this.podklad.height);
      this.mlhaPlatno = document.createElement('canvas');
      this.mlhaPlatno.width = w + 2 * OKRAJ_MLHY;
      this.mlhaPlatno.height = h + 2 * OKRAJ_MLHY;
      this.mlhaHladka = document.createElement('canvas');
      this.mlhaHladka.width = this.mlhaPlatno.width * ZVETSENI_MLHY;
      this.mlhaHladka.height = this.mlhaPlatno.height * ZVETSENI_MLHY;
    }
    this._poleJeskyne = null;
    this._poleVody = null;
    this._pavuciny = null;
    this.prekreslitVse();
    this.zmenaMlhy({ bezProlnuti: true });
    if (vejitSe && zmenaRozmeru) this.vejitSe({ x0: 0, y0: 0, x1: mapa.sirka, y1: mapa.vyska }, { okraj: 0.04, animace: false });
    this.prekreslit();
  }

  /** Změna jeskyně v obdélníku buněk (nebo null = celá mapa). */
  zmenaJeskyne(obd) {
    this._poleJeskyne = null;
    this._pavuciny = null;
    this._doFronty(obd);
  }

  zmenaVody(obd) {
    this._poleVody = null;
    this._doFronty(obd);
  }

  zmenaPavucin() {
    this._pavuciny = null;
    this.prekreslit();
  }

  prekreslitVse() {
    this._doFronty(null);
  }

  /**
   * Mlha: maska po buňkách (1 pixel = 1 buňka) zvětšená a rozmazaná, aby okraj nebyl schodovitý.
   * Kreslí se jen při změně mlhy, ne v každém snímku.
   */
  zmenaMlhy({ bezProlnuti = false } = {}) {
    if (!this.mapa) return;
    const { w, h } = this;
    if (this.role === 'hraci' && !bezProlnuti) {
      const stare = document.createElement('canvas');
      stare.width = this.mlhaHladka.width;
      stare.height = this.mlhaHladka.height;
      stare.getContext('2d').drawImage(this.mlhaHladka, 0, 0);
      this.prolnutiMlhy = { stare, zacatek: performance.now(), delka: 450 };
    }
    const c = this.mlhaPlatno.getContext('2d');
    const obr = c.createImageData(w + 2 * OKRAJ_MLHY, h + 2 * OKRAJ_MLHY);
    const d = obr.data;
    const [r, g, b, a] = this.role === 'dm' ? [10, 10, 20, 150] : [7, 8, 12, 255];
    const mlha = this.mapa.mlha;
    for (let y = -OKRAJ_MLHY, o = 0; y < h + OKRAJ_MLHY; y++) {
      for (let x = -OKRAJ_MLHY; x < w + OKRAJ_MLHY; x++, o += 4) {
        const odkryto = x >= 0 && y >= 0 && x < w && y < h && mlha[y * w + x];
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = odkryto ? 0 : a;
      }
    }
    c.putImageData(obr, 0, 0);
    const hc = this.mlhaHladka.getContext('2d');
    hc.clearRect(0, 0, this.mlhaHladka.width, this.mlhaHladka.height);
    hc.imageSmoothingEnabled = true;
    hc.filter = `blur(${ZVETSENI_MLHY * 0.9}px)`;
    hc.drawImage(this.mlhaPlatno, 0, 0, this.mlhaHladka.width, this.mlhaHladka.height);
    hc.filter = 'none';
    this.prekreslit();
  }

  // ---------- Kamera ----------

  obrazovkaNaMapu(sx, sy) {
    return { x: (sx - this.posunX) / this.zoom / PX, y: (sy - this.posunY) / this.zoom / PX };
  }

  priblizit(faktor, sx, sy) {
    const novy = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * faktor));
    const k = novy / this.zoom;
    this.posunX = sx - (sx - this.posunX) * k;
    this.posunY = sy - (sy - this.posunY) * k;
    this.zoom = novy;
    this.animace = null;
    this.prekreslit();
  }

  posunout(dx, dy) {
    this.posunX += dx;
    this.posunY += dy;
    this.animace = null;
    this.prekreslit();
  }

  /** Viditelný výřez v políčkách. */
  vyrez() {
    const a = this.obrazovkaNaMapu(0, 0);
    const b = this.obrazovkaNaMapu(this.sirkaCss, this.vyskaCss);
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
  }

  /** Přiblíží a posune tak, aby se obdélník (v políčkách) vešel na plátno. */
  vejitSe(obd, { okraj = 0.08, animace = true } = {}) {
    const sw = Math.max(0.5, obd.x1 - obd.x0) * PX;
    const sh = Math.max(0.5, obd.y1 - obd.y0) * PX;
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(this.sirkaCss / sw, this.vyskaCss / sh) * (1 - okraj * 2)));
    const cil = {
      zoom,
      posunX: this.sirkaCss / 2 - ((obd.x0 + obd.x1) / 2) * PX * zoom,
      posunY: this.vyskaCss / 2 - ((obd.y0 + obd.y1) / 2) * PX * zoom,
    };
    if (!animace) {
      Object.assign(this, cil);
      this.animace = null;
    } else {
      this.animace = { od: { zoom: this.zoom, posunX: this.posunX, posunY: this.posunY }, cil, zacatek: performance.now(), delka: 700 };
    }
    this.prekreslit();
  }

  // ---------- Kreslení ----------

  prekreslit() {
    if (!this._snimek) this._snimek = requestAnimationFrame(() => this._krok());
  }

  _prizpusobit() {
    const dpr = window.devicePixelRatio || 1;
    const r = this.platno.getBoundingClientRect();
    this.sirkaCss = Math.max(1, r.width);
    this.vyskaCss = Math.max(1, r.height);
    this._dpr = dpr;
    this.platno.width = Math.round(this.sirkaCss * dpr);
    this.platno.height = Math.round(this.vyskaCss * dpr);
    this.prekreslit();
  }

  _doFronty(obd) {
    if (!this.mapa) return;
    const sloupcu = Math.ceil(this.podklad.width / DLAZDICE);
    const radku = Math.ceil(this.podklad.height / DLAZDICE);
    let tx0 = 0, ty0 = 0, tx1 = sloupcu - 1, ty1 = radku - 1;
    if (obd) {
      // Změna masky se v obraze projeví nejvýš ~1,5 políčka daleko (lem, jinovatka, šum okraje).
      const okraj = 2 * JEMNOST;
      const naPx = PX / JEMNOST;
      tx0 = Math.max(0, Math.floor(((obd.x0 - okraj) * naPx) / DLAZDICE));
      ty0 = Math.max(0, Math.floor(((obd.y0 - okraj) * naPx) / DLAZDICE));
      tx1 = Math.min(sloupcu - 1, Math.floor(((obd.x1 + 1 + okraj) * naPx) / DLAZDICE));
      ty1 = Math.min(radku - 1, Math.floor(((obd.y1 + 1 + okraj) * naPx) / DLAZDICE));
    }
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) this.fronta.add(ty * sloupcu + tx);
    this.prekreslit();
  }

  _vykreslitDlazdice() {
    if (!this.fronta.size) return;
    if (!this._poleJeskyne) this._poleJeskyne = poleVzdalenosti(this.mapa.jeskyne, this.w, this.h);
    if (!this._poleVody) this._poleVody = poleVzdalenosti(this.mapa.voda, this.w, this.h);
    const sloupcu = Math.ceil(this.podklad.width / DLAZDICE);
    const c = this.podklad.getContext('2d');
    const parametry = {
      poleJeskyne: this._poleJeskyne,
      poleVody: this._poleVody,
      w: this.w,
      h: this.h,
      semeno: this.mapa.semeno,
      mrizka: this.mapa.mrizka.typ,
      kryti: this.kryti,
    };
    // Nejdřív dlaždice, které jsou vidět.
    const vyrez = this.vyrez();
    const viditelna = (i) => {
      const x = (i % sloupcu) * DLAZDICE / PX;
      const y = Math.floor(i / sloupcu) * DLAZDICE / PX;
      const s = DLAZDICE / PX;
      return x + s >= vyrez.x0 && y + s >= vyrez.y0 && x <= vyrez.x1 && y <= vyrez.y1;
    };
    const poradi = [...this.fronta].sort((a, b) => viditelna(b) - viditelna(a));
    const konec = performance.now() + ROZPOCET_MS;
    for (const i of poradi) {
      const x0 = (i % sloupcu) * DLAZDICE;
      const y0 = Math.floor(i / sloupcu) * DLAZDICE;
      const tw = Math.min(DLAZDICE, this.podklad.width - x0);
      const th = Math.min(DLAZDICE, this.podklad.height - y0);
      const obr = c.createImageData(tw, th);
      vykreslitDlazdici(parametry, x0, y0, tw, th, obr.data);
      c.putImageData(obr, x0, y0);
      this.fronta.delete(i);
      if (performance.now() > konec) break;
    }
    if (!this.fronta.size) this.priHotovemPodkladu?.();
  }

  /** Dokreslí celý podklad hned (export do PNG). */
  dokoncitPodklad() {
    while (this.fronta.size) this._vykreslitDlazdice();
  }

  /** Obrázek mapy pro DM: podklad a všechny pavučiny (skryté čárkovaně), bez mlhy. */
  obrazekMapy() {
    this.dokoncitPodklad();
    const c = document.createElement('canvas');
    c.width = this.podklad.width;
    c.height = this.podklad.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(this.podklad, 0, 0);
    for (const { p, geo } of this._geometriePavucin()) kreslitPavucinu(ctx, geo, PX, { skryta: p.skryta });
    return c;
  }

  _geometriePavucin() {
    if (!this._pavuciny) {
      this._pavuciny = this.mapa.pavuciny.map((p) => ({ p, geo: geometriePavuciny(p, this.mapa.jeskyne, this.w, this.h) }));
    }
    return this._pavuciny;
  }

  _krok() {
    this._snimek = 0;
    const ted = performance.now();
    if (this.animace) {
      const { od, cil, zacatek, delka } = this.animace;
      const t = Math.min(1, (ted - zacatek) / delka);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      this.zoom = od.zoom + (cil.zoom - od.zoom) * e;
      this.posunX = od.posunX + (cil.posunX - od.posunX) * e;
      this.posunY = od.posunY + (cil.posunY - od.posunY) * e;
      if (t >= 1) this.animace = null;
    }
    if (this.mapa) this._vykreslitDlazdice();
    this._kreslit(ted);
    if (this.fronta.size || this.animace || this.prolnutiMlhy) this.prekreslit();
  }

  _kreslit(ted) {
    const { ctx } = this;
    const dpr = this._dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.pozadi;
    ctx.fillRect(0, 0, this.platno.width, this.platno.height);
    if (!this.mapa) return;
    ctx.setTransform(dpr * this.zoom, 0, 0, dpr * this.zoom, dpr * this.posunX, dpr * this.posunY);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = this.zoom < 1 ? 'high' : 'low';
    ctx.drawImage(this.podklad, 0, 0);

    for (const { p, geo } of this._geometriePavucin()) {
      if (p.skryta && this.role !== 'dm') continue;
      kreslitPavucinu(ctx, geo, PX, { skryta: p.skryta });
    }

    const sirka = this.mapa.sirka * PX;
    const vyska = this.mapa.vyska * PX;
    if (this.role !== 'dm' || this.ukazatMlhu) {
      ctx.imageSmoothingQuality = 'low';
      const b = (PX / JEMNOST) * OKRAJ_MLHY;
      ctx.drawImage(this.mlhaHladka, -b, -b, sirka + 2 * b, vyska + 2 * b);
      if (this.prolnutiMlhy) {
        const t = Math.min(1, (ted - this.prolnutiMlhy.zacatek) / this.prolnutiMlhy.delka);
        ctx.globalAlpha = 1 - t;
        ctx.drawImage(this.prolnutiMlhy.stare, -b, -b, sirka + 2 * b, vyska + 2 * b);
        ctx.globalAlpha = 1;
        if (t >= 1) this.prolnutiMlhy = null;
      }
    }
    if (this.role === 'dm') {
      ctx.strokeStyle = 'rgba(198, 161, 91, 0.35)';
      ctx.lineWidth = 1 / this.zoom;
      ctx.strokeRect(0, 0, sirka, vyska);
    }
    this.priKresleni?.(ctx, this);
  }
}

export { PX };

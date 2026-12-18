// Admin: kreslení jeskyně (Editor) a odkrývání mlhy (Hra). Ukládání a spojení s hráčskou
// obrazovkou dostane zvenku (samostatná aplikace: prohlížeč a okna; později Hub: server).

import {
  JEMNOST, STOPY_NA_POLICKO, novaMapa, kopie, malovatKruh, malovatTah, nacist, serializovat,
  zmenitVelikost, rozmeryJemne, rleZakodovat, noveSemeno,
} from '../jadro/model.js';
import { odkrytZBodu } from '../jadro/mlha.js';
import { Pohled, PX } from './pohled.js';

const NASTROJE = {
  editor: [
    { id: 'jeskyne', nazev: 'Jeskyně', klavesa: 'B', ikona: '✎', tip: 'Táhni a kresli jeskyni. Alt = guma.' },
    { id: 'guma', nazev: 'Guma', klavesa: 'E', ikona: '⌫', tip: 'Táhni a vracej skálu. Ostrůvky skály vzniknou gumou uvnitř místnosti.' },
    { id: 'voda', nazev: 'Voda', klavesa: 'W', ikona: '≈', tip: 'Táhni a kresli vodu. Alt = vysušit. Voda je vidět jen v jeskyni.' },
    { id: 'pavucina', nazev: 'Pavučina', klavesa: 'S', ikona: '✳', tip: 'Klikni: pavučina se přichytí ke stěnám. Alt + klik smaže nejbližší.' },
    { id: 'posun', nazev: 'Posun', klavesa: 'H', ikona: '✥', tip: 'Táhni a posouvej mapu (jinak pravé tlačítko nebo mezerník).' },
  ],
  hra: [
    { id: 'odkryt', nazev: 'Odkrýt', klavesa: 'B', ikona: '◐', tip: 'Táhni a odkrývej hráčům. Alt = zakrýt.' },
    { id: 'zakryt', nazev: 'Zakrýt', klavesa: 'E', ikona: '●', tip: 'Táhni a zakrývej zpět.' },
    { id: 'bod', nazev: 'Z bodu', klavesa: 'L', ikona: '✦', tip: 'Klikni, kde družina stojí: odkryje se, co je odtud vidět, do dosahu světla. Za roh se nedohlédne.' },
    { id: 'pavucina', nazev: 'Pavučina', klavesa: 'S', ikona: '✳', tip: 'Klikni na skrytou pavučinu (čárkovaná) a hráči ji uvidí. Další klik ji zase skryje.' },
    { id: 'posun', nazev: 'Posun', klavesa: 'H', ikona: '✥', tip: 'Táhni a posouvej mapu.' },
  ],
};

const STETCE = new Set(['jeskyne', 'guma', 'voda', 'odkryt', 'zakryt']);
const MAX_KROKU_ZPET = 60;
const KLIC_NASTAVENI = 'dnd-jeskyne:nastaveni';

const $ = (s) => document.querySelector(s);
const noveId = () => `m${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export function spustitAdmina({ uloziste, vytvoritSpojeni }) {
  const koren = $('#admin');
  koren.hidden = false;
  document.title = 'Jeskyně — DM';

  const pohled = new Pohled($('#platno'), { role: 'dm', pozadi: '#161b26' });
  const nastaveni = {
    rezim: 'editor', nastroj: 'jeskyne', stetec: 2, pavucina: 1.5, skryte: false,
    dosah: 40, vyrez: 'odkryte', ukazatMlhu: false,
    ...(() => { try { return JSON.parse(localStorage.getItem(KLIC_NASTAVENI) || '{}'); } catch { return {}; } })(),
  };
  let mapa = null;
  let idMapy = null;
  let mujVyrez = null;
  const souboryMap = new Map();
  const zpet = [];
  const vpred = [];

  // ---------- Spojení s hráčskou obrazovkou ----------

  const spojeni = vytvoritSpojeni({
    priPripojeni: () => poslatStav(),
    priZmeneStavu: (pripojeno) => {
      $('#tl-hraci').classList.toggle('pripojeno', pripojeno);
      $('#tl-hraci').title = pripojeno ? 'Hráčská obrazovka je připojená' : 'Otevřít hráčskou obrazovku (přetáhni ji na TV a stiskni F11)';
    },
  });
  const zobrazeni = () => ({ vyrez: nastaveni.vyrez, muj: mujVyrez });
  const poslatStav = () => mapa && spojeni.poslat({ typ: 'stav', mapa: serializovat(mapa), zobrazeni: zobrazeni() });
  let casStavu = 0;
  let casMlhy = 0;
  let posledniMlha = 0;
  const naplanovatStav = () => { clearTimeout(casStavu); casStavu = setTimeout(poslatStav, 250); };
  const naplanovatMlhu = () => {
    if (casMlhy) return;
    const za = Math.max(0, 120 - (Date.now() - posledniMlha));
    casMlhy = setTimeout(() => {
      casMlhy = 0;
      posledniMlha = Date.now();
      spojeni.poslat({ typ: 'mlha', mlha: rleZakodovat(mapa.mlha) });
    }, za);
  };

  // ---------- Ukládání ----------

  let casUlozeni = 0;
  const ulozitHned = () => {
    clearTimeout(casUlozeni);
    casUlozeni = 0;
    if (!mapa) return;
    try {
      uloziste.ulozit(idMapy, serializovat(mapa));
      nastavitStavUlozeni('Uloženo v prohlížeči');
    } catch (e) {
      hlaska(e.message, 'chyba');
    }
  };
  const naplanovatUlozeni = () => {
    nastavitStavUlozeni('Ukládám…');
    clearTimeout(casUlozeni);
    casUlozeni = setTimeout(ulozitHned, 700);
  };
  window.addEventListener('beforeunload', () => { if (casUlozeni) ulozitHned(); });

  /** Po každé změně: uložit, poslat hráčům, obnovit tlačítka. */
  const zmeneno = ({ mlha = false, mapa: zmenaMapy = false } = {}) => {
    naplanovatUlozeni();
    if (zmenaMapy) naplanovatStav();
    else if (mlha) naplanovatMlhu();
    obnovitTlacitka();
  };

  // ---------- Zpět a znovu ----------

  const snimek = (vrstva) => {
    if (vrstva === 'vse') return { vrstva, data: kopie(mapa) };
    if (vrstva === 'pavuciny') return { vrstva, data: mapa.pavuciny.map((p) => ({ ...p })) };
    return { vrstva, data: mapa[vrstva].slice() };
  };
  const zapamatovat = (vrstva) => {
    zpet.push(snimek(vrstva));
    if (zpet.length > MAX_KROKU_ZPET) zpet.shift();
    vpred.length = 0;
  };
  const obnovit = (s) => {
    if (s.vrstva === 'vse') {
      mapa = s.data;
      pohled.nastavitMapu(mapa);
      obnovitPanel();
    } else {
      mapa[s.vrstva] = s.data;
      if (s.vrstva === 'jeskyne') pohled.zmenaJeskyne(null);
      else if (s.vrstva === 'voda') pohled.zmenaVody(null);
      else if (s.vrstva === 'mlha') pohled.zmenaMlhy();
      else pohled.zmenaPavucin();
    }
    zmeneno(s.vrstva === 'mlha' ? { mlha: true } : { mapa: true });
  };
  const vratit = () => {
    const s = zpet.pop();
    if (!s) return;
    vpred.push(snimek(s.vrstva));
    obnovit(s);
  };
  const zopakovat = () => {
    const s = vpred.pop();
    if (!s) return;
    zpet.push(snimek(s.vrstva));
    obnovit(s);
  };

  // ---------- Otevření mapy ----------

  const otevritMapu = (novaData, id) => {
    mapa = novaData;
    idMapy = id;
    zpet.length = 0;
    vpred.length = 0;
    mujVyrez = null;
    uloziste.nastavitPosledni(id);
    pohled.nastavitMapu(mapa);
    pohled.vejitSe({ x0: 0, y0: 0, x1: mapa.sirka, y1: mapa.vyska }, { okraj: 0.04, animace: false });
    obnovitPanel();
    poslatStav();
  };

  const zalozitMapu = (parametry) => {
    if (casUlozeni) ulozitHned();
    const id = noveId();
    otevritMapu(novaMapa(parametry), id);
    ulozitHned();
  };

  // ---------- Nástroje a ovládání myší ----------

  const nastrojeRezimu = () => NASTROJE[nastaveni.rezim];
  const nastroj = () => nastrojeRezimu().find((n) => n.id === nastaveni.nastroj) || nastrojeRezimu()[0];

  const ulozitNastaveni = () => localStorage.setItem(KLIC_NASTAVENI, JSON.stringify(nastaveni));

  const vybratNastroj = (id) => {
    if (!nastrojeRezimu().some((n) => n.id === id)) return;
    nastaveni.nastroj = id;
    ulozitNastaveni();
    obnovitNastroje();
  };

  const prepnoutRezim = (rezim) => {
    nastaveni.rezim = rezim;
    if (!nastrojeRezimu().some((n) => n.id === nastaveni.nastroj)) nastaveni.nastroj = nastrojeRezimu()[0].id;
    ulozitNastaveni();
    obnovitNastroje();
    obnovitPanel();
    pohled.prekreslit();
  };

  const platno = $('#platno');
  let kurzor = null;
  let tah = null;
  let posun = null;
  let mezernik = false;
  let alt = false;

  const poMysi = (e) => {
    const r = platno.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  };

  const stetecTahu = (id, inverze) => {
    const vrstvy = {
      jeskyne: ['jeskyne', 1], guma: ['jeskyne', 0], voda: ['voda', 1],
      odkryt: ['mlha', 1], zakryt: ['mlha', 0],
    };
    const [vrstva, hodnota] = vrstvy[id];
    return { vrstva, hodnota: inverze ? 1 - hodnota : hodnota };
  };

  const promitnout = (vrstva, obd) => {
    if (!obd) return;
    if (vrstva === 'jeskyne') pohled.zmenaJeskyne(obd);
    else if (vrstva === 'voda') pohled.zmenaVody(obd);
    else pohled.zmenaMlhy();
    zmeneno(vrstva === 'mlha' ? { mlha: true } : { mapa: true });
  };

  const nejblizsiPavucina = (x, y) => {
    let nej = -1;
    let vzd = Infinity;
    mapa.pavuciny.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < Math.max(0.6, p.r) && d < vzd) { vzd = d; nej = i; }
    });
    return nej;
  };

  platno.addEventListener('contextmenu', (e) => e.preventDefault());

  platno.addEventListener('pointerdown', (e) => {
    if (!mapa) return;
    platno.setPointerCapture(e.pointerId);
    const { sx, sy } = poMysi(e);
    if (e.button === 1 || e.button === 2 || mezernik || nastaveni.nastroj === 'posun') {
      posun = { sx, sy };
      platno.classList.add('posouvam');
      return;
    }
    if (e.button !== 0) return;
    const m = pohled.obrazovkaNaMapu(sx, sy);
    const { w, h } = rozmeryJemne(mapa);
    const id = nastaveni.nastroj;
    if (STETCE.has(id)) {
      const { vrstva, hodnota } = stetecTahu(id, e.altKey);
      zapamatovat(vrstva);
      const r = (nastaveni.stetec / 2) * JEMNOST;
      tah = { vrstva, hodnota, x: m.x * JEMNOST, y: m.y * JEMNOST, r };
      promitnout(vrstva, malovatKruh(mapa[vrstva], w, h, tah.x, tah.y, r, hodnota));
    } else if (id === 'bod') {
      zapamatovat('mlha');
      const dosah = nastaveni.dosah > 0 ? (nastaveni.dosah / STOPY_NA_POLICKO) * JEMNOST : Infinity;
      const obd = odkrytZBodu(mapa.jeskyne, mapa.mlha, w, h, m.x * JEMNOST, m.y * JEMNOST, dosah);
      if (obd) promitnout('mlha', obd);
      else { zpet.pop(); hlaska('Odtud už není nic nového vidět.'); }
    } else if (id === 'pavucina') {
      const i = nejblizsiPavucina(m.x, m.y);
      if (nastaveni.rezim === 'hra') {
        if (i < 0) return hlaska('Tady žádná pavučina není.');
        zapamatovat('pavuciny');
        mapa.pavuciny[i].skryta = !mapa.pavuciny[i].skryta;
        hlaska(mapa.pavuciny[i].skryta ? 'Pavučina je zase skrytá.' : 'Hráči pavučinu vidí.');
      } else if (e.altKey) {
        if (i < 0) return;
        zapamatovat('pavuciny');
        mapa.pavuciny.splice(i, 1);
      } else {
        const bx = Math.floor(m.x * JEMNOST);
        const by = Math.floor(m.y * JEMNOST);
        if (bx < 0 || by < 0 || bx >= w || by >= h || mapa.jeskyne[by * w + bx] !== 1) return hlaska('Pavučina musí být v jeskyni.');
        zapamatovat('pavuciny');
        mapa.pavuciny.push({ x: m.x, y: m.y, r: nastaveni.pavucina, semeno: noveSemeno(), skryta: nastaveni.skryte });
      }
      pohled.zmenaPavucin();
      zmeneno({ mapa: true });
    }
  });

  platno.addEventListener('pointermove', (e) => {
    const { sx, sy } = poMysi(e);
    alt = e.altKey;
    if (posun) {
      pohled.posunout(sx - posun.sx, sy - posun.sy);
      posun = { sx, sy };
      return;
    }
    if (!mapa) return;
    kurzor = pohled.obrazovkaNaMapu(sx, sy);
    $('#poloha').textContent = `${Math.floor(kurzor.x)}, ${Math.floor(kurzor.y)}`;
    if (tah) {
      const { w, h } = rozmeryJemne(mapa);
      const x = kurzor.x * JEMNOST;
      const y = kurzor.y * JEMNOST;
      promitnout(tah.vrstva, malovatTah(mapa[tah.vrstva], w, h, tah.x, tah.y, x, y, tah.r, tah.hodnota));
      tah.x = x;
      tah.y = y;
    }
    pohled.prekreslit();
  });

  const konecTahu = () => {
    if (tah) { tah = null; naplanovatStav(); }
    posun = null;
    platno.classList.remove('posouvam');
  };
  platno.addEventListener('pointerup', konecTahu);
  platno.addEventListener('pointercancel', konecTahu);
  platno.addEventListener('pointerleave', () => { kurzor = null; pohled.prekreslit(); });

  platno.addEventListener('wheel', (e) => {
    e.preventDefault();
    const { sx, sy } = poMysi(e);
    pohled.priblizit(Math.exp(-e.deltaY * 0.0015), sx, sy);
    obnovitZoom();
  }, { passive: false });

  // Obrys štětce, dosah světla, rámeček výřezu hráčů.
  pohled.priKresleni = (ctx, p) => {
    if (nastaveni.rezim === 'hra' && nastaveni.vyrez === 'muj' && mujVyrez) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 190, 147, 0.8)';
      ctx.setLineDash([8 / p.zoom, 6 / p.zoom]);
      ctx.lineWidth = 2 / p.zoom;
      ctx.strokeRect(mujVyrez.x0 * PX, mujVyrez.y0 * PX, (mujVyrez.x1 - mujVyrez.x0) * PX, (mujVyrez.y1 - mujVyrez.y0) * PX);
      ctx.restore();
    }
    if (!kurzor || posun) return;
    const id = nastaveni.nastroj;
    let r = 0;
    if (STETCE.has(id)) r = nastaveni.stetec / 2;
    else if (id === 'bod') r = nastaveni.dosah > 0 ? nastaveni.dosah / STOPY_NA_POLICKO : 0;
    else if (id === 'pavucina' && nastaveni.rezim === 'editor') r = nastaveni.pavucina;
    ctx.save();
    const smaze = (id === 'guma' || id === 'zakryt') !== alt;
    ctx.strokeStyle = smaze ? 'rgba(212, 106, 94, 0.95)' : 'rgba(236, 228, 211, 0.9)';
    ctx.lineWidth = 1.5 / p.zoom;
    if (r > 0) {
      ctx.beginPath();
      ctx.arc(kurzor.x * PX, kurzor.y * PX, r * PX, 0, Math.PI * 2);
      if (id === 'bod') ctx.setLineDash([6 / p.zoom, 5 / p.zoom]);
      ctx.stroke();
    }
    if (id === 'bod' || id === 'pavucina') {
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(kurzor.x * PX, kurzor.y * PX, 3 / p.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // ---------- Klávesnice ----------

  const vPoli = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox' && e.target.type !== 'radio';

  window.addEventListener('keydown', (e) => {
    alt = e.altKey;
    if (e.key === 'Alt') { e.preventDefault(); pohled.prekreslit(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); ulozitDoSouboru(); return; }
    if (vPoli(e) || document.querySelector('dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? zopakovat() : vratit(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); zopakovat(); return; }
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === ' ') { mezernik = true; platno.classList.add('muzu-posouvat'); e.preventDefault(); return; }
    if (e.key === '[' || e.key === ']') {
      const krok = nastaveni.stetec >= 4 ? 1 : 0.5;
      nastaveni.stetec = Math.min(12, Math.max(0.5, nastaveni.stetec + (e.key === ']' ? krok : -krok)));
      ulozitNastaveni();
      obnovitPanel();
      pohled.prekreslit();
      return;
    }
    if (e.key === '0') { pohled.vejitSe({ x0: 0, y0: 0, x1: mapa.sirka, y1: mapa.vyska }, { okraj: 0.04 }); obnovitZoom(); return; }
    if (e.key.toLowerCase() === 'm') { prepnoutRezim(nastaveni.rezim === 'editor' ? 'hra' : 'editor'); return; }
    const n = nastrojeRezimu().find((x) => x.klavesa.toLowerCase() === e.key.toLowerCase());
    if (n) vybratNastroj(n.id);
  });
  window.addEventListener('keyup', (e) => {
    alt = e.altKey;
    if (e.key === ' ') { mezernik = false; platno.classList.remove('muzu-posouvat'); }
    pohled.prekreslit();
  });
  window.addEventListener('blur', () => { mezernik = false; alt = false; });

  // ---------- Panel a lišta ----------

  const obnovitNastroje = () => {
    const nav = $('#nastroje');
    nav.replaceChildren(...nastrojeRezimu().map((n) => {
      const b = document.createElement('button');
      b.className = 'nastroj' + (n.id === nastaveni.nastroj ? ' aktivni' : '');
      b.innerHTML = `<span class="ikona">${n.ikona}</span><span>${n.nazev}</span><kbd>${n.klavesa}</kbd>`;
      b.title = `${n.nazev} (${n.klavesa}): ${n.tip}`;
      b.onclick = () => vybratNastroj(n.id);
      return b;
    }));
    document.querySelectorAll('.prepinac [data-rezim]').forEach((b) => b.classList.toggle('aktivni', b.dataset.rezim === nastaveni.rezim));
    koren.dataset.rezim = nastaveni.rezim;
    $('#tip').textContent = nastroj().tip;
    platno.dataset.nastroj = nastaveni.nastroj;
    document.querySelector('[data-pro="stetec"]').hidden = !STETCE.has(nastaveni.nastroj);
  };

  const obnovitZoom = () => { $('#zoom').textContent = `${Math.round(pohled.zoom * 100)} %`; };

  const obnovitTlacitka = () => {
    $('#tl-zpet').disabled = !zpet.length;
    $('#tl-vpred').disabled = !vpred.length;
  };

  const nastavitStavUlozeni = (text) => { $('#ulozeni').textContent = text; };

  const obnovitPanel = () => {
    if (!mapa) return;
    $('#nazev').value = mapa.nazev;
    $('#stetec').value = nastaveni.stetec;
    $('#stetec-hodnota').textContent = `${String(nastaveni.stetec).replace('.', ',')} pol. (${nastaveni.stetec * STOPY_NA_POLICKO} ft)`;
    $('#pavucina').value = nastaveni.pavucina;
    $('#pavucina-hodnota').textContent = `${String(nastaveni.pavucina).replace('.', ',')} pol.`;
    $('#skryte').checked = nastaveni.skryte;
    document.querySelectorAll('[name="mrizka"]').forEach((r) => { r.checked = r.value === mapa.mrizka.typ; });
    $('#kryti-dm').value = mapa.mrizka.dm;
    $('#kryti-dm-hodnota').textContent = `${mapa.mrizka.dm} %`;
    $('#kryti-hraci').value = mapa.mrizka.hraci;
    $('#kryti-hraci-hodnota').textContent = `${mapa.mrizka.hraci} %`;
    $('#rozmer').textContent = `${mapa.sirka} × ${mapa.vyska} políček (${mapa.sirka * STOPY_NA_POLICKO} × ${mapa.vyska * STOPY_NA_POLICKO} ft)`;
    $('#dosah').value = String(nastaveni.dosah);
    document.querySelectorAll('[name="vyrez"]').forEach((r) => { r.checked = r.value === nastaveni.vyrez; });
    $('#poslat-vyrez').hidden = nastaveni.vyrez !== 'muj';
    $('#ukazat-mlhu').checked = nastaveni.ukazatMlhu;
    pohled.ukazatMlhu = nastaveni.ukazatMlhu || nastaveni.rezim === 'hra';
    obnovitTlacitka();
    obnovitZoom();
  };

  $('#nazev').addEventListener('change', (e) => {
    mapa.nazev = e.target.value.trim() || 'Bez názvu';
    e.target.value = mapa.nazev;
    zmeneno({ mapa: true });
  });
  $('#nazev').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  document.querySelectorAll('.prepinac [data-rezim]').forEach((b) => { b.onclick = () => prepnoutRezim(b.dataset.rezim); });
  $('#tl-zpet').onclick = vratit;
  $('#tl-vpred').onclick = zopakovat;
  $('#tl-hraci').onclick = () => { try { spojeni.otevritHrace(); } catch (e) { hlaska(e.message, 'chyba'); } };
  $('#tl-soubor').onclick = () => ulozitDoSouboru();
  $('#tl-vejit').onclick = () => { pohled.vejitSe({ x0: 0, y0: 0, x1: mapa.sirka, y1: mapa.vyska }, { okraj: 0.04 }); setTimeout(obnovitZoom, 750); };

  $('#stetec').addEventListener('input', (e) => { nastaveni.stetec = Number(e.target.value); ulozitNastaveni(); obnovitPanel(); });
  $('#pavucina').addEventListener('input', (e) => { nastaveni.pavucina = Number(e.target.value); ulozitNastaveni(); obnovitPanel(); });
  $('#skryte').addEventListener('change', (e) => { nastaveni.skryte = e.target.checked; ulozitNastaveni(); });

  let mrizkaPred = null;
  const zmenaMrizky = (fn, okamzite) => {
    if (!mrizkaPred) { mrizkaPred = true; zapamatovat('vse'); }
    fn();
    obnovitPanel();
    clearTimeout(zmenaMrizky.cas);
    zmenaMrizky.cas = setTimeout(() => { pohled.prekreslitVse(); mrizkaPred = null; }, okamzite ? 0 : 120);
    zmeneno({ mapa: true });
  };
  document.querySelectorAll('[name="mrizka"]').forEach((r) => r.addEventListener('change', () => zmenaMrizky(() => { mapa.mrizka.typ = r.value; }, true)));
  $('#kryti-dm').addEventListener('input', (e) => zmenaMrizky(() => { mapa.mrizka.dm = Number(e.target.value); }));
  $('#kryti-hraci').addEventListener('input', (e) => {
    mapa.mrizka.hraci = Number(e.target.value);
    obnovitPanel();
    zmeneno({ mapa: true });
  });

  $('#dosah').addEventListener('change', (e) => { nastaveni.dosah = Number(e.target.value); ulozitNastaveni(); pohled.prekreslit(); });
  document.querySelectorAll('[name="vyrez"]').forEach((r) => r.addEventListener('change', () => {
    nastaveni.vyrez = r.value;
    if (r.value === 'muj' && !mujVyrez) mujVyrez = pohled.vyrez();
    ulozitNastaveni();
    obnovitPanel();
    pohled.prekreslit();
    spojeni.poslat({ typ: 'zobrazeni', zobrazeni: zobrazeni() });
  }));
  $('#poslat-vyrez').onclick = () => {
    mujVyrez = pohled.vyrez();
    spojeni.poslat({ typ: 'zobrazeni', zobrazeni: zobrazeni() });
    pohled.prekreslit();
    hlaska('Hráči teď vidí tvůj výřez.');
  };
  $('#ukazat-mlhu').addEventListener('change', (e) => { nastaveni.ukazatMlhu = e.target.checked; ulozitNastaveni(); obnovitPanel(); pohled.prekreslit(); });
  $('#odkryt-vse').onclick = () => {
    zapamatovat('mlha');
    mapa.mlha.fill(1);
    pohled.zmenaMlhy();
    zmeneno({ mlha: true });
  };
  $('#zakryt-vse').onclick = () => {
    if (!confirm('Zakrýt hráčům celou mapu? (Jde vrátit přes Zpět.)')) return;
    zapamatovat('mlha');
    mapa.mlha.fill(0);
    pohled.zmenaMlhy();
    zmeneno({ mlha: true });
  };
  $('#export-png').onclick = () => {
    pohled.obrazekMapy().toBlob((blob) => uloziste.stahnout(blob, `${mapa.nazev}.png`), 'image/png');
  };

  // ---------- Dialogy ----------

  const ulozitDoSouboru = async () => {
    try {
      const soubor = await uloziste.ulozitDoSouboru(serializovat(mapa), mapa.nazev, souboryMap.get(idMapy));
      if (soubor) {
        souboryMap.set(idMapy, soubor);
        hlaska(`Uloženo do souboru ${soubor.name}`);
      } else hlaska('Soubor mapy je ve Stažených souborech.');
    } catch (e) {
      hlaska(e.message, 'chyba');
    }
  };

  const dlgMapy = $('#dlg-mapy');
  const vykreslitSeznamMap = () => {
    const seznam = uloziste.seznam();
    const tbody = $('#seznam-map');
    tbody.replaceChildren();
    if (!seznam.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="tlumene">Zatím žádné mapy.</td></tr>';
      return;
    }
    for (const m of seznam) {
      const tr = document.createElement('tr');
      if (m.id === idMapy) tr.className = 'aktualni';
      const datum = m.upraveno ? new Date(m.upraveno).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      tr.innerHTML = `<td class="jmeno"></td><td>${m.sirka} × ${m.vyska}</td><td class="tlumene">${datum}</td><td class="akce"></td>`;
      tr.querySelector('.jmeno').textContent = m.nazev + (m.id === idMapy ? ' (otevřená)' : '');
      const akce = tr.querySelector('.akce');
      const tl = (text, fn, trida = '') => {
        const b = document.createElement('button');
        b.textContent = text;
        b.className = trida;
        b.onclick = fn;
        akce.append(b);
      };
      tl('Otevřít', () => {
        if (casUlozeni) ulozitHned();
        try {
          otevritMapu(nacist(uloziste.nacist(m.id)), m.id);
          dlgMapy.close();
        } catch (e) { hlaska(e.message, 'chyba'); }
      });
      tl('Duplikovat', () => {
        if (casUlozeni) ulozitHned();
        const data = uloziste.nacist(m.id);
        uloziste.ulozit(noveId(), { ...data, nazev: `${data.nazev} (kopie)` });
        vykreslitSeznamMap();
      });
      tl('Smazat', () => {
        if (m.id === idMapy) return hlaska('Otevřenou mapu smazat nejde. Otevři nejdřív jinou.', 'chyba');
        if (!confirm(`Smazat mapu „${m.nazev}“ z prohlížeče? Soubory na disku zůstanou.`)) return;
        uloziste.smazat(m.id);
        vykreslitSeznamMap();
      }, 'nebezpecne');
      tbody.append(tr);
    }
  };
  $('#tl-mapy').onclick = () => { if (casUlozeni) ulozitHned(); vykreslitSeznamMap(); dlgMapy.showModal(); };
  $('#mapy-nova').onclick = () => { dlgMapy.close(); $('#dlg-nova').showModal(); };
  $('#mapy-soubor').onclick = async () => {
    try {
      const vysledek = await uloziste.otevritSoubor();
      if (!vysledek) return;
      const nova = nacist(vysledek.data);
      if (casUlozeni) ulozitHned();
      const id = noveId();
      otevritMapu(nova, id);
      if (vysledek.soubor) souboryMap.set(id, vysledek.soubor);
      ulozitHned();
      dlgMapy.close();
      hlaska(`Mapa „${nova.nazev}“ je otevřená.`);
    } catch (e) { hlaska(e.message, 'chyba'); }
  };
  document.querySelectorAll('dialog [data-zavrit]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

  $('#form-nova').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    zalozitMapu({ nazev: f.get('nazev'), sirka: f.get('sirka'), vyska: f.get('vyska'), mrizka: f.get('mrizka') });
    $('#dlg-nova').close();
  });

  $('#tl-velikost').onclick = () => {
    $('#vel-sirka').value = mapa.sirka;
    $('#vel-vyska').value = mapa.vyska;
    $('#dlg-velikost').showModal();
  };
  $('#form-velikost').addEventListener('submit', (e) => {
    e.preventDefault();
    zapamatovat('vse');
    mapa = zmenitVelikost(mapa, $('#vel-sirka').value, $('#vel-vyska').value);
    pohled.nastavitMapu(mapa);
    obnovitPanel();
    zmeneno({ mapa: true });
    $('#dlg-velikost').close();
  });

  // ---------- Hlášky ----------

  let casHlasky = 0;
  function hlaska(text, typ = 'info') {
    const el = $('#hlaska');
    el.textContent = text;
    el.className = `hlaska viditelna ${typ}`;
    clearTimeout(casHlasky);
    casHlasky = setTimeout(() => { el.className = 'hlaska'; }, typ === 'chyba' ? 6000 : 2500);
  }

  // ---------- Start ----------

  obnovitNastroje();
  const posledni = uloziste.posledni();
  const data = posledni && uloziste.nacist(posledni);
  if (data) {
    try { otevritMapu(nacist(data), posledni); } catch (e) { hlaska(e.message, 'chyba'); zalozitMapu({}); }
  } else {
    zalozitMapu({ nazev: 'Moje první jeskyně' });
    hlaska('Vyber štětec Jeskyně a táhni myší po plátně.');
  }
}

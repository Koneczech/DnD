// Spojení admina a hráčské obrazovky v samostatné aplikaci: dvě okna téhož prohlížeče,
// zprávy přes postMessage. Admin hráčské okno otevře; hráčské okno se hlásí každých 1,5 s,
// takže po obnovení admina (F5) se spojení samo naváže a admin pošle celý stav znovu.
// V Hubu rozhraní nahradí WebSocket (/api/zive) se stejnými zprávami.
//
// Zprávy admin → hráči: { typ: 'stav', mapa, zobrazeni } · { typ: 'mlha', mlha } · { typ: 'zobrazeni', zobrazeni }
// Zprávy hráči → admin: { typ: 'ahoj' } · { typ: 'ziju', maStav }

const ZNACKA = 'dnd-jeskyne';
const JMENO_OKNA = 'dnd-jeskyne-hraci';
const INTERVAL = 1500;
const TIMEOUT = 4500;

export function spojeniAdmin({ priPripojeni, priZmeneStavu }) {
  let okno = null;
  let posledni = 0;
  let pripojeno = false;

  const nastavit = (stav) => {
    if (stav === pripojeno) return;
    pripojeno = stav;
    priZmeneStavu?.(stav);
  };

  window.addEventListener('message', (e) => {
    const z = e.data;
    if (!z || z.znacka !== ZNACKA || !e.source) return;
    if (z.typ !== 'ahoj' && z.typ !== 'ziju') return;
    const nove = okno !== e.source;
    okno = e.source;
    posledni = Date.now();
    nastavit(true);
    if (nove || z.typ === 'ahoj' || !z.maStav) priPripojeni?.();
  });

  setInterval(() => nastavit(!!okno && !okno.closed && Date.now() - posledni < TIMEOUT), 1000);

  return {
    druh: 'okna',
    otevritHrace() {
      if (okno && !okno.closed) { okno.focus(); return; }
      const url = location.href.split('#')[0] + '#hraci';
      const nove = window.open(url, JMENO_OKNA, 'popup=yes,width=1280,height=760');
      if (!nove) throw new Error('Prohlížeč zablokoval nové okno. Povol vyskakovací okna pro tuto stránku.');
      okno = nove;
    },
    poslat(zprava) {
      if (okno && !okno.closed) okno.postMessage({ znacka: ZNACKA, ...zprava }, '*');
    },
    get pripojeno() { return pripojeno; },
  };
}

export function spojeniHraci({ priZprave, maStav }) {
  const admin = window.opener;
  window.addEventListener('message', (e) => {
    if (!admin || e.source !== admin) return;
    const z = e.data;
    if (z && z.znacka === ZNACKA) priZprave(z);
  });
  const hlasit = (typ) => {
    try { admin?.postMessage({ znacka: ZNACKA, typ, maStav: maStav() }, '*'); } catch { /* admin zavřený */ }
  };
  hlasit('ahoj');
  setInterval(() => hlasit('ziju'), INTERVAL);
  return {
    druh: 'okna',
    get maAdmina() { return !!admin && !admin.closed; },
  };
}

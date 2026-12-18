// Hráčská obrazovka: jen zobrazuje, co DM odkryl. Žádné ovládání kromě celé obrazovky.

import { JEMNOST, nacist, rleDekodovat, rozmeryJemne } from '../jadro/model.js';
import { obdelnikOdkryteho } from '../jadro/mlha.js';
import { Pohled } from './pohled.js';

const $ = (s) => document.querySelector(s);

export function spustitHrace({ vytvoritSpojeni }) {
  $('#hraci').hidden = false;
  document.title = 'Jeskyně — hráči';
  const pohled = new Pohled($('#platno-hraci'), { role: 'hraci', pozadi: '#07080c' });
  let mapa = null;
  let zobrazeni = { vyrez: 'odkryte', muj: null };
  let posledniCil = '';

  const aplikovatVyrez = ({ animace = true } = {}) => {
    if (!mapa) return;
    let cil = null;
    if (zobrazeni.vyrez === 'cela') cil = { x0: 0, y0: 0, x1: mapa.sirka, y1: mapa.vyska };
    else if (zobrazeni.vyrez === 'muj' && zobrazeni.muj) cil = zobrazeni.muj;
    else {
      const { w, h } = rozmeryJemne(mapa);
      const obd = obdelnikOdkryteho(mapa.mlha, w, h);
      if (!obd) return;
      cil = { x0: obd.x0 / JEMNOST - 1, y0: obd.y0 / JEMNOST - 1, x1: (obd.x1 + 1) / JEMNOST + 1, y1: (obd.y1 + 1) / JEMNOST + 1 };
    }
    const klic = JSON.stringify(cil);
    if (klic === posledniCil) return;
    posledniCil = klic;
    pohled.vejitSe(cil, { okraj: zobrazeni.vyrez === 'muj' ? 0 : 0.04, animace });
  };

  const cekam = (text) => {
    $('#cekam').hidden = !text;
    if (text) $('#cekam-text').textContent = text;
  };

  vytvoritSpojeni({
    maStav: () => !!mapa,
    priZprave: (z) => {
      try {
        if (z.typ === 'stav') {
          const prvni = !mapa;
          mapa = nacist(z.mapa);
          zobrazeni = z.zobrazeni || zobrazeni;
          pohled.nastavitMapu(mapa, { vejitSe: prvni });
          if (prvni) posledniCil = '';
          aplikovatVyrez({ animace: !prvni });
          cekam(null);
        } else if (z.typ === 'mlha' && mapa) {
          mapa.mlha = rleDekodovat(z.mlha, mapa.mlha.length);
          pohled.zmenaMlhy();
          aplikovatVyrez();
        } else if (z.typ === 'zobrazeni' && mapa) {
          zobrazeni = z.zobrazeni;
          aplikovatVyrez();
        }
      } catch (e) {
        cekam(`Chyba: ${e.message}`);
      }
    },
  });

  if (!window.opener) cekam('Tohle je hráčská obrazovka. Otevři ji tlačítkem Hráčská obrazovka v okně DM.');

  window.addEventListener('resize', () => { posledniCil = ''; setTimeout(() => aplikovatVyrez({ animace: false }), 50); });

  // Celá obrazovka dvojklikem (F11 funguje taky). Kurzor zmizí, když se myš nehýbe.
  $('#hraci').addEventListener('dblclick', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  });
  let casKurzoru = 0;
  window.addEventListener('mousemove', () => {
    document.body.classList.remove('bez-kurzoru');
    clearTimeout(casKurzoru);
    casKurzoru = setTimeout(() => document.body.classList.add('bez-kurzoru'), 2000);
  });
}

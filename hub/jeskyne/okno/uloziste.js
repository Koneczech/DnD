// Ukládání pro samostatnou aplikaci (jeden HTML soubor bez serveru).
// Mapy se průběžně ukládají do prohlížeče (localStorage); soubor .json je záloha a přenos.
// V Hubu tohle rozhraní nahradí ukládání přes server do složky map (stejné metody).

const PREFIX = 'dnd-jeskyne:';
const KLIC_SEZNAMU = `${PREFIX}seznam`;
const KLIC_POSLEDNI = `${PREFIX}posledni`;

const cist = (klic) => {
  try { return JSON.parse(localStorage.getItem(klic) || 'null'); } catch { return null; }
};

export function vytvoritUloziste() {
  const seznam = () => (cist(KLIC_SEZNAMU) || []).sort((a, b) => String(b.upraveno).localeCompare(String(a.upraveno)));

  return {
    druh: 'prohlizec',

    seznam,

    nacist(id) {
      return cist(`${PREFIX}mapa:${id}`);
    },

    /** Uloží mapu do prohlížeče. Vyhodí Error, když je úložiště plné. */
    ulozit(id, data) {
      const upraveno = new Date().toISOString();
      try {
        localStorage.setItem(`${PREFIX}mapa:${id}`, JSON.stringify({ ...data, upraveno }));
      } catch {
        throw new Error('Úložiště prohlížeče je plné. Ulož mapu do souboru a smaž staré mapy.');
      }
      const s = seznam().filter((m) => m.id !== id);
      s.push({ id, nazev: data.nazev, sirka: data.sirka, vyska: data.vyska, upraveno });
      localStorage.setItem(KLIC_SEZNAMU, JSON.stringify(s));
    },

    smazat(id) {
      localStorage.removeItem(`${PREFIX}mapa:${id}`);
      localStorage.setItem(KLIC_SEZNAMU, JSON.stringify(seznam().filter((m) => m.id !== id)));
    },

    posledni: () => localStorage.getItem(KLIC_POSLEDNI),
    nastavitPosledni: (id) => localStorage.setItem(KLIC_POSLEDNI, id),

    /**
     * Uloží do souboru. Chrome a Edge se poprvé zeptají, kam; s vráceným `soubor` pak ukládají
     * do stejného souboru bez ptaní. Jinde se soubor stáhne. Vrací soubor nebo null.
     */
    async ulozitDoSouboru(data, nazev, soubor = null) {
      const text = JSON.stringify(data, null, 1);
      if (window.showSaveFilePicker) {
        try {
          soubor = soubor || await window.showSaveFilePicker({
            suggestedName: `${nazev}.jeskyne.json`,
            types: [{ description: 'Mapa jeskyně', accept: { 'application/json': ['.json'] } }],
          });
          const zapis = await soubor.createWritable();
          await zapis.write(text);
          await zapis.close();
          return soubor;
        } catch (e) {
          if (e?.name === 'AbortError') return soubor;
          if (soubor) throw new Error(`Soubor se nepodařilo uložit: ${e.message}`);
        }
      }
      stahnout(new Blob([text], { type: 'application/json' }), `${nazev}.jeskyne.json`);
      return null;
    },

    /** Otevře soubor mapy. Vrací { data, soubor } nebo null (zrušeno). */
    async otevritSoubor() {
      if (window.showOpenFilePicker) {
        try {
          const [soubor] = await window.showOpenFilePicker({ types: [{ description: 'Mapa jeskyně', accept: { 'application/json': ['.json'] } }] });
          return { data: JSON.parse(await (await soubor.getFile()).text()), soubor };
        } catch (e) {
          if (e?.name === 'AbortError') return null;
          if (e instanceof SyntaxError) throw new Error('Soubor není platný JSON.');
        }
      }
      return new Promise((hotovo, chyba) => {
        const vstup = document.createElement('input');
        vstup.type = 'file';
        vstup.accept = '.json,application/json';
        vstup.onchange = async () => {
          const f = vstup.files?.[0];
          if (!f) return hotovo(null);
          try { hotovo({ data: JSON.parse(await f.text()), soubor: null }); } catch { chyba(new Error('Soubor není platný JSON.')); }
        };
        vstup.click();
      });
    },

    stahnout,
  };
}

export function stahnout(blob, nazev) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nazev;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

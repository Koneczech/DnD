# Jeskyně — kreslení jeskyní a mlha války

Samostatná aplikace: jeden soubor `Apps/Jeskyne/jeskyne.html`, který se otevře dvojklikem v Chrome nebo Edge. Nic se neinstaluje a nepotřebuje Hub ani Node.js. Později ji převezme Hub (oddíl Převod do Hubu).

## Jak ji používat

| Kdy | Co uděláš |
| --- | --- |
| Poprvé | Dvojklik na `Dokumenty\DnD\repo\Apps\Jeskyne\jeskyne.html` (nebo zástupce na ploše). Otevře se admin s prázdnou mapou 60 × 40 políček |
| Kreslení | **Editor** → štětec **Jeskyně** (B) a táhni myší. **Guma** (E) vrací skálu, ostrůvky skály vzniknou gumou uvnitř místnosti. Velikost štětce `[` `]` |
| Voda | Štětec **Voda** (W). Voda je vidět jen v jeskyni, takže ji klidně přetáhni přes stěnu |
| Pavučiny | **Pavučina** (S) a klik: vlákna se sama přichytí ke stěnám (v rohu, v chodbě i uprostřed místnosti). Alt + klik smaže. Zaškrtnuté **Nové pavučiny skryté** = hráči je neuvidí, dokud je neodkryješ |
| Mřížka | Panel vpravo: čtverce nebo šestiúhelníky, viditelnost zvlášť u tebe a u hráčů (0–100 %). Mřížka je jen v jeskyni |
| Hráči | **Hráčská obrazovka** nahoře otevře druhé okno. Přetáhni ho na TV nebo druhý monitor a stiskni **F11** (nebo dvojklik). Zelená tečka = připojeno |
| Hra | **Hra** (nebo klávesa M). **Odkrýt** (B) štětcem, **Zakrýt** (E), **Z bodu** (L): klikni, kde družina stojí, a odkryje se, co je odtud vidět, do dosahu světla. Za roh chodby se nedohlédne |
| Skrytá pavučina | V režimu Hra nástroj **Pavučina** a klik na čárkovanou pavučinu: hráči ji uvidí |
| Výřez u hráčů | **Podle odkrytého** (obrazovka se sama posune na odkrytou část), **Celá mapa**, nebo **Můj výřez** a tlačítko Poslat, co teď vidím |
| Chyba | Ctrl+Z vrátí poslední krok (i odkrytí). Ctrl+Y znovu |
| Uložení | Mapy se samy ukládají v prohlížeči (**☰ Mapy**: seznam, nová, duplikovat, smazat). **Uložit do souboru** (Ctrl+S) je záloha `.jeskyne.json`; Chrome se poprvé zeptá kam, pak ukládá bez ptaní |
| Export | **Export PNG**: celá mapa pro DM, bez mlhy |

Ovládání plátna: kolečko přibližuje, pravé tlačítko nebo mezerník posouvá, `0` ukáže celou mapu.

**Kam ukládat soubory map:** mimo repo, například `Dokumenty\DnD\mapy`. Repo je veřejné a mapa by hráčům prozradila jeskyni (⚠ bod 159).

**Obnovení okna:** když admin obnovíš (F5), hráčské okno zůstane a do dvou sekund se znovu připojí. Zavřené hráčské okno otevře znovu tlačítko Hráčská obrazovka.

## Co zatím neumí

- **Odkrývání po místnostech kliknutím** (automatické rozpoznání místností a chodeb, zvýraznění při najetí). Přijde v další verzi; k vyladění potřebuji náčrt skutečné jeskyně.
- Dvě úrovně mlhy (prozkoumané, ale teď mimo dohled), žeton družiny, dveře a schody, popisky místností.
- Hráčská obrazovka jako zdroj v OBS: bez serveru jde jen přes Window Capture. Plně až v Hubu.

## Jak to funguje uvnitř

- **Mapa** je mřížka políček (1 políčko = 5 ft, 5–100 políček na stranu). Každé políčko má 4 × 4 buňky. Vrstvy jeskyně, vody a mlhy jsou masky po buňkách.
- **Vzhled** dopočítá vykreslování z masky: pole vzdálenosti k hraně, k němu šum (stejné semeno mapy = vždy stejný okraj), světlý lem, zrnka jinovatky do skály, stín u stěny, textura podlahy. Voda má vlastní pole a dvě vlnky u břehu.
- **Odkrytí z bodu** vrhá paprsky z místa kliknutí po buňkách. Paprsek končí o první buňku skály a neprojde mezerou, kde se dvě buňky skály dotýkají jen rohem. Kolem viditelné podlahy se odkryje pás skály, aby byl vidět lem stěny.

## Převod do Hubu

Kód je rozdělený tak, aby ho Hub převzal bez přepisování:

| Část | Kde | V Hubu |
| --- | --- | --- |
| Jádro (data, formát, vykreslení, mlha, pavučiny) | `hub/jeskyne/jadro/` | beze změny; čisté moduly bez DOM, testy v `hub/test/jeskyne.test.js` |
| Aplikace (admin, hráčská obrazovka, plátno) | `hub/jeskyne/aplikace/` | beze změny; ukládání a spojení dostává zvenku |
| Adaptéry okna | `hub/jeskyne/okno/` | nahradí je adaptéry Hubu se stejnými metodami |
| Vstup a sestavení | `aplikace/start.js`, `hub/skripty/jeskyne.js` | Hub servíruje moduly přímo (bez sestavení) a v `start` předá svoje adaptéry |

**Rozhraní úložiště** (`okno/uloziste.js`): `seznam()`, `nacist(id)`, `ulozit(id, data)`, `smazat(id)`, `posledni()`, `nastavitPosledni(id)`, `ulozitDoSouboru(data, nazev, soubor)`, `otevritSoubor()`, `stahnout(blob, nazev)`. V Hubu: složka map mimo repo (cesta v `hub/.env`), zápis přes `hub/server/zapis.js`.

**Zprávy mezi adminem a hráči** (`okno/spojeni.js`, v Hubu WebSocket `/api/zive`):

| Směr | Zpráva | Obsah |
| --- | --- | --- |
| admin → hráči | `stav` | `mapa` (celý soubor mapy i s mlhou), `zobrazeni` |
| admin → hráči | `mlha` | `mlha` (maska v RLE base64) |
| admin → hráči | `zobrazeni` | `{ vyrez: 'odkryte' \| 'cela' \| 'muj', muj: { x0, y0, x1, y1 } }` v políčkách |
| hráči → admin | `ahoj`, `ziju` | `maStav`: hráčská obrazovka už mapu má |

V Hubu bude hráčská obrazovka výstup `vystupy/jeskyne.html` jako Browser Source v OBS (TV) a admin obrazovka v panelu.

**Formát souboru** (`format: "dnd-jeskyne"`, `verze: 1`): `nazev`, `sirka`, `vyska` (políčka), `jemnost: 4`, `semeno`, `mrizka { typ: ctverec | hex, dm, hraci }` (viditelnost 0–100), `jeskyne`, `voda`, `mlha` (masky: délky úseků 0/1 jako varint v base64), `pavuciny [{ x, y, r, semeno, skryta }]` (x, y, r v políčkách). Novější verze aplikace starší soubory načte; starší verze novější soubor odmítne s hláškou.

## Úpravy

Zdroj se upravuje v `hub/jeskyne/`, pak `cd hub && npm run jeskyne` obnoví `Apps/Jeskyne/jeskyne.html`. Test hlídá, že sestavený soubor odpovídá zdroji.

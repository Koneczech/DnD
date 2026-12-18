# Rozcestník

Jedno místo, kde je vidět stav všech částí kampaně a kdo na čem dělá. Stav k 31. 10. 2026.

**Pravidla pro každou relaci Clauda (Claude Code i Claude projekty):**

1. Na začátku si přečti tento soubor.
2. Dělej jen na součásti, kterou vlastníš (tabulka Součásti). Když potřebuješ změnu v cizí součásti, zapiš ji do **Předávek** a nedělej ji sám.
3. Rozdělanou práci vždy pushni do větve na GitHubu. Nic nesmí zůstat jen v lokální pracovní kopii.
4. Na konci uprav tabulky, kterých se práce týká, a připiš řádek do **Deníku**.

Podrobnosti mají svá místa a tady se neopakují: funkce Hubu jsou v `PREHLED.md`, rozhodnutí v `ZADANI.md` a cesta přepisu do kánonu v `reference/prepis-kanon.md`.

## Součásti a vlastníci

| Součást | Co to je | Kde žije | Kdo ji staví | Stav |
| --- | --- | --- | --- | --- |
| **DM Hub** | Panel u stolu: OBS, světla, zvuk, souboj, kalendář, modul Kánon (wiki, mapa, editor, web) | toto repo, `hub/` | relace **Hub** (Claude Code ve `Dokumenty\DnD\repo`) | viz `PREHLED.md`; mnoho funkcí ◐ čeká na vyzkoušení u stolu |
| **Návrh po sezení** | Schválení operací z přepisu, rozpory, vyřazení do oddílu Neplatné, zápis do kánonu | toto repo, `hub/` (PR #106 sloučené 31. 10.) | relace **Hub** | ◐ dostavěno podle smlouvy (schéma 2, brána, `vyradit`, `smazat`, Neplatné, rozpory, `kampan/rozpory.yaml`, ⚠ bod 157), ostrý návrh tudy ještě neprošel |
| **Kvalita kánonu** | Měření chyb v kartách, stránka Co opravit | toto repo, `hub/` | relace **Hub** | ◐ 61 % karet bez chyby (89 ze 145); sezení čekající na zápis už chybu nehlásí (⚠ bod 158) |
| **Přepisový nástroj** | Nahrávka → přepis → scénář → podklad a kontrola důkazů | soukromé repo `Koneczech/DnD-prepis` (rozhodnutí 81), lokálně `Dokumenty\DnD\OBS\prepis\prepis-tool` | relace **Přepis** (Claude Code) | ✓ přepis, scénář a kontrola důkazů podle `prepis-kanon.md` § 7; ✓ tři stopy (role stop a ozvěny podle hlasu), kontrola výsledku po přepisu, slovenština pro Albu; ◐ opravy od Clauda u bloků zatím nejsou |
| **Obsah kánonu** | Co ve světě platí: karty, hráčský kánon, zápisy sezení, rozhodnutí | toto repo, `kampan/` | **DM** schvaluje; zapisuje Hub (Návrh po sezení) nebo relace Hub na pokyn DM | ◐ sezení 3 chybí, 8× dořešit, 10 otevřených rozhodnutí |
| **Jeskyně** | Kreslení jeskyní a mlha války (admin a hráčská obrazovka), zatím samostatně jako jeden HTML soubor, později modul Hubu | toto repo: zdroj `hub/jeskyne/`, aplikace `Apps/Jeskyne/jeskyne.html`, návod `reference/jeskyne.md` | relace **Hub** (projekt DnD Hub) | ◐ kreslení, voda, pavučiny, mřížka, hráčská obrazovka a odkrývání štětcem a z bodu (větev `jeskyne-1`); ✗ odkrývání po místnostech |
| **Příprava příběhu** | Oblouky, příprava sezení podle Lazy DM | Claude projekt **Příběh**; výstup do `kampan/sezeni/sNN/priprava-sNN.md` | projekt **Příběh** | ◐ koncept sezení 4 (štola) jen mimo repo |

Notion je archiv jen pro čtení. Kánon v něm nežije (rozhodnutí 1).

## Koloběh sezení

Příprava → hra u stolu → přepis a scénář → návrh a schválení → kánon. Postup je v `reference/prepis-kanon.md`.

| Sezení | Hráno | Příprava v repu | Přepis a scénář | Kánon | Dořešit |
| --- | --- | --- | --- | --- | --- |
| s01 | 29. 8. 2026 (podle nahrávek) | ✗ (Notion) | ✓ | ✓ zápis a hráčský kánon | 3 |
| s02 | 11. 9. 2026 | ✗ (Notion) | ✓ | ✓ PR #101 | 5 |
| s03 | 24. 10. 2026 | ✗ | ◐ scénář zkontrolovaný z 22 % (317 z 1 466 replik), předběžný `s03.yaml` (74 operací) | ✗ jen poznámky ze stolu | – |
| s04 | – | ◐ koncept mimo repo | – | – | – |

## Rozdělané větve

| Větev | Co v ní je | Další krok |
| --- | --- | --- |
| `jeskyne-1` | Jeskyně, první verze: kreslení, voda, pavučiny, mřížka, mlha (štětec, z bodu), hráčská obrazovka, ukládání (⚠ body 159–162) | DM: vyzkoušet `Apps/Jeskyne/jeskyne.html` doma, sloučit PR #118 |
| `oddily-typu` | Prázdné doporučené oddíly typu doplněné do 76 karet (Co ví družina, Jak ho hrát, Příběh, Co tu najdou, DM…); text karet beze změny. Stojí na `balgur` | DM: sloučit PR #116, pak tento |

## Předávky (fronta)

Co jedna část potřebuje od jiné. Hotové položky se mažou, záznam zůstane v Deníku.

| Od | Pro | Co | Stav |
| --- | --- | --- | --- |
| DM | Hub | Po schválení scénáře s03: finální `s03.yaml` podle `prepis-kanon.md` § 3a ve schématu 2 (`schema: 2`, `stav: finalni`, `scenar_verze`). Zkušební průchod předběžného návrhu: 73 ze 74 operací Hub přijme, `o62` mění pole `harptos_konec`, které karta sezení nemá. Při schválení všeho by zápis přidal 4 chyby Kvality kánonu (rozhodnutí 79): Ordwinův dopis, Thirilův prsten a Kapitán lupičů jsou skryté, i když je zmiňuje hráčský kánon (přidat `pole verejne` a odkrytou odrážku), Mrtvá dívka z tábora lupičů má popis jen 73 znaků (nejméně 200). Pole `rozhodnuti_r` v hlavičce Hub nečte, číslo R patří do `r` u rozporu. Odrážky Co ví družina a hráčský kánon podle rozhodnutí 82 (bez hodů a převyprávěných událostí) | čeká |
| DM | – | Dokončit kontrolu scénáře sezení 3 (poslech), pak ho schválit | čeká |
| Kánon | Příběh | 8× dořešit (`kampan/kanon/*` s `doresit: true`), 10 otevřených rozhodnutí; po zápisu sezení 3 i jeho otevřené nitky | čeká |
| Uspořádání | Hub | Ukázat kouzla a podoby z `reference/srd-cz/` u Alby: List postavy → Spells (česky, anglický název v závorce, označit kouzla z listu) a podoby u Divoké podoby; vidí i družina na webu a telefonu | čeká |
| DM | Jeskyně | Náčrt jedné skutečné jeskyně (i focený papír) na vyladění odkrývání po místnostech; potvrdit, že tmavé plochy na screenshotu z watabou jsou voda | čeká |
| Jeskyně | Hub | Zapojit Jeskyni do Hubu: adaptéry úložiště (složka map mimo repo) a spojení (WebSocket `/api/zive`), hráčská obrazovka jako výstup pro OBS. Rozhraní v `reference/jeskyne.md` § Převod do Hubu | až DM řekne |
| Hub | Hub | Úklid kánonu po skupinách podle Kvality kánonu (rozhodnutí 79), souběžně s ostatní prací | čeká |

## Doporučené pořadí

1. DM: dokončit poslech scénáře sezení 3 a schválit ho.
2. Relace Hub: finální `s03.yaml` podle `reference/prepis-kanon.md` § 3a (předávka výše).
3. DM: sezení 3 do kánonu přes Návrh po sezení. Je to první ostrá zkouška celé cesty.
4. Projekt Příběh: příprava sezení 4 do repa, s dořešit body a nitkami ze sezení 3.

## Otevřené

- **Mikrofony na sezení 4** (3 stopy: hráči, DM, zvuk z OBS). Je to největší páka kvality přepisu (viz Změřeno). Varianty jsou v `reference/predavka-prepis-do-kanonu.md`, nic není vybrané. Rozhodnout před sezením 4.
- Cloudový přepis (Soniox, ElevenLabs) jen se souhlasem hráčů.
- Odložené rozpory jsou v `kampan/rozpory.yaml` se `stav: otevrene`; Kontrola dat je hlásí jako varování.
- Lokální pracovní kopie `repo-navrh` a `repo-kvalita` a jejich větve smaže dvojklik na `uklid-pracovnich-kopii.cmd` v `Dokumenty\DnD\repo` (obsah je na GitHubu, skript se po sobě smaže); pak tenhle bod smazat.

## Změřeno (nezkoušet znovu bez nového důvodu)

Výsledky, které jedna relace změřila a jiná by je jinak navrhla znovu.

- **Přepisové modely** (relace Přepis, 28. 10. 2026, zlatý standard sezení 3, díl 2, 0–1500 s, 2 011 slov, podíl chybných slov): WhisperX large-v3 asi 10 %, česky dotrénovaný Whisper 24,1 %, Canary-1B-v2 52,6 %, Parakeet TDT 0.6B v3 58,7 %. Parakeet a Canary běžely na CPU (int8). **Parakeet ani Canary na sezení 3 znovu netestovat.** Znovu porovnat modely má smysl až se zvukem ze 3 stop (sezení 4).
- **Kde vznikají chyby:** na zkontrolovaných 62 % sezení 3 je 14,1 % chybných slov, u DM 8 %, u hráčů 17–28 %. Rozhoduje vzdálenost od mikrofonu, ne model.
- **Rozlišení mluvčích:** pyannote Community-1 (pyannote.audio 4) je nasazená přes WhisperX. Nevyzkoušený je režim „mluví jen jeden“ (exclusive diarization), zkouška na zlatém standardu je u relace Přepis.

## Deník

Jeden řádek na relaci: datum, relace, co se udělalo, kde to je.

- 31. 10. 2026 · Uspořádání (Claude) · audit D&D projektů, rozcestník, smlouva `reference/prepis-kanon.md`, pravidla souběžných relací v `CLAUDE.md`, rozhodnutí DM 77–81, oprava konce sezení 3 · větev `usporadani`
- 31. 10. 2026 · Přepis (Claude Code) · kontrola důkazů podle § 7, schéma 2, odpovědi na § 8, nástroj v soukromém repu · `Koneczech/DnD-prepis`, větev `prepis-odpovedi`, PR #105
- 31. 10. 2026 · Přepis (Claude Code) · Návrh po sezení a Kvalita kánonu přesunuté z lokálních kopií do větve, předávka · větev `prepis-do-kanonu`
- 31. 10. 2026 · Uspořádání (Claude) · PR #102 a #103 sloučené; datum sezení 1; seznam větví k smazání ověřený · větev `s01-datum`
- 31. 10. 2026 · Hub (Claude) · Návrh po sezení dostavěný podle smlouvy: schéma 2 a brána předběžný/finální, `vyradit` (i celé karty), `smazat`, oddíl Neplatné, tlačítka rozporů, registr `kampan/rozpory.yaml` od R17, pojistka Kvality kánonu, filtr Vyřazené; ⚠ bod 157; zkušební průchod předběžného `s03.yaml` · větev `prepis-do-kanonu`, PR #106
- 31. 10. 2026 · Uspořádání (Claude) · `main` (#105) sloučený do `prepis-do-kanonu`, konflikt v rozcestníku vyřešený; předávka Přepis → Hub (tvar `problemy`, `dm`, `blok` v ▶) je v PR #106 hotová · větev `prepis-do-kanonu`
- 31. 10. 2026 · Hub (Claude) · karta sezení podle potvrzeného návrhu (plátno „Karta sezení — návrh“), ⚠ bod 158 · větev `karta-sezeni`, PR #107
- 31. 10. 2026 · Uspořádání (Claude) · návrh `sNN.yaml` píše relace Hub, postup pro DM v `prepis-kanon.md` § 3a · větev `navrh-pise-hub`
- 31. 10. 2026 · Hub (Claude) · přehled typů karet kánonu (artefakt Karty kánonu), rozhodnutí 82 co patří do kánonu, návrh Co ví družina pro skupinu 1 ke schválení · větev `co-patri-do-kanonu`, PR #109
- 31. 10. 2026 · Hub (Claude) · Co ví družina, skupina 1 zapsaná podle schváleného návrhu (24 odrážek u 8 karet, z toho 1 skrytá, 3 přepínače Družina zná, R17 a R18); chyba „Družina to zná, ale nic nevidí“ klesla ze 17 na 10 karet, žádná nová chyba · větev `co-vi-druzina-1`, PR #110
- 1. 11. 2026 · Uspořádání (Claude) · kouzla druida do 2. úrovně a 56 podob pro Divokou podobu česky ze SRD 5.2.1 (`reference/srd-cz/`), Lazy GM's Resource Document (`reference/lazy-gm/`) · větev `srd-cz-lazy-gm`
- 1. 11. 2026 · Uspořádání (Claude) · výsledky měření přepisových modelů do rozcestníku (oddíl Změřeno), mikrofony jako priorita před sezením 4 · větev `prepis-mereni`
- 1. 11. 2026 · Hub (Claude) · Mirabar a Rada jiskřivých kamenů podle schváleného návrhu (dokument „Mirabar — návrh kontextu města“), sladěno s Forgotten Realms; R19; Kvalita kánonu 61 → 62 %, žádná nová chyba · větev `mirabar`, PR #114
- 1. 11. 2026 · Hub (Claude) · pohled družiny: hráčský kánon a odkazová pole (rozhodnutí 83), vztahy a události pro družinu · větev `pohled-druziny`, PR #115
- 1. 11. 2026 · Hub (Claude) · Balgur Hardbeard pro družinu (Členové Rady jiskřivých kamenů v pohledu družiny) · větev `balgur`
- 1. 11. 2026 · Hub (Claude) · prázdné doporučené oddíly typu v 76 kartách, doporučení „Chybí doporučené oddíly“ z 74 na 0 · větev `oddily-typu`, PR #117
- 24. 11. 2026 · Přepis (Claude Code) · sezení 4 přepsané znovu se třemi stopami (role stop a ozvěny podle hlasu), kontrola výsledku po přepisu, slovenština pro Albu (i v rozkontrolovaném scénáři: ⋯ → Přepsat slovensky), druhé síto na zdvojené věty, rychlejší poslech replik DM; změřeno a zamítnuto: nápověda jmen pro Whisper · `Koneczech/DnD-prepis` 99795a7
- 25. 11. 2026 · Přepis (Claude Code) · ochrana lokálního serveru (cizí stránky a adresy), pojistka pracovních dat (atomický zápis, záloha před novým přepisem), opravy u dvou mikrofonů, zvýraznění nejistých replik podle jistoty Whisperu, batch podle volné grafické paměti; změřeno a zamítnuto: ztlumení přeslechu, modely large-v3-turbo a BuzzASR/czech; slovenštinu teď přepisuje model kinit (vyhrál poslech naslepo 4 : 2) · `Koneczech/DnD-prepis` 666121c
- 25. 11. 2026 · Přepis (Claude Code) · cílená kontrola pro kánon (repliky citované návrhem: modrý proužek, tlačítko Další citovaná; u sezení 3 125 z 1494 replik), jistota dopočítaná do sezení 4 a doplňovaná do starších scénářů, měřené hodnoty mimo config.json, smazáno 21,8 GB zdvojených nahrávek (data sezení 1 ukazují do Videí) · `Koneczech/DnD-prepis` d2a5119
- 25. 11. 2026 · Přepis (Claude Code) · uvolnění pro kánon bez schválení celého scénáře: po kontrole citovaných replik nástroj zmrazí verzi `pro-kanon` a přepne návrh na finální; brána v reference/prepis-kanon.md upravena se souhlasem DM · `Koneczech/DnD-prepis` cae55a5
- 18. 12. 2026 · Hub (Claude) · Jeskyně: samostatná aplikace na kreslení jeskyní a mlhu války (jeden HTML soubor bez Node), jádro připravené pro Hub, ⚠ body 159–162, návod `reference/jeskyne.md` · větev `jeskyne-1`, PR #118

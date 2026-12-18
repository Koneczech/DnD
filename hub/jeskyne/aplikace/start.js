// Vstup samostatné aplikace Jeskyně (jeden HTML soubor, bez serveru).
// #hraci v adrese = hráčská obrazovka, jinak admin. Ukládání a spojení jsou adaptéry z okno/;
// Hub je při převzetí nahradí svými (server, WebSocket) a jádro i aplikace zůstanou.

import { spustitAdmina } from './admin.js';
import { spustitHrace } from './hraci.js';
import { vytvoritUloziste } from '../okno/uloziste.js';
import { spojeniAdmin, spojeniHraci } from '../okno/spojeni.js';

if (location.hash === '#hraci') {
  spustitHrace({ vytvoritSpojeni: spojeniHraci });
} else {
  spustitAdmina({ uloziste: vytvoritUloziste(), vytvoritSpojeni: spojeniAdmin });
}

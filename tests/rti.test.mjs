// RTI: tolleranze, confronto stato legittimo / rilievo, documento sullo schema del notariato di Bologna, Word e DXF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rtiTolleranza, rtiStato, rtiConfronto, rtiDocumento, rtiTesto, rtiTitoli, rtiDocxFiles, rtiPagine, rtiDXF } from "../shared/rti.js";
import { fascNuovo, fascDocAggiungi, fascPraticheDaTesto } from "../shared/fascicolo.js";

// appartamento di prova 10 × 6 m: tramezzo a x=6 (soggiorno | camera), porta nel tramezzo, finestra a sud
const W = (id, a, b, s = .3) => ({id, level:"L0", a, b, thick:s});
const legittimo = {levels:[{id:"L0"}], walls:[W("n", [0, 0], [10, 0]), W("e", [10, 0], [10, 6]), W("s", [10, 6], [0, 6]), W("o", [0, 6], [0, 0]), W("t", [6, 0], [6, 6], .1)],
  openings:[{wall:"t", t:3, w:.8, type:"door"}, {wall:"s", t:2, w:1.2, type:"window"}],
  rooms:[{level:"L0", name:"Soggiorno", pts:[[0, 0], [6, 0], [6, 6], [0, 6]]}, {level:"L0", name:"Camera", pts:[[6, 0], [10, 0], [10, 6], [6, 6]]}]};
// rilievo: tramezzo demolito (open space), soggiorno unico, nuova porta a est, finestra larga 1,25; disegnato spostato e ruotato di 90°
const R = p => [20 - p[1], 5 + p[0]];
const rilievoBase = {walls:[W("n", [0, 0], [10, 0]), W("e", [10, 0], [10, 6]), W("s", [10, 6], [0, 6]), W("o", [0, 6], [0, 0])],
  openings:[{wall:"s", t:2, w:1.25, type:"window"}, {wall:"e", t:3, w:.9, type:"door"}], rooms:[{level:"L0", name:"Soggiorno", pts:[[0, 0], [10, 0], [10, 6], [0, 6]]}]};
const rilievo = {levels:[{id:"L0"}], walls:rilievoBase.walls.map(w => ({...w, a:R(w.a), b:R(w.b)})), openings:rilievoBase.openings, rooms:rilievoBase.rooms.map(r => ({...r, pts:r.pts.map(R)}))};

test("tolleranze art. 34-bis: 2% dopo il 24/5/2024, da 6% a 2% prima secondo la superficie utile", () => {
  assert.deepEqual([50, 60, 80, 150, 400, 600].map(s => rtiTolleranza(s)), [6, 5, 5, 4, 3, 2]);
  assert.equal(rtiTolleranza(50, false), 2);
});
test("confronto: allinea il disegno ruotato e trova tramezzo demolito, locale accorpato, porta nuova, finestra entro tolleranza", () => {
  const c = rtiConfronto(rtiStato(legittimo), rtiStato(rilievo));
  assert.equal(c.allineamento.rot === 90 || c.allineamento.rot === 270, true);
  const tipi = c.difformita.map(d => d.tipo).sort();
  assert.ok(tipi.includes("muro_demolito")); assert.ok(tipi.includes("apertura_nuova")); assert.ok(tipi.includes("apertura_chiusa"));   // la porta nel tramezzo sparisce
  assert.ok(tipi.includes("locali_accorpati"));
  const fin = c.difformita.find(d => d.tipo === "apertura_misura"); assert.ok(fin && fin.tolleranza, "finestra 1,20 → 1,25 entro il 5%");
  assert.equal(c.tolleranzaPerc, 5); assert.equal(c.corrispondente, false);
  const ok = rtiConfronto(rtiStato(legittimo), rtiStato(legittimo)); assert.deepEqual(ok.difformita, []); assert.equal(ok.corrispondente, true);
});
const RTI_TXT = "- Licenza edilizia n. 1234 del 12/05/1962;\n- Certificato di abitabilità n. 88 del 03/02/1964;\n- Concessione in sanatoria (condono L. 47/85) P.G. 45678/1986 rilasciata il 10.11.1995;\n- SCIA n. 77/2019 del 14/03/2019 per frazionamento.";
test("documento sullo schema di Bologna: sezioni A e B, titoli prima e dopo il 1/9/1967, condono per legge, agibilità, corrispondenza", () => {
  const f = fascNuovo(); for (const d of fascPraticheDaTesto(RTI_TXT)) fascDocAggiungi(f, d); fascDocAggiungi(f, {tipo:"ape", data:"2024-03-01", classe:"E"});
  const g = rtiTitoli(f.documenti); assert.equal(g.pre.length, 1); assert.equal(g.condoni[0].legge, "47/1985"); assert.equal(g.post[0].voce, "SCIA");
  const c = rtiConfronto(rtiStato(legittimo), rtiStato(rilievo));
  const B = rtiDocumento({fascicolo:f, confronto:c, tecnico:{titolo:"Arch.", nome:"Mario Prova", albo:"Architetti", provAlbo:"Bologna", numero:"0000"}, committente:{nome:"Persona di prova", qualita:"Proprietario"},
    immobile:{comune:"Bologna", provincia:"BO", via:"Via di Prova", civico:"1", foglio:"10", particella:"20", sub:"3"}, catasto:{categoria:"A/2", classe:"3", consistenza:"5 vani", conforme:false},
    sopralluogo:"2026-12-01", data:"2026-12-08", luogo:"Bologna", enti:{comune:"Bologna"}, verifiche:{impianti:true}});
  const t = rtiTesto(B);
  for (const s of ["RELAZIONE TECNICA INTEGRATA", "A. ATTESTAZIONE DI CONFORMITÀ CATASTALE", "articolo 29, comma 1 bis, della Legge 52/85", "non sono conformi allo stato di fatto",
    "B. RELAZIONE URBANISTICA EDILIZIA", "1. Provvedimenti anteriori al 1° settembre 1967", "Licenza edilizia: n. 1234", "Legge 47/1985", "SCIA: n. 77/2019",
    "risulta rilasciato certificato di abitabilità/agibilità n. 88", "D. CORRISPONDENZA", "non è corrispondente", "tolleranza costruttiva applicabile 5%", "NOTA SULLA RELAZIONE", "☒ verifica di progetti impianti", "BOZZA"]) assert.ok(t.includes(s), s);
  const files = rtiDocxFiles(B); assert.ok(files["word/document.xml"].includes("RELAZIONE TECNICA INTEGRATA")); assert.ok(!/<w:t[^>]*>[^<]*&(?!amp;|lt;|gt;|quot;)/.test(files["word/document.xml"]));
  const pages = rtiPagine(B, c); assert.ok(pages.length >= 3); assert.equal(pages.at(-1).w, 297);
  const dxf = rtiDXF(c); for (const l of ["LEGITTIMO_MURI", "RILIEVO_MURI", "DIFF_DEMOLITO", "DIFF_APERTURE", "RILIEVO_LOCALI", "CARTIGLIO"]) assert.ok(dxf.includes("\n2\n" + l + "\n"), l);
  assert.ok(dxf.endsWith("EOF"));
});

test("confronto: allineamento dato (stessa tavola, altro piano) e spostamento restituito", () => {
  const leg = rtiStato(legittimo, "L0");
  // stesso disegno spostato di (+20, -3): con l'allineamento dato non c'è alcuna differenza
  const spost = {walls:leg.walls.map(w => ({...w, a:[w.a[0] + 20, w.a[1] - 3], b:[w.b[0] + 20, w.b[1] - 3]})), openings:leg.openings.map(o => ({...o, c:[o.c[0] + 20, o.c[1] - 3]})), rooms:leg.rooms.map(r => ({...r, pts:r.pts.map(p => [p[0] + 20, p[1] - 3])}))};
  const c = rtiConfronto(leg, spost, {allinea:{rot:0, dx:20, dy:-3}});
  assert.equal(c.difformita.filter(d => !d.tolleranza).length, 0);
  assert.deepEqual([c.allineamento.dx, c.allineamento.dy], [20, -3]);
  // allineamento automatico: restituisce lo spostamento trovato, riusabile per gli altri piani
  const a = rtiConfronto(leg, spost);
  assert.ok(Math.abs(a.allineamento.dx - 20) < 1e-6 && Math.abs(a.allineamento.dy + 3) < 1e-6);
});

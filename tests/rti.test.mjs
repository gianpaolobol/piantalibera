// RTI: soglie art. 34-bis, confronto stato legittimo / rilievo, documento sullo schema del notariato di Bologna, Word, PDF e DXF.
// Revisione RV-01 (GIA-76): un test per ogni punto P0 e P1, più la regressione cumulativa. Solo dati sintetici.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rtiTolleranza, rtiSoglia, rtiValuta, rtiStato, rtiConfronto, rtiAllineaDato, rtiAllineaPunti, rtiAreaIntersezione, rtiPoligonoValido,
  rtiDocumento, rtiTesto, rtiTitoli, rtiDocxFiles, rtiPagine, rtiTavole, rtiDXF, rtiEtichetta, rtiDxfTesto, RTI_DIFF_LAYER } from "../shared/rti.js";
import { fascNuovo, fascDocAggiungi, fascPraticheDaTesto } from "../shared/fascicolo.js";

// ---------- dati sintetici ----------
const W = (id, a, b, s = .3) => ({id, level:"L0", a, b, thick:s});
const P = (walls, openings = [], rooms = []) => ({levels:[{id:"L0"}], walls, openings, rooms:rooms.map(r => ({level:"L0", ...r}))});
const scatola = (extra = []) => [W("n", [0, 0], [10, 0]), W("e", [10, 0], [10, 6]), W("s", [10, 6], [0, 6]), W("o", [0, 6], [0, 0]), ...extra];
// appartamento 10 × 6 m: tramezzo a x=6 (soggiorno | camera), porta nel tramezzo, finestra a sud
const legittimo = P(scatola([W("t", [6, 0], [6, 6], .1)]), [{wall:"t", t:3, w:.8, type:"door"}, {wall:"s", t:2, w:1.2, type:"window"}],
  [{name:"Soggiorno", pts:[[0, 0], [6, 0], [6, 6], [0, 6]]}, {name:"Camera", pts:[[6, 0], [10, 0], [10, 6], [6, 6]]}]);
const rot = (st, f) => ({...st, walls:st.walls.map(w => ({...w, a:f(w.a), b:f(w.b)})), rooms:st.rooms.map(r => ({...r, pts:r.pts.map(f)}))});
const S = st => rtiStato(st, "L0");
const tipi = c => c.difformita.map(d => d.tipo).sort();
const solo = (c, t) => c.difformita.filter(d => d.tipo === t);

// ---------- P0-2, P0-3: soglia numerica ----------
test("P0-2 soglie del comma 1-bis sulla superficie assentita, con i confini 60/100/300/500", () => {
  const casi = [[59.99, 6], [60, 5], [99.99, 5], [100, 4], [102, 4], [299.99, 4], [300, 3], [499.99, 3], [500, 3], [500.01, 2], [800, 2]];
  for (const [su, p] of casi) assert.equal(rtiTolleranza(su, true), p, `SU ${su}`);
  assert.equal(rtiTolleranza(0, true), null); assert.equal(rtiTolleranza(-5, true), null); assert.equal(rtiTolleranza(NaN, true), null); assert.equal(rtiTolleranza("abc", true), null);
  assert.equal(rtiSoglia(300, true).confine300, true, "300 m² è in due fasce: si segnala");
  assert.equal(rtiTolleranza(50, false), 2, "dopo il 24/5/2024 sempre 2%");
});
test("P0-2 caso 102 → 97,41 m²: 4,5% oltre la soglia del 4% (SU assentita, non quella rilevata)", () => {
  const s = rtiSoglia(102, true); assert.equal(s.perc, 4); assert.equal(s.comma, "1-bis");
  const perc = (97.41 - 102) / 102 * 100; assert.ok(Math.abs(perc + 4.5) < .01);
  assert.equal(rtiValuta(perc, s), false);
  // con la superficie rilevata (97,41 < 100 → 5%) sarebbe risultata, a torto, entro soglia
  assert.equal(rtiValuta(perc, rtiSoglia(97.41, true)), true);
  // nel confronto la soglia viene dall'opzione superficieAssentita, mai dai locali disegnati
  const leg = P(scatola(), [], [{name:"A", pts:[[0, 0], [10, 0], [10, 6], [0, 6]]}]);
  const c = rtiConfronto(S(leg), S(leg), {entro24maggio2024:true}); assert.equal(c.soglia.perc, null); assert.equal(c.superficieAssentita, null);
  const c2 = rtiConfronto(S(leg), S(leg), {entro24maggio2024:true, superficieAssentita:102}); assert.equal(c2.soglia.perc, 4);
});
test("P0-3 data ignota: nessuna presunzione «entro il 24/5/2024»", () => {
  const s = rtiSoglia(80); assert.equal(s.perc, null); assert.deepEqual([s.min, s.max], [2, 5]); assert.equal(s.entro24maggio2024, null);
  assert.equal(rtiValuta(1.9, s), true); assert.equal(rtiValuta(3, s), null); assert.equal(rtiValuta(5.5, s), false);
  const s2 = rtiSoglia(null, null); assert.deepEqual([s2.min, s2.max, s2.perc], [2, 6, null]);
  assert.equal(rtiSoglia(80, false).perc, 2);
  assert.equal(rtiConfronto(S(legittimo), S(legittimo)).entro24maggio2024, null);
});

// ---------- P0-4: geometrie vuote o non valide ----------
test("P0-4 geometrie vuote o non valide: esito indeterminato, nessuna differenza inventata", () => {
  const vuoto = {walls:[], openings:[], rooms:[]};
  for (const [a, b] of [[vuoto, S(legittimo)], [S(legittimo), vuoto], [vuoto, vuoto], [{}, {}], [null, S(legittimo)]]){
    const c = rtiConfronto(a, b, {entro24maggio2024:true, superficieAssentita:60});
    assert.equal(c.esito, "indeterminato"); assert.deepEqual(c.difformita, []); assert.equal(c.entroSoglia, null); assert.ok(c.avvisi.length);
  }
  const rotto = {walls:[{a:[NaN, 0], b:[1, 1], s:.3}, {a:[0, 0], b:[0, 0], s:.3}], openings:[{c:[Infinity, 0], w:1}], rooms:[{nome:"X", pts:[[0, 0], [1, 1], [0, 1], [1, 0]]}, {nome:"Y", pts:[[0, 0], [1, 0]]}]};
  const c = rtiConfronto(rotto, S(legittimo)); assert.equal(c.esito, "indeterminato"); assert.ok(c.avvisi.some(a => /non valid/.test(a)));
  assert.equal(rtiPoligonoValido([[0, 0], [1, 1], [0, 1], [1, 0]]), false, "contorno che si incrocia");
  assert.equal(rtiPoligonoValido([[0, 0], [2, 0], [2, 2], [1, 1], [0, 2]]), true, "concavo ma semplice");
  // elementi non validi in mezzo a quelli validi: scartati con avviso, il resto si confronta
  const misto = S(legittimo); misto.walls.push({id:"x", a:[NaN, 1], b:[2, 2], s:.3});
  const m = rtiConfronto(misto, S(legittimo), {entro24maggio2024:true, superficieAssentita:60}); assert.equal(m.esito, "parziale"); assert.deepEqual(m.difformita, []); assert.equal(m.entroSoglia, null, "con elementi esclusi nessun esito complessivo"); assert.ok(m.avvisi.length);
});

// ---------- P0-1, P0-5: aperture ----------
test("P0-1 porta trasformata in finestra con centro e larghezza identici: rilevata", () => {
  const ril = P(scatola([W("t", [6, 0], [6, 6], .1)]), [{wall:"t", t:3, w:.8, type:"window"}, {wall:"s", t:2, w:1.2, type:"window"}], legittimo.rooms);
  const c = rtiConfronto(S(legittimo), S(ril), {entro24maggio2024:true, superficieAssentita:60});
  assert.deepEqual(tipi(c), ["apertura_tipo"]); assert.equal(c.difformita[0].tolleranza, false); assert.equal(c.entroSoglia, false);
});
test("P0-5 apertura spostata di 30 cm sullo stesso muro: rilevata anche se abbinata", () => {
  const ril = P(scatola([W("t", [6, 0], [6, 6], .1)]), [{wall:"t", t:3.3, w:.8, type:"door"}, {wall:"s", t:2, w:1.2, type:"window"}], legittimo.rooms);
  const c = rtiConfronto(S(legittimo), S(ril), {entro24maggio2024:true, superficieAssentita:60});
  const sp = solo(c, "apertura_spostata"); assert.equal(sp.length, 1); assert.ok(Math.abs(sp[0].spostamento - .3) < 1e-9);
  assert.equal(sp[0].tolleranza, null, "lo spostamento lo valuta il tecnico"); assert.equal(solo(c, "apertura_chiusa").length + solo(c, "apertura_nuova").length, 0, "resta un'apertura spostata, non chiusa + nuova");
  // spostamento sotto i 3 cm: rumore di disegno
  const ril2 = P(ril.walls, [{wall:"t", t:3.02, w:.8, type:"door"}, {wall:"s", t:2, w:1.2, type:"window"}], legittimo.rooms);
  assert.equal(solo(rtiConfronto(S(legittimo), S(ril2), {entro24maggio2024:true, superficieAssentita:60}), "apertura_spostata").length, 0);
});

// ---------- P0-6: muri ----------
test("P0-6 muro accorciato da 4 a 2 m e spessore da 30 a 50 cm: rilevati", () => {
  const box = [W("n", [0, 0], [8, 0]), W("e", [8, 0], [8, 6]), W("s", [8, 6], [0, 6]), W("o", [0, 6], [0, 0])];
  const leg = P([...box, W("t", [4, 0], [4, 4], .1)]), ril = P([...box, W("t", [4, 0], [4, 2], .1)]);
  const c = rtiConfronto(S(leg), S(ril), {entro24maggio2024:true, superficieAssentita:48});
  const acc = solo(c, "muro_accorciato"); assert.equal(acc.length, 1); assert.ok(Math.abs(acc[0].ml - 2) < 1e-6); assert.ok(Math.abs(acc[0].perc + 50) < 1e-6); assert.equal(acc[0].tolleranza, false);
  assert.equal(c.difformita.length, 1);
  const ril2 = P([W("n", [0, 0], [8, 0], .5), W("e", [8, 0], [8, 6]), W("s", [8, 6], [0, 6]), W("o", [0, 6], [0, 0]), W("t", [4, 0], [4, 4], .1)]);
  const c2 = rtiConfronto(S(leg), S(ril2), {entro24maggio2024:true, superficieAssentita:48});
  const sp = solo(c2, "muro_spessore"); assert.equal(sp.length, 1); assert.ok(Math.abs(sp[0].perc - 200 / 3) < 1e-6); assert.equal(sp[0].tolleranza, false);
  assert.equal(c2.difformita.length, 1, "lo spessore non genera anche muri demoliti/nuovi");
});
test("P0-6 nessun falso positivo dalla segmentazione: un muro diviso in tratti, giunti disegnati diversamente", () => {
  const leg = P(scatola([W("t", [6, 0], [6, 6], .1)]));
  // rilievo: la parete nord in tre tratti, il tramezzo in due; gli estremi del tramezzo arrivano al filo interno dei muri (0,15 m) invece che all'asse
  const ril = P([W("n1", [0, 0], [3, 0]), W("n2", [3, 0], [7.5, 0]), W("n3", [7.5, 0], [10, 0]), W("e", [10, 0], [10, 6]), W("s", [10, 6], [0, 6]), W("o", [0, 6], [0, 0]),
    W("t1", [6, .15], [6, 3], .1), W("t2", [6, 3], [6, 5.85], .1)]);
  const c = rtiConfronto(S(leg), S(ril), {entro24maggio2024:true, superficieAssentita:60});
  assert.deepEqual(c.difformita, []); assert.equal(c.entroSoglia, true);
  // muro accorciato di 20 cm (5%) su un muro di 4 m: rilevato anche se piccolo
  const box = [W("n", [0, 0], [8, 0]), W("e", [8, 0], [8, 6]), W("s", [8, 6], [0, 6]), W("o", [0, 6], [0, 0])];
  const c3 = rtiConfronto(S(P([...box, W("t", [4, 0], [4, 4], .1)])), S(P([...box, W("t", [4, 0], [4, 3.8], .1)])), {entro24maggio2024:true, superficieAssentita:48});
  const a = solo(c3, "muro_accorciato"); assert.equal(a.length, 1); assert.ok(Math.abs(a[0].perc + 5) < 1e-6); assert.equal(a[0].tolleranza, true, "5% con 48 m² (soglia 6%)");
});

// ---------- P0-7: attestazione ----------
test("P0-7 la corrispondenza non si deduce dal confronto: serve la scelta esplicita del tecnico", () => {
  const dati = conf => ({fascicolo:fascNuovo(), confronto:conf, immobile:{comune:"Bologna"}});
  const ok = rtiConfronto(S(legittimo), S(legittimo), {entro24maggio2024:true, superficieAssentita:60}); assert.equal(ok.entroSoglia, true);
  const t0 = rtiTesto(rtiDocumento(dati(ok)));
  assert.ok(t0.includes("è corrispondente / non è corrispondente"), "senza scelta resta il modulo da compilare"); assert.ok(t0.includes("NON ATTESTATA"));
  assert.ok(!("corrispondente" in ok), "il confronto non espone più un campo «corrispondente»");
  const t1 = rtiTesto(rtiDocumento({...dati(ok), corrispondente:false})); assert.ok(t1.includes("sopralluogo non è corrispondente")); assert.ok(!t1.includes("NON ATTESTATA"));
  const t2 = rtiTesto(rtiDocumento({...dati(ok), corrispondente:"sì"})); assert.ok(t2.includes("NON ATTESTATA"), "solo true/false valgono come scelta");
});

// ---------- P1: allineamento ----------
const Rq = p => [20 - p[1], 5 + p[0]];   // ruotato di 90° e spostato
test("P1 allineamento automatico a 90° e con punti omologhi: residui riportati", () => {
  const ril = rot(legittimo, Rq), c = rtiConfronto(S(legittimo), S(ril), {entro24maggio2024:true, superficieAssentita:60});
  assert.ok([90, 270].includes(c.allineamento.rot)); assert.equal(c.allineamento.metodo, "automatico");
  const punti = [[0, 0], [10, 0], [10, 6]].map(p => ({leg:p, ril:Rq(p)}));
  const cp = rtiConfronto(S(legittimo), S(ril), {entro24maggio2024:true, superficieAssentita:60, punti});
  assert.equal(cp.allineamento.metodo, "punti"); assert.ok(cp.allineamento.residuoMax < 1e-9); assert.equal(cp.allineamento.residui.length, 3);
  assert.equal(solo(cp, "apertura_spostata").length, 0);
  // un punto sbagliato di 20 cm: residui non nulli e visibili
  punti[2] = {leg:[10, 6], ril:[Rq([10, 6])[0] + .2, Rq([10, 6])[1]]};
  const r = rtiAllineaPunti(S(legittimo), punti); assert.ok(r.residuoMax > .05 && r.residuoMax < .2);
  assert.equal(rtiAllineaPunti(S(legittimo), punti.slice(0, 1)), null, "un solo punto non basta");
  assert.ok(rtiConfronto(S(legittimo), S(ril), {punti:punti.slice(0, 1)}).avvisi.some(a => /almeno 2/.test(a)));
});
test("P1 allineamento ambiguo segnalato: pianta simmetrica", () => {
  const q = P([W("n", [0, 0], [6, 0]), W("e", [6, 0], [6, 6]), W("s", [6, 6], [0, 6]), W("o", [0, 6], [0, 0])]);
  const c = rtiConfronto(S(q), S(rot(q, p => [p[0] + 3, p[1] + 1])), {entro24maggio2024:true, superficieAssentita:36});
  assert.equal(c.allineamento.ambiguo, true); assert.equal(c.esito, "indeterminato"); assert.equal(c.entroSoglia, null);
});
test("P1 rotazione manuale di 45°: seno e coseno non arrotondati", () => {
  const a = Math.PI / 4, f = p => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const st = rtiAllineaDato(S(legittimo), {rot:45}).stato;
  assert.ok(st.walls.every((w, i) => Math.hypot(w.a[0] - f(S(legittimo).walls[i].a)[0], w.a[1] - f(S(legittimo).walls[i].a)[1]) < 1e-9));
  const c = rtiConfronto(S(legittimo), S(rot(legittimo, f)), {entro24maggio2024:true, superficieAssentita:60, allinea:{rot:45}}); assert.deepEqual(c.difformita, []);
  const st90 = rtiAllineaDato({walls:[{a:[1, 0], b:[2, 0], s:.1}], openings:[], rooms:[]}, {rot:90}).stato; assert.deepEqual(st90.walls[0].a, [0, 1]);
});

// ---------- P1: sovrapposizione dei locali ----------
test("P1 sovrapposizione esatta dei poligoni, anche concavi", () => {
  const q = (x, y, l) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l]];
  assert.ok(Math.abs(rtiAreaIntersezione(q(0, 0, 2), q(1, 1, 2)) - 1) < 1e-9);
  assert.ok(Math.abs(rtiAreaIntersezione(q(0, 0, 2), q(5, 5, 1))) < 1e-12);
  const L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]];   // a L, area 7
  assert.ok(Math.abs(rtiAreaIntersezione(L, q(0, 0, 4)) - 7) < 1e-9); assert.ok(Math.abs(rtiAreaIntersezione(L, q(2, 2, 2))) < 1e-9);
  assert.ok(Math.abs(rtiAreaIntersezione(L.slice().reverse(), q(0, 0, 2)) - 3) < 1e-9, "verso orario");
  // locale a L del titolo e rilievo con lo stesso locale: nessuna differenza
  const leg = P(scatola(), [], [{name:"A", pts:L}]); assert.deepEqual(rtiConfronto(S(leg), S(leg), {entro24maggio2024:true, superficieAssentita:60}).difformita, []);
});

// ---------- regressione: casi già coperti ----------
test("regressione: tramezzo demolito, locali accorpati, porta nuova e chiusa, finestra 1,20 → 1,25", () => {
  const ril = P(scatola(), [{wall:"s", t:2, w:1.25, type:"window"}, {wall:"e", t:3, w:.9, type:"door"}], [{name:"Soggiorno", pts:[[0, 0], [10, 0], [10, 6], [0, 6]]}]);
  const c = rtiConfronto(S(legittimo), S(rot(ril, Rq)), {entro24maggio2024:true, superficieAssentita:60});
  for (const t of ["muro_demolito", "apertura_nuova", "apertura_chiusa", "locali_accorpati"]) assert.ok(tipi(c).includes(t), t);
  const fin = solo(c, "apertura_misura")[0]; assert.ok(fin && fin.tolleranza === true, "+4,2% con soglia 5%");
  assert.equal(c.entroSoglia, false);
  // stessa finestra senza superficie assentita: entro il 2% no, quindi da valutare
  assert.equal(solo(rtiConfronto(S(legittimo), S(rot(ril, Rq)), {entro24maggio2024:true}), "apertura_misura")[0].tolleranza, null);
  const ok = rtiConfronto(S(legittimo), S(legittimo), {entro24maggio2024:true, superficieAssentita:60}); assert.deepEqual(ok.difformita, []); assert.equal(ok.entroSoglia, true);
});
test("regressione: allineamento dato per gli altri piani della stessa tavola", () => {
  const leg = S(legittimo), sp = rot(legittimo, p => [p[0] + 20, p[1] - 3]);
  const c = rtiConfronto(leg, S(sp), {allinea:{rot:0, dx:20, dy:-3}}); assert.deepEqual(c.difformita, []); assert.deepEqual([c.allineamento.dx, c.allineamento.dy], [20, -3]);
  const a = rtiConfronto(leg, S(sp)); assert.ok(Math.abs(a.allineamento.dx - 20) < 1e-6 && Math.abs(a.allineamento.dy + 3) < 1e-6);
});

// ---------- documento ed export ----------
const RTI_TXT = "- Licenza edilizia n. 1234 del 12/05/1962;\n- Certificato di abitabilità n. 88 del 03/02/1964;\n- Concessione in sanatoria (condono L. 47/85) P.G. 45678/1986 rilasciata il 10.11.1995;\n- SCIA n. 77/2019 del 14/03/2019 per frazionamento.";
const molte = () => { // 25 differenze: legenda oltre la prima pagina
  const leg = P(scatola(Array.from({length:25}, (_, i) => W("x" + i, [.3 + i * .38, 1], [.3 + i * .38, 2.5], .1))));
  return rtiConfronto(S(leg), S(P(scatola())), {entro24maggio2024:true, superficieAssentita:60, allinea:{rot:0}}); };
test("documento sullo schema di Bologna: sezioni, titoli, condono, agibilità, soglia solo numerica", () => {
  const f = fascNuovo(); for (const d of fascPraticheDaTesto(RTI_TXT)) fascDocAggiungi(f, d); fascDocAggiungi(f, {tipo:"ape", data:"2024-03-01", classe:"E"});
  const g = rtiTitoli(f.documenti); assert.equal(g.pre.length, 1); assert.equal(g.condoni[0].legge, "47/1985"); assert.equal(g.post[0].voce, "SCIA");
  const c = rtiConfronto(S(legittimo), S(rot(legittimo, Rq)), {entro24maggio2024:true, superficieAssentita:60});
  const B = rtiDocumento({fascicolo:f, confronto:c, tecnico:{titolo:"Arch.", nome:"Mario Prova", albo:"Architetti", provAlbo:"Bologna", numero:"0000"}, committente:{nome:"Persona di prova", qualita:"Proprietario"},
    immobile:{comune:"Bologna", provincia:"BO", via:"Via di Prova", civico:"1", foglio:"10", particella:"20", sub:"3"}, catasto:{categoria:"A/2", classe:"3", consistenza:"5 vani", conforme:false},
    sopralluogo:"2026-12-01", data:"2026-12-08", luogo:"Bologna", enti:{comune:"Bologna"}, verifiche:{impianti:true}, corrispondente:true});
  const t = rtiTesto(B);
  for (const s of ["RELAZIONE TECNICA INTEGRATA", "A. ATTESTAZIONE DI CONFORMITÀ CATASTALE", "non sono conformi allo stato di fatto", "1. Provvedimenti anteriori al 1° settembre 1967",
    "Licenza edilizia: n. 1234", "Legge 47/1985", "SCIA: n. 77/2019", "risulta rilasciato certificato di abitabilità/agibilità n. 88", "sopralluogo è corrispondente",
    "soglia numerica di tolleranza 5% (art. 34-bis, comma 1-bis", "superficie utile assentita 60,00 m²", "è valutata dal tecnico", "art. 19-bis L.R. 23/2004", "NOTA SULLA RELAZIONE", "☒ verifica di progetti impianti", "BOZZA"]) assert.ok(t.includes(s), s);
  assert.ok(!t.includes("rientra nelle tolleranze costruttive"), "nessuna conclusione giuridica automatica");
  const ti = rtiTesto(rtiDocumento({fascicolo:f, confronto:rtiConfronto(S(legittimo), {walls:[], openings:[], rooms:[]})}));
  assert.ok(ti.includes("Confronto automatico tra gli elaborati del titolo e il rilievo non eseguito"));
});
test("P1 coerenza Word / PDF / DXF: stessa numerazione ed etichette; legenda oltre 18 differenze", () => {
  const c = molte(); assert.ok(c.difformita.length >= 25);
  const et = c.difformita.map(rtiEtichetta), B = rtiDocumento({fascicolo:fascNuovo(), confronto:c});
  const doc = rtiDocxFiles(B)["word/document.xml"], dxf = rtiDXF(c), pag = rtiPagine(B, c), tav = rtiTavole(c);
  const testiPdf = tav.flatMap(p => p.items.filter(i => i.t === "t").map(i => i.text)).join(" ");
  const xe = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  for (const e of et){ assert.ok(doc.includes(xe(e)), "Word: " + e); assert.ok(dxf.includes("\n1\n" + rtiDxfTesto(e) + "\n"), "DXF: " + e);
    const parole = e.replace(/m²/g, "mq").split(" "); assert.ok(parole.every(w => testiPdf.includes(w)), "PDF: " + e); }
  assert.ok(tav.length >= 2, "la legenda prosegue in una seconda tavola"); assert.ok(testiPdf.includes("D25 "));
  assert.equal(pag.slice(-tav.length).every(p => p.w === 297), true);
  for (const d of c.difformita) assert.ok(RTI_DIFF_LAYER[d.tipo], d.tipo);
});
test("DXF: struttura R12 valida, ogni layer usato è dichiarato, coordinate finite", () => {
  const all = [molte(), rtiConfronto(S(legittimo), S(rot(legittimo, Rq)), {entro24maggio2024:true, superficieAssentita:60}), rtiConfronto(S(legittimo), {walls:[], openings:[], rooms:[]})];
  for (const c of all){ const r = rtiDXF(c).split("\n"); assert.equal(r.length % 2, 0, "coppie codice/valore");
    const pairs = []; for (let i = 0; i < r.length; i += 2) pairs.push([r[i].trim(), r[i + 1]]);
    assert.equal(pairs.filter(([k, v]) => k === "0" && v === "SECTION").length, pairs.filter(([k, v]) => k === "0" && v === "ENDSEC").length); assert.deepEqual(pairs.at(-1), ["0", "EOF"]);
    const tab = pairs.findIndex(([k, v]) => k === "2" && v === "LAYER"), ent = pairs.findIndex(([k, v]) => k === "2" && v === "ENTITIES");
    const dich = new Set(pairs.slice(tab + 1, ent).filter(([k], i, a) => k === "2" && a[i - 1]?.[1] === "LAYER").map(([, v]) => v));
    for (const [, v] of pairs.slice(ent).filter(([k]) => k === "8")) assert.ok(dich.has(v), "layer " + v);
    for (const [k, v] of pairs.slice(ent)) if (["10", "20", "11", "21", "40"].includes(k)) assert.ok(isFinite(+v), k + "=" + v);
  }
});

// ---------- difetti trovati dalla prova indipendente (59 test avversari) ----------
const Wr = (a, b, s = .3) => ({a, b, s});
const pianta = () => ({walls:[Wr([0, 0], [6, 0]), Wr([6, 0], [6, 4]), Wr([6, 4], [0, 4]), Wr([0, 4], [0, 0]), Wr([2, 0], [2, 4], .1)],
  openings:[{c:[2, 1], w:.8, tipo:"porta"}, {c:[4.5, 0], w:1.2, tipo:"finestra"}], rooms:[{nome:"Camera", pts:[[0, 0], [2, 0], [2, 4], [0, 4]]}, {nome:"Soggiorno", pts:[[2, 0], [6, 0], [6, 4], [2, 4]]}]});
const O2 = {superficieAssentita:24, entro24maggio2024:false}, cl = x => structuredClone(x);
test("indip. #15-16: null, stringhe e booleani non valgono come 0; spessore come testo escluso", () => {
  const R = cl(pianta()); R.walls.push({a:[null, null], b:[1, 3], s:.1}, {a:["", ""], b:[1, 2], s:.1}, {a:[0, 2], b:[2, 2], s:".1"}); R.openings.push({c:[true, null], w:.8});
  const c = rtiConfronto(pianta(), R, O2); assert.deepEqual(c.difformita, []); assert.equal(c.esito, "parziale"); assert.equal(c.avvisi.length, 4);
});
test("indip. #18-19: soli locali, o muri in un solo stato: niente muri tutti «nuovi», allineamento sui locali", () => {
  const L = {...pianta(), walls:[], openings:[]}, c = rtiConfronto(L, pianta(), O2);
  assert.ok(!c.difformita.some(d => /^muro|^apertura/.test(d.tipo))); assert.equal(c.esito, "parziale"); assert.equal(c.entroSoglia, null);
  const soli = {walls:[], openings:[], rooms:pianta().rooms}, sp = {...soli, rooms:soli.rooms.map(r => ({...r, pts:r.pts.map(p => [p[0] + 10, p[1] + 5])}))};
  const c2 = rtiConfronto(soli, sp, O2); assert.deepEqual(c2.difformita, []); assert.deepEqual([c2.allineamento.dx, c2.allineamento.dy], [10, 5]);
});
test("indip. #30: muro traslato di 15 cm segnalato come spostato (non assorbito dalle tolleranze di disegno)", () => {
  const L = {...pianta(), rooms:[]}, R = cl(L); R.walls[1] = Wr([5.85, 0], [5.85, 4]); R.walls[0] = Wr([0, 0], [5.85, 0]); R.walls[2] = Wr([5.85, 4], [0, 4]);
  const c = rtiConfronto(L, R, O2), s = solo(c, "muro_spostato"); assert.equal(s.length, 1); assert.ok(Math.abs(s[0].spostamento - .15) < 1e-9); assert.equal(s[0].tolleranza, null);
  // un muro dell'altro stato già abbinato non si riusa come «spostato»
  assert.equal(solo(rtiConfronto(S(P(scatola(Array.from({length:5}, (_, i) => W("x" + i, [.3 + i * .38, 1], [.3 + i * .38, 2.5], .1))))), S(P(scatola())), {allinea:{rot:0}}), "muro_spostato").length, 0);
});
test("indip. #29: estremi al filo interno o esterno su tutto il contorno: nessuna differenza", () => {
  const L = pianta(), Ri = {...cl(L), walls:[Wr([.15, 0], [5.85, 0]), Wr([6, .15], [6, 3.85]), Wr([5.85, 4], [.15, 4]), Wr([0, 3.85], [0, .15]), Wr([2, .15], [2, 3.85], .1)]};
  const Re = {...cl(L), walls:[Wr([-.15, 0], [6.15, 0]), Wr([6, -.15], [6, 4.15]), Wr([6.15, 4], [-.15, 4]), Wr([0, 4.15], [0, -.15]), Wr([2, .15], [2, 3.85], .1)]};
  for (const [a, b] of [[L, Ri], [L, Re], [Ri, L]]) assert.deepEqual(rtiConfronto(a, b, O2).difformita, []);
});
test("indip. #37: aree esatte anche in coordinate Gauss-Boaga", () => {
  const o = [1.68e6, 4.93e6], q = [[0, 0], [.3, 0], [.3, .3], [0, .3]].map(p => [p[0] + o[0], p[1] + o[1]]);
  assert.ok(Math.abs(rtiAreaIntersezione(q, q) - .09) < 1e-9);
  const L = {walls:[], openings:[], rooms:[{nome:"A", pts:q}]}; assert.ok(Math.abs(rtiConfronto(L, L, O2).superficieUtile - .09) < 1e-9);
});
test("indip. #12-13, #20: input malformati senza errori", () => {
  assert.doesNotThrow(() => rtiConfronto(pianta(), pianta(), null));
  for (const x of [{walls:{}}, {walls:"x"}, {openings:42}, 7, "x"]) assert.doesNotThrow(() => rtiConfronto(x, pianta(), O2));
  assert.doesNotThrow(() => rtiStato(null)); assert.doesNotThrow(() => rtiStato({walls:[{id:"a", b:[1, 1]}]}));
});
test("indip. #21: apertura su un muro inesistente esclusa con avviso", () => {
  const P1 = {walls:[{id:"w", a:[0, 0], b:[4, 0], thick:.3}], openings:[{wall:"fantasma", t:1, w:.8}], rooms:[]};
  const c = rtiConfronto(rtiStato(P1), rtiStato({...P1, openings:[{wall:"w", t:1, w:.8}]}), O2); assert.ok(c.avvisi.some(a => /apertura su muro inesistente/.test(a)));
});
test("indip. oss. 1, #38: locale piccolo dentro uno grande non confuso; piccoli scostamenti di locali piccoli segnalati", () => {
  const L = cl(pianta()); L.rooms.push({nome:"Ripostiglio", pts:[[3, 1], [4, 1], [4, 2], [3, 2]]});
  assert.deepEqual(rtiConfronto(L, cl(L), O2).difformita, []);
  const a = {walls:[], openings:[], rooms:[{nome:"Cavedio", pts:[[0, 0], [.3, 0], [.3, .3], [0, .3]]}]}, b = {walls:[], openings:[], rooms:[{nome:"Cavedio", pts:[[0, 0], [.25, 0], [.25, .3], [0, .3]]}]};
  assert.equal(solo(rtiConfronto(a, b, {...O2, allinea:{rot:0}}), "superficie").length, 1);
});
test("indip. #43-44, #50: punti omologhi coincidenti o incoerenti; poligono con un vertice sul lato", () => {
  assert.equal(rtiAllineaPunti(pianta(), [{leg:[1, 1], ril:[2, 2]}, {leg:[1, 1], ril:[2, 2]}]), null);
  const c = rtiConfronto(pianta(), pianta(), {...O2, punti:[{leg:[0, 0], ril:[0, 0]}, {leg:[6, 0], ril:[6, 0]}, {leg:[6, 4], ril:[7, 4]}]}); assert.ok(c.avvisi.some(a => /poco coerenti/.test(a)));
  assert.equal(rtiPoligonoValido([[0, 0], [2, 0], [2, 2], [1, 0], [0, 2]]), false);
});
test("indip. #55: etichette lunghe e caratteri non ASCII: nel DXF divise e codificate, identiche una volta lette", () => {
  const dec = s => s.replace(/\\U\+([0-9A-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const nome = "Ripostiglio sottoscala ".repeat(14).trim(), L = {walls:[], openings:[], rooms:[{nome, pts:[[0, 0], [1, 0], [1, 1], [0, 1]]}]};
  const c = rtiConfronto(L, {walls:[], openings:[], rooms:[{nome:"Altro", pts:[[5, 5], [6, 5], [6, 6], [5, 6]]}]}, {...O2, allinea:{rot:0}}), e = rtiEtichetta(c.difformita[0], 0);
  const r = rtiDXF(c).split("\n"), testi = []; for (let i = 0; i < r.length - 1; i += 2) if (r[i] === "1") testi.push(r[i + 1]);
  assert.ok(testi.every(t => t.length <= 250 && /^[\x20-\x7e]*$/.test(t)));
  const i0 = testi.findIndex(t => dec(t).startsWith("D1 Locale")); assert.ok(i0 >= 0); let k = i0, j = dec(testi[k]); while (j.length < e.length) j += " " + dec(testi[++k]); assert.equal(j, e);
});

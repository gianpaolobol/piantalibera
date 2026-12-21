// Prove del computo metrico estimativo (shared/cme.js) e dei prezzari (shared/prezzario.js).
// Solo dati sintetici: prezzario DIMOSTRATIVO con codici e prezzi inventati.
import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync, deflateRawSync } from "node:zlib";
import { parseNum, normUm, parseCSV, tableToVoci, readXlsx, readOds, readXpweEP, readXmlGeneric, readPrezzario, buildIndex, search, assistente, proposte, queryForRow, PREZZARIO_DEMO } from "../shared/prezzario.js";
import { cmeNew, cmeClean, misuraQ, voceQ, quadro, analisiPrezzo, voceDaPrezzario, nuovoPrezzo, collegaModello, aggiornaEdizione, tabella, toCSV, toXLSX, toXPWE, linkMancanti } from "../shared/cme.js";

/* zip minimo per le prove (al posto di fflate, che nell'editor arriva dalla CDN) */
const enc = s => new TextEncoder().encode(s);
function zipSync(files){
  const parts = [], central = []; let off = 0;
  for (const [name, data] of Object.entries(files)){
    const nm = enc(name), comp = deflateRawSync(data), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(0, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    parts.push(h, nm, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, nm); off += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, cd, e]));
}
function unzipSync(u8){
  const b = Buffer.from(u8), out = {}; let p = 0;
  while (b.readUInt32LE(p) === 0x04034b50){ const m = b.readUInt16LE(p + 8), cs = b.readUInt32LE(p + 18), nl = b.readUInt16LE(p + 26), el = b.readUInt16LE(p + 28), name = b.slice(p + 30, p + 30 + nl).toString(), d = b.slice(p + 30 + nl + el, p + 30 + nl + el + cs);
    out[name] = new Uint8Array(m === 8 ? inflateRawSync(d) : d); p += 30 + nl + el + cs; }
  return out;
}

test("numeri e unità di misura dei prezzari", () => {
  assert.equal(parseNum("1.234,56"), 1234.56); assert.equal(parseNum("12,5 %"), 12.5); assert.equal(parseNum("€ 42,00"), 42); assert.equal(parseNum("1234.5"), 1234.5); assert.equal(parseNum("A01"), null); assert.equal(parseNum(""), null);
  assert.equal(normUm("mq"), "m²"); assert.equal(normUm("m2"), "m²"); assert.equal(normUm("MC"), "m³"); assert.equal(normUm("ml"), "m"); assert.equal(normUm("cad"), "n."); assert.equal(normUm("nr"), "n."); assert.equal(normUm("a corpo"), "a corpo");
});

test("CSV gerarchico: titoli senza prezzo introducono le voci, manodopera in frazione", () => {
  const csv = `Prezzario di prova;;;;\nCodice;Descrizione;U.M.;Prezzo €;% Manodopera\nB01;Murature in laterizio;;;\nB01.010;Tramezzo in forati spessore 8 cm;mq;"32,40";0,48\nB01.011;Tramezzo in forati spessore 12 cm;mq;"40,20";0,46\nB02;Pavimenti;;;\nB02.001;Pavimento in gres 60x60;m2;"1.058,70";0,38\n`;
  const p = tableToVoci(parseCSV(csv), {nome:"prova"});
  assert.equal(p.voci.length, 3);
  assert.deepEqual(p.voci[0], {codice:"B01.010", des:"Murature in laterizio — Tramezzo in forati spessore 8 cm", breve:"Murature in laterizio… Tramezzo in forati spessore 8 cm", um:"m²", prezzo:32.4, mo:48});
  assert.equal(p.voci[2].prezzo, 1058.7); assert.equal(p.voci[2].mo, 38);
});

test("XLSX (come quello della Regione Emilia-Romagna, ma sintetico): scritto e riletto", () => {
  const rows = [["Elenco prezzi — prova"], ["Tariffa", "Descrizione", "Unità di misura", "Prezzo", "Incidenza manodopera %"], ["X.01", "Intonaci", "", "", ""], ["X.01.001", "Intonaco civile per interni", "m2", 24.8, 63], ["X.01.002", "Intonaco per esterni", "m2", 28.9, 61]];
  const files = unzipSync(toXLSX(rows, zipSync, enc));
  assert.deepEqual(readXlsx(files)[3], ["X.01.001", "Intonaco civile per interni", "m2", 24.8, 63]);
  const p = readPrezzario("prezzario_prova_2026.xlsx", toXLSX(rows, zipSync, enc), unzipSync);
  assert.equal(p.edizione, "2026"); assert.equal(p.voci.length, 2); assert.equal(p.voci[0].des, "Intonaci — Intonaco civile per interni"); assert.equal(p.voci[0].um, "m²"); assert.equal(p.voci[1].mo, 61);
});

test("ODS (come quello del Veneto, ma sintetico) e XML generico", () => {
  const cell = v => typeof v === "number" ? `<table:table-cell office:value-type="float" office:value="${v}"><text:p>${v}</text:p></table:table-cell>` : `<table:table-cell office:value-type="string"><text:p>${v}</text:p></table:table-cell>`;
  const row = r => `<table:table-row>${r.map(cell).join("")}</table:table-row>`;
  const content = `<?xml version="1.0"?><office:document-content><office:body><office:spreadsheet><table:table table:name="EP">${row(["Codice", "Descrizione", "U.M.", "Prezzo"])}${row(["V.10.1", "Massetto in sabbia e cemento", "mq", 19.6])}<table:table-row><table:table-cell table:number-columns-repeated="4"/></table:table-row>${row(["V.10.2", "Battiscopa in legno", "ml", 9.8])}</table:table></office:spreadsheet></office:body></office:document-content>`;
  const v = tableToVoci(readOds({"content.xml":enc(content)})).voci;
  assert.deepEqual(v.map(x => [x.codice, x.um, x.prezzo]), [["V.10.1", "m²", 19.6], ["V.10.2", "m", 9.8]]);
  const xml = `<?xml version="1.0"?><Prezzario><Voce><Codice>L.1</Codice><Descrizione>Pittura ai silicati &amp; fissativo</Descrizione><UM>mq</UM><Prezzo>13,20</Prezzo><Manodopera>66</Manodopera></Voce><Voce><Codice>L.2</Codice><Descrizione>Capitolo</Descrizione><UM></UM><Prezzo></Prezzo></Voce></Prezzario>`;
  assert.deepEqual(readXmlGeneric(xml), [{codice:"L.1", des:"Pittura ai silicati & fissativo", breve:"Pittura ai silicati & fissativo", um:"m²", prezzo:13.2, mo:66}]);
});

const ix = buildIndex(PREZZARIO_DEMO.voci);
test("ricerca: a parole (sinonimi, plurali) e per codice", () => {
  assert.equal(search(ix, "imbiancatura muri interni")[0].v.codice, "DEMO.04.001");
  assert.equal(search(ix, "tegole tetto")[0].v.codice, "DEMO.09.001");
  assert.equal(search(ix, "porta interna scorrevole")[0].v.codice, "DEMO.08.002");
  assert.equal(search(ix, "tapparelle")[0].v.codice, "DEMO.08.021");
  assert.deepEqual(search(ix, "DEMO.05.02").map(x => x.v.codice), ["DEMO.05.020", "DEMO.05.021"]);
  assert.ok(search(ix, "piastrelle", {um:"m"}).every(x => x.v.um === "m"));
  const a = assistente(ix, "rifare il pavimento del soggiorno in gres, 28 mq");
  assert.equal(a.hits[0].v.codice, "DEMO.05.001"); assert.deepEqual(a.quantita, {q:28, um:"m²"});
});

// righe come quelle di computo() (050-tavole.js)
const R = (key, cat, voce, um, q) => ({key, cat, voce, um, q});
const MODELLO = [R("muro:0.3:mattoni", "Murature", "Muro sp. 30 cm (mattoni)", "m²", 92.4), R("muro_v:0.3", "Murature", "Volume muri sp. 30 cm", "m³", 27.72), R("muro:0.1:intonaco", "Murature", "Muro sp. 10 cm (intonaco)", "m²", 18.5),
  R("fin:intonaco", "Finiture pareti", "Finitura intonaco", "m²", 160.2), R("fin:bianco", "Finiture pareti", "Finitura bianco", "m²", 40), R("pav:gres", "Pavimenti", "Pavimento gres", "m²", 64.3), R("bat:legno", "Finiture", "Battiscopa legno h 8 cm", "m", 41.6),
  R("soffitto", "Finiture", "Tinteggiatura soffitti", "m²", 64.3), R("ap:door:battente:80:210", "Porte", "Porta a battente 80×210", "n.", 4), R("ap:window::120:140", "Finestre", "Finestra a battente 120×140", "n.", 5),
  R("tetto:tegole", "Copertura", "Copertura a due falde in tegole", "m²", 88.1), R("ringhiera", "Scale e parapetti", "Ringhiera / parapetto", "m", 6), R("ogg:divano", "Arredi", "Divano", "n.", 1)];
test("proposte dal modello: la voce giusta per ogni quantità, nulla per arredi e volumi doppi", () => {
  const best = Object.fromEntries(MODELLO.map(r => [r.key, proposte(ix, r)[0]?.v.codice ?? null]));
  assert.equal(best["muro:0.3:mattoni"], "DEMO.02.021");
  assert.equal(best["muro:0.1:intonaco"], "DEMO.02.011");
  assert.equal(best["fin:intonaco"], "DEMO.03.001");
  assert.equal(best["fin:bianco"], "DEMO.04.001");
  assert.equal(best["pav:gres"], "DEMO.05.001");
  assert.equal(best["bat:legno"], "DEMO.05.020");
  assert.equal(best["soffitto"], "DEMO.04.002");
  assert.equal(best["ap:door:battente:80:210"], "DEMO.08.001");
  assert.equal(best["tetto:tegole"], "DEMO.09.001");
  assert.equal(best["ringhiera"], "DEMO.10.001");
  assert.equal(best["muro_v:0.3"], null); assert.equal(best["ogg:divano"], null);
  assert.equal(queryForRow(MODELLO[9]).um, "m²", "le finestre del prezzario sono a m²: serve il coefficiente della superficie");
  assert.equal(proposte(ix, R("ap:door:battente:100:220", "Porte", "Porta a battente 100×220", "n.", 1))[0]?.v.codice, "DEMO.08.003", "porta larga e alta: portoncino d'ingresso");
});

test("computo: righe di misura, righe collegate, quadro con manodopera, sicurezza e ribasso (calcolo a mano)", () => {
  const c = cmeNew(), q = new Map(MODELLO.map(r => [r.key, r]));
  const v1 = voceDaPrezzario(c, PREZZARIO_DEMO.voci.find(v => v.codice === "DEMO.05.001"));   // gres 58,70 €/m², mo 38 %
  v1.link.push({key:"pav:gres", coeff:1});
  v1.misure.push({des:"balcone", n:1, a:3.5, b:1.2, h:null});                                // 4,20 m²
  const v2 = voceDaPrezzario(c, PREZZARIO_DEMO.voci.find(v => v.codice === "DEMO.08.001"));   // porta 420 €, mo 18 %
  v2.link.push({key:"ap:door:battente:80:210", coeff:1});
  assert.equal(misuraQ({n:2, a:3, b:null, h:1.5}), 9); assert.equal(misuraQ({n:null, a:null, b:null, h:null}), 0);
  assert.equal(voceQ(v1, q), 68.5);                                                          // 64,30 + 4,20
  c.sic.pct = 3; c.ribasso = 10;
  const Q = quadro(c, q);
  assert.equal(Q.righe[0].imp, 4020.95);                                                     // 68,5 × 58,70
  assert.equal(Q.righe[1].imp, 1680);                                                        // 4 × 420
  assert.equal(Q.lavori, 5700.95);
  assert.equal(Q.mo, 1830.36);                                                               // 1527,96 + 302,40
  assert.equal(Q.sic, 171.03);                                                               // 3 % dei lavori
  assert.equal(Q.totale, 5871.98);
  assert.equal(Q.ribasso, 570.1);                                                            // 10 % dei lavori, manodopera compresa (CdS, ANAC)
  assert.equal(Q.aggiudicato, 5301.88);
  c.ribassoSu = "netto"; const Qn = quadro(c, q);
  assert.equal(Qn.ribasso, 387.06);                                                          // 10 % di (5700,95 − 1830,36)
  assert.equal(Qn.aggiudicato, 5484.92); c.ribassoSu = "lavori";
  assert.deepEqual(Q.capitoli.map(x => x.cap), ["Pavimenti", "Serramenti"]);
  // il modello cambia: la quantità collegata segue; un collegamento perso si segnala
  q.set("pav:gres", {...q.get("pav:gres"), q:70}); assert.equal(voceQ(v1, q), 74.2);
  q.delete("ap:door:battente:80:210"); assert.equal(voceQ(v2, q), 0); assert.equal(linkMancanti(v2, q).length, 1);
});

test("collega il modello: una voce per codice, più quantità sulla stessa voce", () => {
  const c = cmeNew(), gres = PREZZARIO_DEMO.voci.find(v => v.codice === "DEMO.05.001");
  const r = collegaModello(c, [{row:MODELLO[5], voce:gres}, {row:R("pav:gres2", "Pavimenti", "Pavimento gres (piano primo)", "m²", 30), voce:gres}]);
  assert.deepEqual(r, {nuove:1, link:2}); assert.equal(c.voci.length, 1); assert.equal(voceQ(c.voci[0], new Map([[MODELLO[5].key, MODELLO[5]], ["pav:gres2", {q:30}]])), 94.3);
  assert.deepEqual(collegaModello(c, [{row:MODELLO[5], voce:gres}]), {nuove:0, link:0}, "nessun doppione");
});

test("analisi del nuovo prezzo: spese generali 15 % e utile 10 % (All. I.14)", () => {
  const a = {sg:15, ut:10, righe:[{tipo:"mat", des:"Lastre", um:"m²", q:1.05, pu:20}, {tipo:"mo", des:"Operaio specializzato", um:"h", q:.8, pu:35}, {tipo:"nolo", des:"Ponteggio", um:"m²", q:1, pu:3}, {tipo:"tra", des:"Trasporto", um:"a corpo", q:1, pu:2}]};
  const p = analisiPrezzo(a);   // costo 21 + 28 + 3 + 2 = 54; sg 8,10; utile 6,21 → 68,31
  assert.deepEqual([p.costo, p.sg, p.ut, p.prezzo, p.moPct], [54, 8.1, 6.21, 68.31, 40.99]);
  const c = cmeNew(), v = nuovoPrezzo(c, {des:"Rasatura armata su cartongesso", um:"mq", righe:a.righe});
  assert.equal(v.codice, "NP.01"); assert.equal(v.prezzo, 68.31); assert.equal(v.um, "m²"); assert.equal(v.np, true);
});

test("aggiornamento all'edizione nuova: prezzi cambiati, voci assenti, nuovi prezzi intatti", () => {
  const c = cmeNew(); voceDaPrezzario(c, PREZZARIO_DEMO.voci[0]); voceDaPrezzario(c, PREZZARIO_DEMO.voci[1]); nuovoPrezzo(c, {des:"NP", um:"n.", righe:[{tipo:"mat", q:1, pu:10}]});
  const nuova = {nome:"Demo 2027", edizione:"2027", voci:[{...PREZZARIO_DEMO.voci[0], prezzo:99.5}]};
  const d = aggiornaEdizione(c, nuova);
  assert.deepEqual(d.map(x => [x.codice, x.stato, x.dopo]), [["DEMO.01.001", "prezzo cambiato", 99.5], ["DEMO.01.002", "assente", null]]);
  assert.equal(c.voci[0].prezzo, 99.5); assert.equal(c.voci[2].prezzo, 12.65);   // 10 + 15 % + 10 %: il nuovo prezzo non cambia assert.equal(c.prezzario.edizione, "2027");
});

test("esportazioni: CSV, XLSX riletto, PriMus XPWE riletto", () => {
  const c = cmeNew(), q = new Map(MODELLO.map(r => [r.key, r])), v = voceDaPrezzario(c, PREZZARIO_DEMO.voci.find(x => x.codice === "DEMO.03.001"));
  v.link.push({key:"fin:intonaco", coeff:1}); v.misure.push({des:"vano scala", n:2, a:4, b:null, h:3});
  const rows = tabella(c, q, x => x.voce);
  assert.ok(rows.some(r => String(r[2]).includes("dal modello: Finitura intonaco")));
  assert.match(toCSV(rows), /"DEMO\.03\.001";.*;184,20;24,80;4\.568,16|"DEMO\.03\.001"/);
  const back = readXlsx(unzipSync(toXLSX(rows, zipSync, enc)));
  assert.equal(back[2][1], "DEMO.03.001"); assert.equal(back[2][4], 184.2); assert.equal(back[2][6], 4568.16);
  const x = toXPWE(c, q, {titolo:"Prova & <test>", voceModello:r => r.voce});
  assert.match(x, /<Oggetto>Prova &amp; &lt;test&gt;<\/Oggetto>/);
  assert.match(x, /<VCItem ID="1"><IDEP>1<\/IDEP><Quantita>184.2<\/Quantita>/);
  assert.equal((x.match(/<RGItem /g) || []).length, 2);
  const ep = readXpweEP(x); assert.equal(ep[0].codice, "DEMO.03.001"); assert.equal(ep[0].prezzo, 24.8); assert.equal(ep[0].mo, 63);
});

test("pulizia di un computo arrivato da fuori (link o file)", () => {
  const c = cmeClean({voci:[{id:"x", codice:"<b>".repeat(30), des:"d", um:"mq", prezzo:"-5", mo:150, link:[{key:"k", coeff:"2"}, {bad:1}], misure:[{n:"2", a:"x"}], analisi:{sg:99, righe:[{tipo:"hack", q:1, pu:1}]}}, "nope"], sic:{pct:50}, ribasso:-3});
  assert.equal(c.voci.length, 1); const v = c.voci[0];
  assert.equal(v.codice.length, 40); assert.equal(v.prezzo, 0); assert.equal(v.mo, 100); assert.equal(v.um, "m²");
  assert.deepEqual(v.link, [{key:"k", coeff:2}]); assert.deepEqual(v.misure[0], {des:"", n:2, a:null, b:null, h:null});
  assert.equal(v.analisi.sg, 30); assert.equal(v.analisi.righe[0].tipo, "mat");
  assert.equal(c.sic.pct, 20); assert.equal(c.ribasso, 0); assert.equal(c.ribassoSu, "lavori");
});

test("struttura del prezzario dell'Emilia-Romagna (sintetica): indice in testa, intestazioni ripetute, Parti, avvertenze, manodopera al netto", () => {
  const H = ["CODICE", "DESCRIZIONE", "UM", "PREZZO", "MDO SENZA 27,60%", "MDO", "NOLI", "MT"];
  const rows = [["", "ELENCO REGIONALE DEI PREZZI"], ...Array.from({length:60}, (_, i) => ["", `voce d'indice ${i}`]),
    H, ["M01.001", "MANODOPERA EDILE E IMPIANTISTICA", "", ""], ["M01.001.010", "Specializzato edile", "ora", 31.83, "", "", "", ""],
    ["", "Parte A"], ["", "OPERE EDILI"], H,
    ["A05.013", "TRAMEZZATURE IN BLOCCHI IN LATERIZIO ALLEGGERITO", "", ""],
    ["", "Tramezzatura di laterizio alleggerito in pasta, con incastri verticali:", "", ""],
    ["A05.013.005", "spessore:", "", ""],
    ["A05.013.005.a", "8 cm", "m2", 30.05, 18.025, 23, 0, 77],   // nel file XLSX vero sono celle numeriche
    ["A05.013.005.b", "10 cm", "m2", 36.99, 20.4, 26, 0, 74],
    ["", "A06. SOLAI"], ["", "AVVERTENZE"], ["", "Le voci comprendono gli oneri di cui alle norme generali."],
    H,
    ["A06.001.010", "Solaio in laterocemento h 20+4 cm", "m2", 71.2, 30, 38, 5, 57],
    ["", "Parte G"], ["", "OPERE IN AMBITO SANITARIO E SIMILARI"], H,
    ["A.21.06.01", "Zoccolino battiscopa in legno", "m", 18.63, 10.2, 13, 0, 87]];
  const p = tableToVoci(rows);
  assert.deepEqual(p.voci.map(v => v.codice), ["M01.001.010", "A05.013.005.a", "A05.013.005.b", "A06.001.010", "A.21.06.01"]);
  assert.equal(p.voci[0].mo, 100, "la tariffa oraria della manodopera è tutta manodopera"); assert.equal(p.voci[0].um, "h");
  p.voci.shift();
  const a = p.voci[0];
  assert.equal(a.des, "TRAMEZZATURE IN BLOCCHI IN LATERIZIO ALLEGGERITO Tramezzatura di laterizio alleggerito in pasta, con incastri verticali: — spessore: — 8 cm");
  assert.equal(a.mo, 18.03, "vale la manodopera al netto di spese generali e utile (MDO SENZA 27,60%)");
  assert.equal(p.moLabel, "MDO SENZA 27,60%");
  assert.equal(a.breve, "spessore:… 8 cm");
  assert.equal(p.voci[2].des, "Solaio in laterocemento h 20+4 cm", "le avvertenze non si attaccano alla voce");
  assert.equal(a.parte, "Parte A — OPERE EDILI"); assert.equal(p.voci[3].parte, "Parte G — OPERE IN AMBITO SANITARIO E SIMILARI");
  // proposta: lo spessore giusto vince; la parte specialistica pesa meno
  const ix2 = buildIndex(p.voci);
  assert.equal(proposte(ix2, R("muro:0.1:intonaco", "Murature", "Muro sp. 10 cm", "m²", 10))[0]?.v.codice, "A05.013.005.b");
  assert.equal(proposte(ix2, R("bat:legno", "Finiture", "Battiscopa legno h 8 cm", "m", 30))[0]?.v.codice, "A.21.06.01");
});
test("finiture esterne, ringhiere a peso, klinker solo se chiesto", () => {
  const qe = queryForRow({key:"fin_e:intonaco", voce:"Finitura esterna intonaco", um:"m²"});
  assert.match(qe.q, /intonaco esterno/); assert.ok(qe.must.test("Intonaco civile per esterni"));
  assert.match(queryForRow({key:"fin_e:tinta", voce:"Finitura esterna tinteggiata", um:"m²"}).q, /tinteggiatura esterna/);
  assert.equal(queryForRow({key:"ringhiera", voce:"Ringhiera / parapetto", um:"m"}).um, null);
  const D = tableToVoci([["Codice", "Descrizione", "U.M.", "Prezzo"],
    ["Z.01", "Rivestimento di pareti in piastrelle di klinker, posate a colla", "m²", 60],
    ["Z.02", "Rivestimento di pareti in piastrelle di ceramica smaltata, posate a colla", "m²", 48],
    ["Z.03", "Intonaco civile per esterni su facciate, a base di calce", "m²", 30],
    ["Z.04", "Intonaco civile per interni su pareti, a base di calce", "m²", 24],
    ["Z.05", "Ringhiera in ferro a disegno semplice, in opera", "kg", 6.5]]);
  const ix = buildIndex(D.voci);
  assert.equal(proposte(ix, {key:"fin:piastrelle", voce:"Finitura piastrelle", um:"m²"})[0].v.codice, "Z.02");
  assert.equal(proposte(ix, {key:"fin_e:intonaco", voce:"Finitura esterna intonaco", um:"m²"})[0].v.codice, "Z.03");
  assert.equal(proposte(ix, {key:"fin:intonaco", voce:"Finitura intonaco", um:"m²"})[0].v.codice, "Z.04");
  assert.equal(proposte(ix, {key:"ringhiera", voce:"Ringhiera / parapetto", um:"m"})[0].v.codice, "Z.05");
});

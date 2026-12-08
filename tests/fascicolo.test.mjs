// Fascicolo dell'immobile v0: pulizia, voci automatiche senza doppioni, testo leggibile.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fascNuovo, fascPulisci, fascAggiungi, fascTesto } from "../shared/fascicolo.js";
test("voci in ordine di data, automatiche senza doppioni, campi sconosciuti scartati", () => {
  const f = fascNuovo(); f.immobile.indirizzo = "Via Rialto 1"; f.immobile.comune = "Bologna"; f.immobile.foglio = "12";
  fascAggiungi(f, {data:"2026-12-08", tipo:"catasto", titolo:"Scheda importata", auto:true, professione:"Agenzia immobiliare"});
  assert.equal(fascAggiungi(f, {data:"2026-12-08", tipo:"catasto", titolo:"Scheda importata", auto:true}), null);
  fascAggiungi(f, {data:"2025-03-01", tipo:"pratica", titolo:"SCIA rifacimento bagno", professione:"Architetto", testo:"Prot. 123\nFine lavori 2025", hack:"x"});
  assert.deepEqual(f.voci.map(v => v.titolo), ["SCIA rifacimento bagno", "Scheda importata"]);
  assert.equal("hack" in f.voci[0], false);
  const t = fascTesto(f, "Casa Rossi");
  for (const s of ["FASCICOLO DELL'IMMOBILE — Casa Rossi", "Via Rialto 1, Bologna", "foglio 12", "01/03/2025 · Pratica edilizia o titolo · Architetto", "  Prot. 123", "vanno verificate"]) assert.ok(t.includes(s), s);
});
test("pulizia di un file arrivato da fuori", () => {
  const d = fascPulisci({immobile:{indirizzo:"x".repeat(500), sub:"7"}, voci:[{tipo:"inventato", professione:"Mago", data:"ieri", titolo:"Ok"}]});
  assert.equal(d.immobile.indirizzo.length, 160); assert.equal(d.voci[0].tipo, "nota"); assert.equal(d.voci[0].professione, "Altro"); assert.match(d.voci[0].data, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(fascPulisci(null), null);
});

// v2: documenti (pratiche, RTI, DiCo/DiRi, APE, AQE, agibilità) e stato calcolato
import { fascDocAggiungi, fascPraticheDaTesto, fascDaApeItalia, fascStato } from "../shared/fascicolo.js";
const RTI = `RELAZIONE TECNICA INTEGRATA — dati di prova
Titoli edilizi reperiti presso l'archivio del Comune:
- Licenza edilizia n. 1234 del 12/05/1962 per la costruzione del fabbricato;
- Certificato di abitabilità n. 88 del 03/02/1964;
- Concessione in sanatoria (condono L. 47/85) P.G. 45678/1986 rilasciata il 10.11.1995;
- CILA P.G. 210345/2016 del 21/06/2016 per diversa distribuzione interna;
- SCIA n. 77/2019 del 14/03/2019 per frazionamento dell'unità.
Lo stato di fatto è conforme allo stato legittimo.`;
test("RTI: titoli edilizi e agibilità riconosciuti con numero e data, da verificare", () => {
  const p = fascPraticheDaTesto(RTI);
  assert.deepEqual(p.map(d => [d.tipo, d.titolo, d.numero, d.data]), [
    ["pratica", "licenza", "1234", "1962-05-12"], ["agibilita", "abitabilita", "88", "1964-02-03"], ["pratica", "condono", "45678/1986", "1995-11-10"],
    ["pratica", "cila", "210345/2016", "2016-06-21"], ["pratica", "scia", "77/2019", "2019-03-14"]]);
  assert.ok(p.every(d => d.daVerificare && d.fonte === "rti"));
});
test("stato: agibilità da verificare dopo una SCIA, APE con scadenza a 10 anni, DiRi fuori periodo, AQE mancante", () => {
  const f = fascNuovo();
  for (const d of fascPraticheDaTesto(RTI)) fascDocAggiungi(f, d);
  assert.equal(fascDocAggiungi(f, fascPraticheDaTesto(RTI)[0]), null);   // nessun doppione
  let s = fascStato(f, "2026-12-08");
  assert.equal(s.agibilita.stato, "da_verificare"); assert.match(s.agibilita.testo, /Concessione|condono|SCIA/i);
  assert.equal(s.ape.stato, "assente");
  fascDocAggiungi(f, {tipo:"agibilita", titolo:"scea", data:"2019-11-20", numero:"SCEA 9"});
  fascDocAggiungi(f, {tipo:"ape", data:"2017-01-15", classe:"E"});
  fascDocAggiungi(f, {tipo:"dico", impianto:"elettrico", data:"2019-10-01"});
  fascDocAggiungi(f, {tipo:"diri", impianto:"gas", data:"2019-10-02", dataImpianto:"2010-05-01"});
  s = fascStato(f, "2026-12-08");
  assert.equal(s.agibilita.stato, "presente");
  assert.equal(s.ape.stato, "da_verificare"); assert.equal(s.ape.scadenza, "2027-01-15");   // SCIA del 2019 dopo l'APE
  assert.deepEqual(s.impianti.map(i => [i.impianto, i.doc]), [["elettrico", "DiCo"], ["gas", "DiRi"]]);
  assert.ok(s.avvisi.some(a => a.includes("27/03/2008")));
  assert.ok(s.avvisi.some(a => a.startsWith("SCIA del 14/03/2019") && a.includes("AQE")));
  fascDocAggiungi(f, {tipo:"aqe", data:"2019-11-10"});
  assert.ok(!fascStato(f, "2026-12-08").avvisi.some(a => a.includes("AQE")));
  assert.equal(fascStato(f, "2027-02-01").ape.stato, "scaduto");
  const t = fascTesto(f); for (const x of ["Stato (dai documenti del fascicolo):", "Impianto gas (e): DiRi", "Licenza edilizia · n. 1234", "(da verificare)"]) assert.ok(t.includes(x), x);
});
test("APE da APE Italia e APE in scadenza", () => {
  const d = fascDaApeItalia({schema:"ape-italia/certificate", version:"1", regionalId:"ER-2026-000123", energyClass:"B", depositedAt:"2026-05-10T09:00:00Z", validUntil:"2036-05-10", sha256:"ab".repeat(32), region:"Emilia-Romagna"});
  assert.equal(d.classe, "B"); assert.equal(d.scadenza, "2036-05-10"); assert.equal(d.fonte, "ape-italia"); assert.equal(d.data, "2026-05-10");
  assert.throws(() => fascDaApeItalia({schema:"altro"}));
  const f = fascNuovo(); fascDocAggiungi(f, d);
  assert.equal(fascStato(f, "2026-12-08").ape.stato, "valido"); assert.equal(fascStato(f, "2036-01-01").ape.stato, "in_scadenza");
  assert.equal(fascPulisci({documenti:[{tipo:"ape", classe:"Z", data:"x"}, {tipo:"inventato"}]}).documenti.length, 1);
});

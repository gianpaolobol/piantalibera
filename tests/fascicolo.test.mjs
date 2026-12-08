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

import test from "node:test";
import assert from "node:assert/strict";
import { n2, eu, hx, documentoA4 } from "../shared/documento-a4.js";
import { computoDocumento, computoXLSX } from "../shared/cme-stampa.js";
import { cmeNew } from "../shared/cme.js";
test("cifre all'italiana con migliaia e valuta", () => {
  assert.equal(n2(8585.571), "8.585,57"); assert.equal(eu(12519.7), "12.519,70 €"); assert.equal(hx('<a&"'), "&lt;a&amp;&quot;");
});
test("documento A4 con titolo dal nome del progetto", () => {
  const h = documentoA4({tipo:"Capitolato", titolo:"Casa <Rossi>", corpo:"<p>x</p>", piede:"p"});
  assert.match(h, /size:\s*A4/); assert.match(h, /Casa &lt;Rossi&gt;/); assert.match(h, /Pagina/);
});
test("computo stampabile: capitoli, quadro, elenco prezzi, euro", () => {
  const c = cmeNew(); c.doc = {committente:"Mario", luogo:"Bologna", progettista:"Arch. X"};
  c.voci.push({id:"a", codice:"A01.001", breve:"Muro", des:"Muratura in laterizio", um:"m²", prezzo:1234.5, mo:30, cap:"Murature", misure:[{des:"parete", n:1, a:2, b:1, h:null}], link:[], np:false});
  const h = computoDocumento(c, new Map(), {titolo:"Villetta"});
  for (const s of ["Villetta", "Murature", "Quadro economico", "Elenco prezzi unitari", "2.469,00 €", "Mario"]) assert.ok(h.includes(s), s);
  const z = computoXLSX(c, new Map(), {titolo:"Villetta"}, f => f, s => s);
  assert.match(z["xl/worksheets/sheet1.xml"], /paperSize="9"/); assert.match(z["xl/styles.xml"], /€/); assert.match(z["xl/worksheets/sheet1.xml"], /Villetta/);
});

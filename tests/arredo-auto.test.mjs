// Arredo automatico per stile: locali sintetici, ingombri come nel catalogo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arredaLocale, riferimento, STILI_ARREDO, pavimentoStile } from "../shared/arredo-auto.js";
const D = { divano3:{w:2.2, d:.92, h:.9}, divano_ang:{w:2.8, d:1.85, h:.9}, poltrona:{w:.86, d:.84, h:.9}, pouf:{w:.54, d:.54, h:.42}, tavolino:{w:1.1, d:.6, h:.4}, tavolino_t:{w:.8, d:.8, h:.45}, mobile_tv:{w:1.9, d:.42, h:1.45}, tappeto:{w:2.4, d:1.7, h:.01}, lampada:{w:.4, d:.4, h:1.75},
  tavolo6:{w:2, d:.95, h:.76}, tavolo_tondo:{w:1.2, d:1.2, h:.76}, sedia:{w:.45, d:.45, h:.9}, sedia_design:{w:.47, d:.52, h:.8}, madia:{w:1.8, d:.45, h:.8},
  cucina:{w:3, d:.64, h:2.2}, frigo:{w:.7, d:.68, h:1.9}, letto2:{w:1.8, d:2.12, h:1.1}, letto1:{w:.98, d:2.08, h:.7}, comodino:{w:.5, d:.4, h:.9}, armadio2:{w:1.2, d:.62, h:2.4}, armadio4:{w:2.4, d:.62, h:2.4}, cassettiera:{w:1, d:.5, h:.8},
  scrivania:{w:1.4, d:.7, h:.76}, sedia_uff:{w:.68, d:.68, h:1}, libreria:{w:1.2, d:.35, h:2}, wc:{w:.38, d:.54, h:.8}, bidet:{w:.38, d:.54, h:.4}, lavabo:{w:.82, d:.5, h:1.8}, doccia:{w:.9, d:.9, h:2}, vasca:{w:1.7, d:.76, h:.56}, vaso_verde:{w:.7, d:.7, h:1.2}, tavolo_giard:{w:1.6, d:.9, h:.75} };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const inRect = (p, r, m = 0) => p[0] >= r[0][0] - m && p[0] <= r[2][0] + m && p[1] >= r[0][1] - m && p[1] <= r[2][1] + m;
// ingombro di un pezzo posato, in pianta (come editor-src/04-plan.js)
const ingombro = (p) => { const d = D[p.ref], a = p.rot * Math.PI / 180, L = (lx, lz) => [p.x + lx * Math.cos(a) - lz * Math.sin(a), p.y + lx * Math.sin(a) + lz * Math.cos(a)]; return [L(-d.w / 2, -d.d / 2), L(d.w / 2, -d.d / 2), L(d.w / 2, d.d / 2), L(-d.w / 2, d.d / 2)]; };

test("riferimento del locale sul lato più lungo, anche ruotato", () => {
  const a = Math.PI / 6, rot = p => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const R = riferimento(rect(0, 0, 5, 3).map(rot));
  assert.ok(Math.abs((R.u1 - R.u0) - 5) < 1e-6 && Math.abs((R.v1 - R.v0) - 3) < 1e-6);
});
test("camera matrimoniale: letto contro il muro senza finestra, comodini, armadio, porta libera", () => {
  const r = rect(0, 0, 4, 3.6), door = {a:[3, 3.6], b:[3.8, 3.6], kind:"door"}, win = {a:[1.4, 0], b:[2.6, 0], kind:"window"};
  const {pezzi, note} = arredaLocale({pts:r, name:"Camera"}, [door, win], D, "contemporaneo");
  const refs = pezzi.map(p => p.ref); assert.deepEqual(note, []);
  assert.ok(refs.includes("letto2")); assert.equal(refs.filter(x => x === "comodino").length, 2); assert.ok(refs.some(x => /armadio/.test(x)));
  for (const p of pezzi) for (const q of ingombro(p)) assert.ok(inRect(q, r, .02), `${p.ref} fuori dal locale`);
  // niente nel raggio della porta (0,8 m davanti)
  for (const p of pezzi) assert.ok(!ingombro(p).some(q => q[0] > 3 && q[0] < 3.8 && q[1] > 2.75), `${p.ref} davanti alla porta`);
  // armadio non davanti alla finestra
  const arm = pezzi.find(p => /armadio/.test(p.ref)); assert.ok(!ingombro(arm).some(q => q[1] < .6 && q[0] > 1.4 && q[0] < 2.6));
});
test("bagno: sanitari e doccia; soggiorno con cucina: cucina, divano, TV, tavolo e sedie", () => {
  const b = arredaLocale({pts:rect(0, 0, 2.2, 2.4), name:"Bagno"}, [{a:[0, 1.5], b:[0, 2.3], kind:"door"}], D);
  assert.deepEqual(b.pezzi.map(p => p.ref).sort(), ["bidet", "doccia", "lavabo", "wc"]);
  const s = arredaLocale({pts:rect(0, 0, 8, 5.5), name:"Soggiorno e cucina"}, [{a:[0, 4.2], b:[0, 5.1], kind:"door"}, {a:[3, 0], b:[4.2, 0], kind:"window"}], D, "scandinavo");
  const refs = s.pezzi.map(p => p.ref);
  for (const x of ["cucina", "frigo", "divano3", "mobile_tv", "tavolo6", "tavolino_t"]) assert.ok(refs.includes(x), x);
  assert.ok(refs.filter(x => x === "sedia").length >= 4);
  // la cucina (alta) non copre la finestra
  const cu = s.pezzi.find(p => p.ref === "cucina"); assert.ok(!ingombro(cu).every(q => q[1] < .7) || !ingombro(cu).some(q => q[0] > 3 && q[0] < 4.2));
});
test("stili: varianti e pavimenti; ripiego se un pezzo caricato da file manca", () => {
  assert.deepEqual(Object.keys(STILI_ARREDO), ["contemporaneo", "classico", "scandinavo", "minimal"]);
  assert.equal(pavimentoStile("bagno", "classico"), "marmo"); assert.equal(pavimentoStile("camera", "scandinavo"), "parquet"); assert.equal(pavimentoStile("cucina", "contemporaneo"), "gres"); assert.equal(pavimentoStile("balcone", "minimal"), null);
  const c = arredaLocale({pts:rect(0, 0, 6, 4.5), name:"Soggiorno"}, [], D, "classico");   // velluto non c'è: divano3
  assert.ok(c.pezzi.some(p => p.ref === "divano3"));
  assert.deepEqual(arredaLocale({pts:rect(0, 0, 1.2, 1.5), name:"Ripostiglio"}, [], D).pezzi, []);
});
test("tavolo da 6 girato di 90°: sempre 6 sedie sui lati lunghi", () => {
  const p = arredaLocale({pts:rect(0, 0, 4.2, 6.5), name:"Pranzo"}, [{a:[4.2, 5], b:[4.2, 5.9], kind:"door"}], D, "scandinavo").pezzi;
  assert.equal(p.filter(x => x.ref === "sedia").length, 6);
});
test("palette dello stile sui tessuti e tappeto sotto il letto matrimoniale", () => {
  const p = arredaLocale({pts:rect(0, 0, 4.4, 3.8), name:"Camera"}, [{a:[3.2, 3.8], b:[4, 3.8], kind:"door"}], D, "contemporaneo").pezzi;
  assert.deepEqual(p.find(x => x.ref === "letto2").mats, {tessuto:"tessuto_antracite", tessuto_beige:"tessuto_terracotta", cuscino:"tessuto_terracotta"});
  assert.equal(p.filter(x => x.ref === "tappeto").length, 1);
});

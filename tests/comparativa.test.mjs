// [Claude] Prove della comparativa stato di fatto → progetto (shared/comparativa.js, P7-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { comparativa, sdfSnapshot, wallSolidRects, rectCorners } from "../shared/comparativa.js";

const L = [{id:"L0", name:"Piano terra", elev:0}];
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
/* stanza 4 × 3 m con muri esterni da 30 cm e un tramezzo da 10 cm a x = 2 */
function casa(){
  return {levels:L, openings:[], walls:[
    {id:"s", level:"L0", a:[0, 0], b:[4, 0], thick:.3}, {id:"e", level:"L0", a:[4, 0], b:[4, 3], thick:.3},
    {id:"n", level:"L0", a:[4, 3], b:[0, 3], thick:.3}, {id:"o", level:"L0", a:[0, 3], b:[0, 0], thick:.3},
    {id:"t", level:"L0", a:[2, 0], b:[2, 3], thick:.1}]};
}
const clone = o => JSON.parse(JSON.stringify(o));

test("progetto uguale allo stato di fatto: nessun giallo né rosso", () => {
  const c = comparativa(casa(), casa());
  assert.equal(c.demoliti.length, 0); assert.equal(c.costruiti.length, 0);
});

test("tramezzo demolito: giallo solo fra i muri esterni", () => {
  const p = casa(); p.walls = p.walls.filter(w => w.id !== "t");
  const c = comparativa(casa(), p);
  near(c.areaDem, (3 - .3) * .1); assert.equal(c.areaNew, 0);   // 2,70 × 0,10: le teste dentro i muri esterni restano
  assert.equal(c.perLevel.L0.demoliti.length, 1);
});

test("nuovo tramezzo: rosso, e niente giallo", () => {
  const s = casa(); s.walls = s.walls.filter(w => w.id !== "t");
  const c = comparativa(s, casa());
  near(c.areaNew, .27); assert.equal(c.areaDem, 0);
});

test("porta aperta in un muro esistente: il vano è demolizione", () => {
  const p = casa(); p.openings = [{wall:"s", t:1, w:.8, type:"door"}];
  const c = comparativa(casa(), p);
  near(c.areaDem, .8 * .3); assert.equal(c.areaNew, 0);
});

test("finestra chiusa: il tamponamento è costruzione", () => {
  const s = casa(); s.openings = [{wall:"n", t:1, w:1.2, type:"window"}];   // lontana dalla testa del tramezzo
  const c = comparativa(s, casa());
  near(c.areaNew, 1.2 * .3); assert.equal(c.areaDem, 0);
});

test("porta allargata da 80 a 100 cm: due strisce gialle da 10 cm", () => {
  const s = casa(); s.openings = [{wall:"s", t:1, w:.8, type:"door"}];
  const p = casa(); p.openings = [{wall:"s", t:1, w:1, type:"door"}];
  const c = comparativa(s, p);
  near(c.areaDem, 2 * .1 * .3); assert.equal(c.demoliti.length, 2); assert.equal(c.areaNew, 0);
});

test("tramezzo spostato di 5 cm: striscia gialla e striscia rossa", () => {
  const p = casa(); const t = p.walls.find(w => w.id === "t"); t.a = [2.05, 0]; t.b = [2.05, 3];
  const c = comparativa(casa(), p);
  near(c.areaDem, .05 * 2.7); near(c.areaNew, .05 * 2.7);
});

test("differenze di 1 mm (arrotondamenti) non sono lavori", () => {
  const p = casa(); const t = p.walls.find(w => w.id === "t"); t.a = [2.001, 0]; t.b = [2.001, 3];
  const c = comparativa(casa(), p);
  assert.equal(c.demoliti.length, 0); assert.equal(c.costruiti.length, 0);
});

test("cappotto di 10 cm all'esterno del muro sud: solo rosso, 10 cm × la lunghezza", () => {
  const p = casa(); const s = p.walls.find(w => w.id === "s"); s.thick = .4; s.a = [0, -.05]; s.b = [4, -.05];
  // il muro passa da y ∈ [−0,15; 0,15] a y ∈ [−0,25; 0,15]: la parte nuova è la fascia esterna
  const c = comparativa(casa(), p);
  assert.equal(c.areaDem, 0);
  // fascia esterna y ∈ [−0,25; −0,15] per x ∈ [−0,20; 4,20] (il muro nuovo sporge di mezzo spessore, 0,20, ai capi) = 0,44 m²,
  // più le due teste da 5 cm oltre i muri est e ovest per y ∈ [−0,15; 0,15] = 2 × 0,05 × 0,30
  near(c.areaNew, .1 * 4.4 + 2 * .05 * .3, 1e-6);
});

test("muro inclinato demolito: tutto giallo, con i capi", () => {
  const s = {levels:L, openings:[], walls:[{id:"d", level:"L0", a:[0, 0], b:[3, 4], thick:.2}]};
  const c = comparativa(s, {levels:L, openings:[], walls:[]});
  near(c.areaDem, (5 + .2) * .2);
});

test("piano dello stato di fatto che non esiste più: i suoi muri sono demoliti", () => {
  const s = casa(); s.levels = [...L, {id:"L1", name:"Primo", elev:3}]; s.walls.push({id:"x", level:"L1", a:[0, 0], b:[2, 0], thick:.2});
  const c = comparativa(s, casa());
  near(c.areaDem, 2.2 * .2); assert.ok(c.demoliti[0].levelLost);
});

test("piani con id diversi ma stessa quota si confrontano fra loro", () => {
  const p = casa(); p.levels = [{id:"PT", name:"Terra", elev:0}]; for (const w of p.walls) w.level = "PT";
  const c = comparativa(casa(), p);
  assert.equal(c.demoliti.length, 0); assert.equal(c.costruiti.length, 0);
});

test("copia dello stato di fatto: arrotonda al millimetro e conserva solo il necessario", () => {
  const p = {...casa(), name:"X", objects:[{id:"o"}], openings:[{id:"q", wall:"s", t:1.00049, w:.8, h:2.1, sill:0, type:"door", style:"battente"}]};
  const s = sdfSnapshot(p, "2026-12-14");
  assert.equal(s.date, "2026-12-14"); assert.equal(s.walls.length, 5); assert.deepEqual(s.openings, [{wall:"s", t:1, w:.8, type:"door"}]);
  assert.equal(s.objects, undefined);
  const c = comparativa(s, p); assert.equal(c.demoliti.length, 0); assert.equal(c.costruiti.length, 0);
});

test("i rettangoli pieni seguono i vani e allungano i capi di mezzo spessore", () => {
  const w = {id:"s", level:"L0", a:[0, 0], b:[4, 0], thick:.3};
  const r = wallSolidRects(w, [{wall:"s", t:2, w:1, type:"window"}]);
  assert.deepEqual(r.map(q => [q.u0, q.u1]), [[-.15, 1.5], [2.5, 4.15]]);
  assert.deepEqual(rectCorners(r[0]).map(p => p.map(v => +v.toFixed(3))), [[-.15, -.15], [1.5, -.15], [1.5, .15], [-.15, .15]]);
});

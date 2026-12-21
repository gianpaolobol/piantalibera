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
  assert.equal(s.date, "2026-12-14"); assert.equal(s.walls.length, 5); assert.deepEqual(s.openings, [{wall:"s", t:1, w:.8, type:"door", sill:0, h:2.1}]);
  assert.equal(s.objects, undefined);
  const c = comparativa(s, p); assert.equal(c.demoliti.length, 0); assert.equal(c.costruiti.length, 0);
});

test("i rettangoli pieni seguono i vani e allungano i capi di mezzo spessore", () => {
  const w = {id:"s", level:"L0", a:[0, 0], b:[4, 0], thick:.3};
  const r = wallSolidRects(w, [{wall:"s", t:2, w:1, type:"window"}]);
  assert.deepEqual(r.map(q => [q.u0, q.u1]), [[-.15, 1.5], [2.5, 4.15]]);
  assert.deepEqual(rectCorners(r[0]).map(p => p.map(v => +v.toFixed(3))), [[-.15, -.15], [1.5, -.15], [1.5, .15], [-.15, .15]]);
});

import { elevationRects, sectionRects, viewDiff } from "../shared/comparativa.js";
const casaH = () => { const c = casa(); c.levels = [{id:"L0", name:"Piano terra", elev:0, height:3}]; return c; };
const area2 = rs => rs.reduce((s, r) => s + (r.x1 - r.x0) * (r.y1 - r.y0), 0);

test("prospetto nord: finestra nuova nel muro esistente = demolizione della sua sagoma", () => {
  // la y della pianta cresce verso sud: il muro «s» (y = 0) è il muro nord; d = [0, 1] guarda verso sud, quindi lo ha davanti
  const p = casaH(); p.openings = [{wall:"s", t:1, w:1.2, h:1.4, sill:.9, type:"window"}];
  const dv = viewDiff(elevationRects(casaH(), [0, 1]), elevationRects(p, [0, 1]));
  near(area2(dv.demoliti), 1.2 * 1.4); assert.equal(dv.costruiti.length, 0);
});

test("prospetto: un muro interno nascosto dalla facciata non compare, anche se demolito", () => {
  const s = casaH(); s.walls.push({id:"i", level:"L0", a:[1, 1.5], b:[3, 1.5], thick:.1});   // parallelo alla facciata, dietro
  const dv = viewDiff(elevationRects(s, [0, 1]), elevationRects(casaH(), [0, 1]));
  assert.equal(dv.demoliti.length, 0); assert.equal(dv.costruiti.length, 0);
});

test("prospetto: porta allargata e finestra alzata", () => {
  const s = casaH(); s.openings = [{wall:"s", t:1, w:.8, h:2.1, sill:0, type:"door"}, {wall:"s", t:3, w:1, h:1.2, sill:1, type:"window"}];
  const p = casaH(); p.openings = [{wall:"s", t:1, w:1, h:2.1, sill:0, type:"door"}, {wall:"s", t:3, w:1, h:1.2, sill:1.2, type:"window"}];
  const dv = viewDiff(elevationRects(s, [0, 1]), elevationRects(p, [0, 1]));
  near(area2(dv.demoliti), 2 * .1 * 2.1 + 1 * .2);   // due strisce della porta + la fascia sopra la finestra (1,20 → 2,40 era 1,00 → 2,20)
  near(area2(dv.costruiti), 1 * .2);                  // davanzale rialzato: la fascia 1,00 → 1,20 si tampona
});

test("sezione: il taglio attraverso il tramezzo demolito è giallo, alto quanto il piano", () => {
  const p = casaH(); p.walls = p.walls.filter(w => w.id !== "t");
  // sezione orizzontale in pianta a y = 1,5, che taglia il tramezzo verticale a x = 2
  const dv = viewDiff(sectionRects(casaH(), "z", 1.5, 1), sectionRects(p, "z", 1.5, 1));
  near(area2(dv.demoliti), .1 * 3); assert.equal(dv.costruiti.length, 0);
});

test("sezione attraverso una porta: il vano non è muro tagliato", () => {
  const s = casaH(); s.openings = [{wall:"t", t:1.5, w:.8, h:2.1, sill:0, type:"door"}];
  const r = sectionRects(s, "z", 1.5, 1).filter(q => q.x0 < -1.9 && q.x1 > -2.1);   // u = −x guardando verso +y
  near(area2(r), .1 * (3 - 2.1));   // resta solo l'architrave sopra la porta
});

test("stato di fatto senza altezze (copie del primo giorno): valori del piano e tipici", () => {
  const s = casaH(); delete s.levels[0].height; s.openings = [{wall:"s", t:1, w:1, type:"window"}];
  const r = elevationRects(s, [0, 1]), hole = 4.3 * 2.7 - area2(r.filter(q => q.y1 <= 2.7 + 1e-9));
  near(hole, 1 * 1.2, 1e-6);   // finestra tipica: davanzale 0,90, altezza 1,20; piano alto 2,70
});

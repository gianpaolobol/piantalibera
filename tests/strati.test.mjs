// [Claude] Prove dei muri a strati e dei retini (shared/strati.js, P7-03).
import { test } from "node:test";
import assert from "node:assert/strict";
import { STRATI_MAT, TIPI_STRATI, genericStrati, orientStrati, normStrati, stratiOf, layerBands, layerPieces, hatchSegments } from "../shared/strati.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const sum = l => l.reduce((s, x) => s + x.t, 0);
const area = q => { let a = 0; for (let i = 0; i < q.length; i++){ const p = q[i], r = q[(i + 1) % q.length]; a += p[0] * r[1] - r[0] * p[1]; } return Math.abs(a) / 2; };

test("le composizioni dei tipi del titolare hanno lo spessore del tipo e materiali noti", () => {
  const T = {t8:.08, t10:.10, t12:.12, p30:.30, e55:.55};
  for (const [id, t] of Object.entries(T)){ near(sum(TIPI_STRATI[id]), t); for (const s of TIPI_STRATI[id]) assert.ok(STRATI_MAT[s.m], s.m); }
  near(TIPI_STRATI.e55.find(s => s.m === "isolante").t, .15);   // cappotto da 15 cm, come deciso l'8/11
});

test("strati generici: intonaco, muratura, intonaco; muri sottili di un solo strato", () => {
  assert.deepEqual(genericStrati(.25).map(s => s.m), ["intonaco", "laterizio", "intonaco"]); near(sum(genericStrati(.25)), .25);
  assert.deepEqual(genericStrati(.05), [{m:"laterizio", t:.05}]);
});

test("orientamento: il primo strato va dal lato del locale", () => {
  assert.equal(orientStrati(TIPI_STRATI.e55, 1)[0].m, "intonaco");
  assert.equal(orientStrati(TIPI_STRATI.e55, -1)[0].m, "isolante");
  assert.equal(orientStrati(TIPI_STRATI.e55, 0)[0].m, "intonaco");
});

test("strati propri accettati solo se la somma è lo spessore (±1 mm) e i valori sono validi", () => {
  assert.ok(normStrati([{m:"ca", t:.2}, {m:"isolante", t:.1}], .3));
  assert.equal(normStrati([{m:"ca", t:.2}], .3), null);
  assert.equal(normStrati([{m:"ca", t:-.1}, {m:"ca", t:.4}], .3), null);
  assert.equal(normStrati([{m:"sconosciuto", t:.3}], .3)[0].m, "laterizio");
  assert.equal(normStrati("x", .3), null);
});

test("strati effettivi: propri, poi del tipo, poi generici", () => {
  assert.equal(stratiOf({thick:.3, strati:[{m:"ca", t:.3}]})[0].m, "ca");
  assert.equal(stratiOf({thick:.55, wtype:"e55"}, -1)[0].m, "isolante");
  assert.equal(stratiOf({thick:.40, wtype:"e55"})[1].m, "laterizio");   // tipo con spessore cambiato a mano: generici
});

test("fasce: dal lato +n verso −n, contigue", () => {
  const b = layerBands(TIPI_STRATI.p30, .3);
  near(b[0].v1, .15); near(b[0].v0, .135); near(b[2].v0, -.15); near(b[1].v1, b[0].v0);
});

test("nodo a T: il tramezzo si ferma contro la faccia del muro esterno, senza sovrapporsi", () => {
  const walls = [{id:"e", level:"L", a:[0, 0], b:[4, 0], thick:.3}, {id:"t", level:"L", a:[2, 0], b:[2, 3], thick:.1}];
  const ps = layerPieces(walls, [], w => genericStrati(w.thick)), tr = ps.filter(p => p.wall === "t");
  const ys = tr.flatMap(p => p.pts.map(q => q[1])); near(Math.min(...ys), .15);   // parte dalla faccia del muro (y = 0,15)
  near(tr.reduce((s, p) => s + area(p.pts), 0), .1 * (3.05 - .15));
  near(ps.filter(p => p.wall === "e").reduce((s, p) => s + area(p.pts), 0), .3 * 4.3);   // il muro esterno è intero
});

test("angolo fra muri uguali: l'angolo va a uno solo; i vani restano vuoti", () => {
  const walls = [{id:"a", level:"L", a:[0, 0], b:[4, 0], thick:.3}, {id:"b", level:"L", a:[4, 0], b:[4, 3], thick:.3}];
  const ps = layerPieces(walls, [{wall:"a", t:2, w:1, type:"door"}], w => [{m:"laterizio", t:w.thick}]);
  const A = ps.filter(p => p.wall === "a").reduce((s, p) => s + area(p.pts), 0), B = ps.filter(p => p.wall === "b").reduce((s, p) => s + area(p.pts), 0);
  near(A, .3 * (4.3 - 1)); near(B, .3 * (3.15 - .15));
});

test("retini: tutti i segmenti dentro il quadrilatero; passo rispettato; isolante a dente di sega", () => {
  const q = [[0, 0], [10, 0], [10, 3], [0, 3]], inside = s => s.every(p => p[0] > -1e-6 && p[0] < 10 + 1e-6 && p[1] > -1e-6 && p[1] < 3 + 1e-6);
  for (const r of ["diag", "diag2", "diagw", "cross", "stone", "grain", "zigzag"]){ const ss = hatchSegments(q, r, 1); assert.ok(ss.length > 0, r); assert.ok(ss.every(inside), r); }
  assert.equal(hatchSegments(q, "none", 1).length, 0);
  const d = hatchSegments(q, "diag", 1), n = d.length; assert.ok(n >= 8 && n <= 10, `${n} linee a 45°`);   // passo perpendicolare: (10 + 3)·cos 45° / 1 ≈ 9,2
  const z = hatchSegments(q, "zigzag", 1); assert.equal(z.length, Math.ceil(10 / 1.5));   // passo = spessore/2 = 1,5
});

test("retini su un quadrilatero ruotato: segmenti dentro anche per muri inclinati", () => {
  const c = Math.cos(.5), s = Math.sin(.5), R = ([x, y]) => [x * c - y * s, x * s + y * c], q = [[0, 0], [5, 0], [5, .3], [0, .3]].map(R);
  const inside = p => { const x = p[0] * c + p[1] * s, y = -p[0] * s + p[1] * c; return x > -1e-6 && x < 5 + 1e-6 && y > -1e-6 && y < .3 + 1e-6; };
  for (const r of ["diag", "cross", "zigzag", "grain"]) assert.ok(hatchSegments(q, r, .05).every(sg => sg.every(inside)), r);
});

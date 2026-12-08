import test from "node:test";
import assert from "node:assert/strict";
import { piantaSVG, coloreLocale, PIANTA_STILI } from "../shared/pianta-colori.js";
import { ROOM_COLORS } from "../shared/catasto.js";
const quad = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const D = { rooms:[{pts:quad(0, 0, 4, 5), name:"Soggiorno", area:20}, {pts:quad(4.3, 0, 6.5, 2.4), name:"Bagno", area:5.28}, {pts:quad(4.3, 2.7, 8, 5), name:"Camera <A>", area:8.51}],
  muri:[quad(-.3, -.3, 8.3, 0), quad(-.3, 5, 8.3, 5.3)], finestre:[[[[1, -.3], [2, -.3]], [[1, 0], [2, 0]]]], porte:[{hinge:[4, 1], open:[3.2, 1], end:[4, 1.8], r:.8}], stipiti:[] };
test("colori per tipo, versioni neutra e in bianco e nero", () => {
  assert.equal(coloreLocale("bagno", "colori"), ROOM_COLORS.bagno);
  assert.equal(coloreLocale("bagno", "bn"), "#ffffff");
  assert.notEqual(coloreLocale("bagno", "neutri"), ROOM_COLORS.bagno);
  assert.deepEqual(Object.keys(PIANTA_STILI), ["colori", "neutri", "bn"]);
});
test("SVG con nomi, superfici in m², totale, legenda e testo protetto", () => {
  const {svg, w, h} = piantaSVG(D, {stile:"colori", pxm:80, titolo:"Casa & Co"});
  assert.ok(w > 600 && h > 400);
  for (const s of ["SOGGIORNO", "20,00 m²", "5,28 m²", "33,79 m²", ROOM_COLORS.soggiorno, "Casa &amp; Co", "CAMERA &lt;A&gt;", "Bagno"]) assert.ok(svg.includes(s), s);
  assert.ok(!svg.includes("<A>"));
  assert.match(svg, /<path d="M[\d.,LMZ ]+" fill="#2b2f36"/);
  const bn = piantaSVG(D, {stile:"bn"}).svg; assert.ok(!bn.includes(ROOM_COLORS.soggiorno)); assert.ok(bn.includes('fill="#000000"'));
});
test("senza geometria: nessun disegno", () => assert.equal(piantaSVG({rooms:[], muri:[]}).svg, ""));

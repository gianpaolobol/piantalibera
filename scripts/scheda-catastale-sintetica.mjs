// Scheda catastale SINTETICA in PDF (A4, scala 1:200) per le prove: nessun dato vero.
// Intestazione e intestatario inventati da coprire, nomi dei locali da tenere, muri pieni con porte e una finestra.
// Uso: node scripts/scheda-catastale-sintetica.mjs [uscita.pdf]   (predefinito: tests/fixtures/scheda-catastale-sintetica.pdf)
import { writeFileSync } from "node:fs";

export function schedaPDF(){
  const k = 1000 / 200 / 25.4 * 72;            // punti PDF per metro a 1:200 (5 mm = 14,17 pt)
  const X0 = 130, Y0 = 640;                      // angolo nord-ovest della casa sul foglio
  const R = (x0, y0, x1, y1) => `${(X0 + x0 * k).toFixed(2)} ${(Y0 - y1 * k).toFixed(2)} ${((x1 - x0) * k).toFixed(2)} ${((y1 - y0) * k).toFixed(2)} re f`;
  const T = (x, y, size, s) => `BT /F1 ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${s.replace(/[()\\]/g, "\\$&")}) Tj ET`;
  const Tm = (x, y, s) => T(X0 + x * k, Y0 - y * k, 7, s);
  const ops = [
    "0.08 g",
    // casa 10×8 m: muri esterni 30 cm, tramezzo 10 cm a x=6 con porta 3–3,8; ingresso a sud 2–3; finestra a nord 4–5,5
    R(0, 0, 4, .3), R(5.5, 0, 10, .3), R(0, 7.7, 2, 8), R(3, 7.7, 10, 8), R(0, .3, .3, 7.7), R(9.7, .3, 10, 7.7), R(5.95, .3, 6.05, 3), R(5.95, 3.8, 6.05, 7.7),
    // vetro della finestra
    R(4, .12, 5.5, .135), R(4, .17, 5.5, .185),
    // nomi dei locali (restano)
    Tm(2.2, 4, "SOGGIORNO"), Tm(7.3, 4, "LETTO"),
    // cornice e intestazione della scheda (da coprire)
    "0.5 w 30 30 535 782 re S", "30 740 m 565 740 l S",
    T(40, 795, 11, "Agenzia delle Entrate - Catasto dei Fabbricati"), T(40, 780, 9, "Planimetria di u.i.u. in Comune di Bologna"),
    T(40, 766, 9, "Via Inventata 99 - Foglio 12 Particella 345 Sub. 7"), T(40, 752, 9, "Intestatario: PROVA MARIO  PRVMRA80A01A944X"),
    T(400, 766, 9, "Scala 1:200"), T(40, 60, 8, "Compilata da: Geom. Esempio - Iscritto all'albo dei Geometri n. 0000"),
    T(40, 46, 8, "Protocollo n. BO0000000 del 01/01/2000"),
  ];
  const content = ops.join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n"; const off = [];
  objs.forEach((o, i) => { off.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

if (import.meta.url === `file://${process.argv[1]}`){
  const out = process.argv[2] || new URL("../tests/fixtures/scheda-catastale-sintetica.pdf", import.meta.url).pathname;
  writeFileSync(out, schedaPDF()); console.log("scritto", out);
}

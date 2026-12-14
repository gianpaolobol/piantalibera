// [Claude] Muri a strati e retini dei materiali (P7-03 e P7-01, docs/obiettivo-plan7.md).
// Funzioni pure: le usa l'editor (incorporate da scripts/build-editor.mjs) e le provano i test (tests/strati.test.mjs).
// Strati di un muro: [{m, t}] dal lato +n (normale a sinistra dell'asse a→b, come wallFrame) al lato −n; la somma è lo spessore.
import { wallSolidRects, rectsMinus } from "./comparativa.js";

/* materiali degli strati; retino = disegno nelle tavole (convenzioni d'uso comune, non una norma) */
export const STRATI_MAT = {
  intonaco:   {nome:"Intonaco", breve:"Intonaco", retino:"none", fill:"#e4e4e4"},
  laterizio:  {nome:"Laterizio (blocchi, muratura)", breve:"Laterizio", retino:"diag", fill:"#ffffff"},
  forato:     {nome:"Laterizio forato (tramezzi)", breve:"Forato", retino:"diag", fill:"#ffffff"},
  mattone:    {nome:"Mattone pieno", breve:"Mattone pieno", retino:"diag2", fill:"#ffffff"},
  ca:         {nome:"Calcestruzzo armato", breve:"C. armato", retino:"cross", fill:"#ffffff"},
  cls:        {nome:"Calcestruzzo", breve:"Calcestruzzo", retino:"diagw", fill:"#ffffff"},
  isolante:   {nome:"Isolante (EPS, lana minerale, fibra)", breve:"Isolante", retino:"zigzag", fill:"#ffffff"},
  cartongesso:{nome:"Cartongesso", breve:"Cartongesso", retino:"none", fill:"#cfcfcf"},
  legno:      {nome:"Legno", breve:"Legno", retino:"grain", fill:"#ffffff"},
  pietra:     {nome:"Pietra", breve:"Pietra", retino:"stone", fill:"#ffffff"},
  aria:       {nome:"Intercapedine d'aria", breve:"Aria", retino:"none", fill:"#ffffff"},
};

/* composizioni predefinite dei tipi di muro del titolare (editor-src/054-muri.js), dall'interno verso l'esterno */
export const TIPI_STRATI = {
  t8:  [{m:"intonaco", t:.015}, {m:"forato", t:.05}, {m:"intonaco", t:.015}],
  t10: [{m:"intonaco", t:.015}, {m:"forato", t:.07}, {m:"intonaco", t:.015}],
  t12: [{m:"intonaco", t:.015}, {m:"forato", t:.09}, {m:"intonaco", t:.015}],
  p30: [{m:"intonaco", t:.015}, {m:"laterizio", t:.27}, {m:"intonaco", t:.015}],
  e55: [{m:"intonaco", t:.015}, {m:"laterizio", t:.385}, {m:"isolante", t:.15}],
};
const r4 = v => Math.round(v * 1e4) / 1e4;
/* strati di un muro senza composizione propria: intonaco, muratura, intonaco */
export function genericStrati(t){ return t < .06 ? [{m:"laterizio", t:r4(t)}] : [{m:"intonaco", t:.015}, {m:"laterizio", t:r4(t - .03)}, {m:"intonaco", t:.015}]; }
/* composizione «dall'interno» orientata sul muro: side = +1 locale sul lato +n, −1 sul lato −n, 0 nessuno */
export function orientStrati(list, side){ const l = list.map(s => ({...s})); return side < 0 ? l.reverse() : l; }
/* strati validi (materiali noti, spessori positivi, somma uguale allo spessore entro 1 mm) oppure null */
export function normStrati(list, thick){
  if (!Array.isArray(list) || !list.length || list.length > 12) return null;
  const l = list.map(s => ({m:STRATI_MAT[s?.m] ? s.m : "laterizio", t:r4(+s?.t)})); if (l.some(s => !(s.t > 0))) return null;
  return Math.abs(l.reduce((a, s) => a + s.t, 0) - thick) <= .001 ? l : null;
}
/* strati effettivi di un muro: i suoi, se coerenti con lo spessore; altrimenti quelli del tipo (orientati); altrimenti generici */
export function stratiOf(w, side = 0){
  const own = normStrati(w.strati, w.thick); if (own) return own;
  const ty = TIPI_STRATI[w.wtype]; if (ty && Math.abs(ty.reduce((a, s) => a + s.t, 0) - w.thick) <= .001) return orientStrati(ty, side);
  return genericStrati(w.thick);
}
/* fasce degli strati nel sistema del muro: v da +spessore/2 (lato +n) a −spessore/2 */
export function layerBands(strati, thick){
  let top = thick / 2; return strati.map(s => { const b = {m:s.m, v0:top - s.t, v1:top}; top -= s.t; return b; });
}

/* pezzi di muro da disegnare con gli strati: ai nodi passa il muro più spesso (a parità, il primo),
   gli altri si fermano contro la sua faccia; i vani di porte e finestre restano vuoti.
   Restituisce [{wall, m, pts:[4 punti in pianta]}] con pts nell'ordine (u0,v0) (u1,v0) (u1,v1) (u0,v1). */
export function layerPieces(walls, openings, stratiFor){
  const full = walls.map(w => wallSolidRects(w, [])[0]), out = [];
  walls.forEach((w, i) => {
    const stronger = full.filter((r, j) => j !== i && r && (walls[j].thick > w.thick + 1e-6 || (Math.abs(walls[j].thick - w.thick) <= 1e-6 && j < i)));
    const pieces = rectsMinus(wallSolidRects(w, openings), stronger, .002), bands = layerBands(stratiFor(w), w.thick);
    for (const p of pieces) for (const b of bands){ const v0 = Math.max(p.v0, b.v0), v1 = Math.min(p.v1, b.v1); if (v1 - v0 < 1e-4) continue;
      const P = (s, t) => [p.o[0] + p.u[0] * s + p.n[0] * t, p.o[1] + p.u[1] * s + p.n[1] * t];
      out.push({wall:w.id, m:b.m, pts:[P(p.u0, v0), P(p.u1, v0), P(p.u1, v1), P(p.u0, v1)]}); }
  });
  return out;
}

/* segmento p + λd (λ ∈ [l0, l1]) ritagliato su un poligono convesso; null se fuori */
function clipConvex(p, d, poly, l0 = -1e9, l1 = 1e9){
  let area = 0; for (let i = 0; i < poly.length; i++){ const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area >= 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++){
    const a = poly[i], b = poly[(i + 1) % poly.length], nx = -(b[1] - a[1]) * sg, ny = (b[0] - a[0]) * sg;   // normale verso l'interno
    const num = (p[0] - a[0]) * nx + (p[1] - a[1]) * ny, den = d[0] * nx + d[1] * ny;
    if (Math.abs(den) < 1e-12){ if (num < 0) return null; continue; }
    const l = -num / den; if (den > 0) l0 = Math.max(l0, l); else l1 = Math.min(l1, l);
    if (l0 > l1) return null;
  }
  return [[p[0] + d[0] * l0, p[1] + d[1] * l0], [p[0] + d[0] * l1, p[1] + d[1] * l1]];
}
function parallelLines(q, ang, sp){
  const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]], cs = q.map(p => p[0] * n[0] + p[1] * n[1]), out = [];
  for (let c = Math.ceil(Math.min(...cs) / sp) * sp; c <= Math.max(...cs); c += sp){ const s = clipConvex([n[0] * c, n[1] * c], d, q); if (s && Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) > 1e-6) out.push(s); }
  return out;
}
/* segmenti del retino dentro il quadrilatero q (convesso, ordinato come layerPieces) con passo sp, nelle stesse unità di q.
   Le linee inclinate sono ancorate a multipli di sp: pezzi vicini dello stesso materiale si raccordano. */
export function hatchSegments(q, retino, sp){
  const Q = Math.PI / 4;
  switch (retino){
    case "diag": return parallelLines(q, -Q, sp);
    case "diag2": return parallelLines(q, -Q, sp * .6);
    case "diagw": return parallelLines(q, -Q, sp * 1.8);
    case "cross": return [...parallelLines(q, -Q, sp), ...parallelLines(q, Q, sp)];
    case "stone": return [...parallelLines(q, -Q, sp * 2.2), ...parallelLines(q, Q, sp * 3.1)];
    case "grain": case "zigzag": {
      const u = [q[1][0] - q[0][0], q[1][1] - q[0][1]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1]], Lu = Math.hypot(...u), Lv = Math.hypot(...v); if (Lu < 1e-9 || Lv < 1e-9) return [];
      const P = (s, t) => [q[0][0] + u[0] * s / Lu + v[0] * t / Lv, q[0][1] + u[1] * s / Lu + v[1] * t / Lv], out = [];
      if (retino === "grain"){ const n = Math.max(1, Math.round(Lv / sp)); for (let k = 1; k < n + 1; k++){ const t = Lv * k / (n + 1); out.push([P(0, t), P(Lu, t)]); } return out; }
      // isolante: dente di sega attraverso lo spessore, con il passo uguale allo spessore
      const step = Math.max(Lv, sp) / 2, lo = Lv * .1, hi = Lv * .9; let s = 0, up = false;
      while (s < Lu - 1e-9){ const s1 = Math.min(Lu, s + step), f = (s1 - s) / step, t0 = up ? hi : lo, t1 = up ? lo + (hi - lo) * (1 - f) : lo + (hi - lo) * f; out.push([P(s, t0), P(s1, t1)]); s = s1; up = !up; }
      return out;
    }
    default: return [];
  }
}

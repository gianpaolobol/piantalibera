// [Claude] Comparativa stato di fatto → progetto («gialli e rossi», P7-01, docs/obiettivo-plan7.md).
// Funzioni pure, senza Three.js né stato dell'editor: le usa l'editor (incorporate senza «export»
// da scripts/build-editor.mjs) e le provano i test (tests/comparativa.test.mjs).
// Coordinate in metri, pianta con y verso il basso; muro = {id, level, a, b, thick}, apertura = {wall, t, w, type}.
//
// Come funziona: in pianta ogni muro è un rettangolo nel proprio sistema (u lungo l'asse, v lungo lo spessore),
// allungato di mezzo spessore ai due capi come nel disegno dell'editor, e interrotto dai vani di porte e finestre.
// Demolito = parti piene dello stato di fatto che nel progetto non sono più piene; costruito = il contrario.
// La differenza fra rettangoli è esatta per muri paralleli o perpendicolari fra loro (quasi tutti); un muro
// inclinato rispetto a un altro non lo «copre» (limite noto, vedi docs/editor.md).

const SIN_TOL = Math.sin(0.5 * Math.PI / 180);   // muri paralleli o perpendicolari entro mezzo grado
export const CMP_MIN = 0.015;                     // pezzi più stretti di 1,5 cm: arrotondamenti, non lavori

function frameOf(w){ const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], len = Math.hypot(dx, dy) || 1e-9, u = [dx / len, dy / len]; return {len, u, n:[-u[1], u[0]]}; }

/* rettangoli pieni di un muro in pianta: [{level, o, u, n, u0, u1, v0, v1, wall}] */
export function wallSolidRects(w, openings){
  const f = frameOf(w), ext = w.thick / 2;
  const cuts = (openings || []).filter(o => o.wall === w.id).map(o => [Math.max(.02, o.t - o.w / 2), Math.min(f.len - .02, o.t + o.w / 2)]).filter(c => c[1] > c[0]).sort((p, q) => p[0] - q[0]);
  const out = [], mk = (u0, u1) => { if (u1 - u0 > 1e-6) out.push({level:w.level, o:w.a, u:f.u, n:f.n, u0, u1, v0:-ext, v1:ext, wall:w.id}); };
  let cur = -ext; for (const [s0, s1] of cuts){ if (s0 > cur) mk(cur, s0); cur = Math.max(cur, s1); }
  mk(cur, f.len + ext);
  return out;
}

/* angoli di un rettangolo in coordinate di pianta */
export function rectCorners(r){
  const P = (s, t) => [r.o[0] + r.u[0] * s + r.n[0] * t, r.o[1] + r.u[1] * s + r.n[1] * t];
  return [P(r.u0, r.v0), P(r.u1, r.v0), P(r.u1, r.v1), P(r.u0, r.v1)];
}

/* b espresso nel sistema di a (esatto se paralleli o perpendicolari); null se inclinati fra loro */
function inFrameOf(a, b){
  const cr = Math.abs(a.u[0] * b.u[1] - a.u[1] * b.u[0]), dt = Math.abs(a.u[0] * b.u[0] + a.u[1] * b.u[1]);
  if (cr > SIN_TOL && dt > SIN_TOL) return null;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of rectCorners(b)){ const dx = p[0] - a.o[0], dy = p[1] - a.o[1], s = dx * a.u[0] + dy * a.u[1], t = dx * a.n[0] + dy * a.n[1];
    u0 = Math.min(u0, s); u1 = Math.max(u1, s); v0 = Math.min(v0, t); v1 = Math.max(v1, t); }
  return {u0, u1, v0, v1};
}

/* rettangolo p (sistema locale) meno q: fino a 4 pezzi */
function subtract(p, q){
  if (q.u0 >= p.u1 || q.u1 <= p.u0 || q.v0 >= p.v1 || q.v1 <= p.v0) return [p];
  const out = [], U0 = Math.max(p.u0, q.u0), U1 = Math.min(p.u1, q.u1);
  if (q.u0 > p.u0) out.push({...p, u1:q.u0});
  if (q.u1 < p.u1) out.push({...p, u0:q.u1});
  if (q.v0 > p.v0) out.push({...p, u0:U0, u1:U1, v1:q.v0});
  if (q.v1 < p.v1) out.push({...p, u0:U0, u1:U1, v0:q.v1});
  return out;
}

/* parti di A non coperte da B (stesso piano), senza i pezzi più stretti di CMP_MIN */
export function rectsMinus(A, B, min = CMP_MIN){
  const out = [];
  for (const a of A){
    let pieces = [{...a}];
    for (const b of B){ if (b.level !== a.level) continue;
      const q = inFrameOf(a, b); if (!q) continue;
      pieces = pieces.flatMap(p => subtract(p, q)); if (!pieces.length) break; }
    for (const p of pieces) if (p.u1 - p.u0 >= min && p.v1 - p.v0 >= min) out.push(p);
  }
  return out;
}

/* piani dello stato di fatto riportati sui piani del progetto: stesso id, altrimenti stessa quota (±5 cm) */
export function levelMap(oldLevels, newLevels){
  const m = new Map();
  for (const L of oldLevels || []){ const same = (newLevels || []).find(N => N.id === L.id) || (newLevels || []).find(N => Math.abs((N.elev || 0) - (L.elev || 0)) <= .05); m.set(L.id, same ? same.id : null); }
  return m;
}

/* confronto completo. sdf, prog = {levels, walls, openings}. Restituisce per piano i rettangoli demoliti e costruiti
   e le superfici in pianta (m²). I muri dello stato di fatto su un piano che nel progetto non c'è più vanno in «demoliti»
   con il loro piano originale (levelLost: true). */
export function comparativa(sdf, prog){
  const lm = levelMap(sdf.levels, prog.levels);
  const oldR = (sdf.walls || []).flatMap(w => wallSolidRects(w, sdf.openings).map(r => { const to = lm.get(w.level); return to ? {...r, level:to} : {...r, levelLost:true}; }));
  const newR = (prog.walls || []).flatMap(w => wallSolidRects(w, prog.openings));
  const dem = rectsMinus(oldR, newR), cos = rectsMinus(newR, oldR);
  const area = rs => rs.reduce((s, r) => s + (r.u1 - r.u0) * (r.v1 - r.v0), 0);
  const per = {};
  for (const [k, rs] of [["demoliti", dem], ["costruiti", cos]]) for (const r of rs){ const L = r.level; (per[L] = per[L] || {demoliti:[], costruiti:[]})[k].push(r); }
  for (const L of Object.keys(per)) Object.assign(per[L], {areaDem:area(per[L].demoliti), areaNew:area(per[L].costruiti)});
  return {perLevel:per, demoliti:dem, costruiti:cos, areaDem:area(dem), areaNew:area(cos)};
}

/* copia dello stato di fatto da conservare nel progetto: solo ciò che serve al confronto */
export function sdfSnapshot(p, date){
  const r3 = v => Math.round(v * 1000) / 1000;
  return {date, levels:p.levels.map(L => ({id:L.id, name:L.name, elev:L.elev})),
    walls:p.walls.map(w => ({id:w.id, level:w.level, a:[r3(w.a[0]), r3(w.a[1])], b:[r3(w.b[0]), r3(w.b[1])], thick:r3(w.thick)})),
    openings:p.openings.map(o => ({wall:o.wall, t:r3(o.t), w:r3(o.w), type:o.type}))};
}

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
  return {date, levels:p.levels.map(L => ({id:L.id, name:L.name, elev:L.elev, height:L.height})),
    walls:p.walls.map(w => ({id:w.id, level:w.level, a:[r3(w.a[0]), r3(w.a[1])], b:[r3(w.b[0]), r3(w.b[1])], thick:r3(w.thick), ...(w.height > 0 ? {height:r3(w.height)} : {})})),
    openings:p.openings.map(o => ({wall:o.wall, t:r3(o.t), w:r3(o.w), type:o.type, sill:r3(o.sill || 0), h:r3(o.h || 0)}))};
}

/* ---------- prospetti e sezioni (rettangoli nel piano della vista: u in orizzontale, y in quota) ----------
   La vista guarda lungo d = [dx, dz] in pianta (come projectTris in editor-src/050-tavole.js, con z = y della pianta):
   u = −dz·x + dx·y, profondità = dx·x + dz·y (più piccola = più vicina a chi guarda). */
const lvlOf = (st, id) => (st.levels || []).find(L => L.id === id) || {elev:0, height:2.7};
function wallH(st, w){ const L = lvlOf(st, w.level); return {e:L.elev || 0, h:w.height > 0 ? w.height : (L.height > 0 ? L.height : 2.7)}; }
const opH = o => ({sill:o.sill != null ? o.sill : (o.type === "door" ? 0 : .9), h:o.h > 0 ? o.h : (o.type === "door" ? 2.1 : 1.2)});

/* rettangolo meno rettangolo, in {x0, x1, y0, y1} */
function sub2(p, q){
  if (q.x0 >= p.x1 || q.x1 <= p.x0 || q.y0 >= p.y1 || q.y1 <= p.y0) return [p];
  const out = [], X0 = Math.max(p.x0, q.x0), X1 = Math.min(p.x1, q.x1);
  if (q.x0 > p.x0) out.push({...p, x1:q.x0}); if (q.x1 < p.x1) out.push({...p, x0:q.x1});
  if (q.y0 > p.y0) out.push({...p, x0:X0, x1:X1, y1:q.y0}); if (q.y1 < p.y1) out.push({...p, x0:X0, x1:X1, y0:q.y1});
  return out;
}
export function rects2Minus(A, B, min = CMP_MIN){
  const out = [];
  for (const a of A){ let ps = [{...a}]; for (const b of B){ ps = ps.flatMap(p => sub2(p, b)); if (!ps.length) break; }
    for (const p of ps) if (p.x1 - p.x0 >= min && p.y1 - p.y0 >= min) out.push(p); }
  return out;
}

/* parti di muro viste nel prospetto che guarda lungo d: solo i muri paralleli al piano della vista,
   meno ciò che è coperto da muri più vicini; i vani (porte e finestre) sono buchi */
export function elevationRects(st, d){
  const [dx, dz] = d, U = p => -dz * p[0] + dx * p[1], D = p => dx * p[0] + dz * p[1], items = [];
  for (const w of st.walls || []){
    const f = frameOf(w); if (Math.abs(f.u[0] * dx + f.u[1] * dz) > SIN_TOL) continue;
    const ext = w.thick / 2, {e, h} = wallH(st, w), A = [w.a[0] - f.u[0] * ext, w.a[1] - f.u[1] * ext], B = [w.b[0] + f.u[0] * ext, w.b[1] + f.u[1] * ext];
    const full = {x0:Math.min(U(A), U(B)), x1:Math.max(U(A), U(B)), y0:e, y1:e + h};
    const holes = (st.openings || []).filter(o => o.wall === w.id).map(o => { const {sill, h:oh} = opH(o), p0 = [w.a[0] + f.u[0] * (o.t - o.w / 2), w.a[1] + f.u[1] * (o.t - o.w / 2)], p1 = [w.a[0] + f.u[0] * (o.t + o.w / 2), w.a[1] + f.u[1] * (o.t + o.w / 2)];
      return {x0:Math.min(U(p0), U(p1)), x1:Math.max(U(p0), U(p1)), y0:e + sill, y1:Math.min(e + h, e + sill + oh)}; });
    items.push({full, solid:rects2Minus([full], holes, 0), depth:D([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]) - ext});
  }
  const out = [];
  for (const it of items){ const front = items.filter(o => o !== it && o.depth < it.depth - .05).map(o => o.full); out.push(...rects2Minus(it.solid, front, 0)); }
  return out;
}

/* parti di muro tagliate dalla sezione: piano x = pos (axis "x") o y = pos (axis "z") della pianta, vista verso dir */
export function sectionRects(st, axis, pos, dir){
  const out = [];
  for (const w of st.walls || []){
    const f = frameOf(w), ext = w.thick / 2, {e, h} = wallH(st, w);
    // retta di taglio: P(λ) = (pos, λ) oppure (λ, pos); intervallo di λ dentro un rettangolo del muro (s ∈ [s0, s1], t ∈ [−ext, ext])
    const P = l => axis === "x" ? [pos, l] : [l, pos], dP = axis === "x" ? [0, 1] : [1, 0];
    const clip = (s0, s1) => { let lo = -Infinity, hi = Infinity; const p0 = P(0), rel = [p0[0] - w.a[0], p0[1] - w.a[1]];
      for (const [ax, a0, a1] of [[f.u, s0, s1], [f.n, -ext, ext]]){ const c = rel[0] * ax[0] + rel[1] * ax[1], k = dP[0] * ax[0] + dP[1] * ax[1];
        if (Math.abs(k) < 1e-9){ if (c < a0 || c > a1) return null; continue; }
        let l0 = (a0 - c) / k, l1 = (a1 - c) / k; if (l0 > l1) [l0, l1] = [l1, l0]; lo = Math.max(lo, l0); hi = Math.min(hi, l1); }
      return hi - lo > 1e-6 ? [lo, hi] : null; };
    const toU = ([l0, l1]) => { const u0 = axis === "x" ? dir * l0 : -dir * l0, u1 = axis === "x" ? dir * l1 : -dir * l1; return [Math.min(u0, u1), Math.max(u0, u1)]; };
    const span = clip(-ext, f.len + ext); if (!span) continue; const [x0, x1] = toU(span);
    const holes = (st.openings || []).filter(o => o.wall === w.id).map(o => { const sp = clip(o.t - o.w / 2, o.t + o.w / 2); if (!sp) return null; const [a, b] = toU(sp), {sill, h:oh} = opH(o); return {x0:a, x1:b, y0:e + sill, y1:Math.min(e + h, e + sill + oh)}; }).filter(Boolean);
    out.push(...rects2Minus([{x0, x1, y0:e, y1:e + h}], holes, 0));
  }
  return out;
}

/* demolito e costruito in una vista: rettangoli {x0, x1, y0, y1} */
export function viewDiff(oldR, newR){ return {demoliti:rects2Minus(oldR, newR), costruiti:rects2Minus(newR, oldR)}; }

/* ============================================================
   Relazione tecnica integrata (RTI) — bozza dal fascicolo dell'immobile, sullo schema condiviso dal Consiglio
   Notarile di Bologna con Ordine degli Architetti, Ordine degli Ingegneri e Collegio dei Geometri (protocollo del
   12/7/2017): A. Attestazione di conformità catastale; B. Relazione urbanistica edilizia (I titoli dichiarati,
   II accesso agli atti con A titoli, B agibilità, C note, D corrispondenza) e nota sulle verifiche non eseguite.
   Il software prepara la bozza: le dichiarazioni le rende e le firma il tecnico.
   Funzioni pure: editor, test.
   ============================================================ */
import { FASC_IMPIANTI, fascStato } from "./fascicolo.js";

const rS = (v, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const rData = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? "")) ? String(d).split("-").reverse().join("/") : "";
const rNum = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("it-IT", {minimumFractionDigits:d, maximumFractionDigits:d});
const RTI_BLANK = "________";
const rV = (v, w = RTI_BLANK) => rS(v) || w;

/* ---------- tolleranze costruttive (art. 34-bis D.P.R. 380/2001, testo dopo il D.L. 69/2024 conv. L. 105/2024) ----------
   Comma 1: 2% delle misure del titolo. Comma 1-bis (interventi realizzati entro il 24/05/2024): 2% oltre 500 m², 3% tra 300 e 500,
   4% tra 100 e 300, 5% sotto 100, 6% sotto 60. Comma 1-ter: superficie utile = sola superficie assentita dal titolo che ha abilitato
   la realizzazione, senza frazionamenti successivi. Qui si calcola solo la SOGLIA NUMERICA: l'applicabilità giuridica (immobili tutelati,
   tolleranze esecutive dei commi 2 e 2-bis, disciplina regionale: in Emilia-Romagna art. 19-bis L.R. 23/2004 come modificato dalla
   L.R. 5/2025) resta una valutazione del tecnico. */
export const RTI_DATA_SALVACASA = "2024-05-24";
/** Percentuale del comma 1-bis per la superficie utile assentita; null se la superficie non è un numero positivo.
 *  Confini: 500 → 3% (2% solo «superiore ai 500»); 100 → 4% (5% solo «inferiore ai 100»); 60 → 5% (6% solo «inferiore ai 60»);
 *  300 è in entrambe le fasce «tra 300 e 500» e «tra 100 e 300»: si prende la più restrittiva (3%) e si segnala. */
export function rtiTolleranza(superficieAssentita, entro24maggio2024 = null){
  if (entro24maggio2024 === false) return 2;
  const s = +superficieAssentita; if (!(s > 0) || !isFinite(s)) return null;
  if (entro24maggio2024 !== true) return null;
  return s > 500 ? 2 : s >= 300 ? 3 : s >= 100 ? 4 : s >= 60 ? 5 : 6;
}
/** Soglia numerica con i casi aperti: perc solo se data e superficie assentita sono note; altrimenti l'intervallo possibile. */
export function rtiSoglia(superficieAssentita, entro24maggio2024 = null){
  const s = +superficieAssentita, suOk = s > 0 && isFinite(s), entro = entro24maggio2024 === true ? true : entro24maggio2024 === false ? false : null;
  const p1bis = suOk ? rtiTolleranza(s, true) : null, cand = entro === false ? [2] : entro === true ? (suOk ? [p1bis] : [2, 3, 4, 5, 6]) : (suOk ? [2, p1bis] : [2, 3, 4, 5, 6]);
  const min = Math.min(...cand), max = Math.max(...cand), motivi = [];
  if (entro === null) motivi.push("data di realizzazione degli interventi non indicata (prima o dopo il 24/05/2024)");
  if (entro !== false && !suOk) motivi.push("superficie utile assentita dal titolo non indicata (art. 34-bis, comma 1-ter)");
  return {perc:min === max ? min : null, min, max, superficieAssentita:suOk ? s : null, entro24maggio2024:entro, comma:entro === false ? "1" : entro === true ? "1-bis" : null,
    confine300:suOk && s === 300 && entro !== false, motivi};
}
/** Esito numerico di uno scostamento percentuale: true entro la soglia, false oltre, null se dipende da dati mancanti. */
export function rtiValuta(perc, soglia){ if (perc == null || !isFinite(perc)) return null; const a = Math.abs(perc) - 1e-9;
  return a <= soglia.min ? true : a > soglia.max ? false : null; }
export const RTI_ESITO = {true:"entro la soglia numerica", false:"oltre la soglia numerica", null:"da valutare dal tecnico"};
/** Etichetta unica per Word, PDF e DXF: «D3 Muro …: oltre la soglia numerica». */
export const rtiEtichetta = (d, i) => `D${i + 1} ${d.titolo}: ${RTI_ESITO[d.tolleranza]}`;

/* ---------- geometria ---------- */
const rtiN = v => typeof v === "number" && isFinite(v), rtiFin = p => Array.isArray(p) && p.length >= 2 && rtiN(p[0]) && rtiN(p[1]);
const rtiAreaS = pts => { if (!pts.length) return 0; const [ox, oy] = pts[0]; let a = 0; for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length]; a += (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy); } return a / 2; };   // origine locale: precisione anche in coordinate Gauss-Boaga
const rtiArea = pts => Math.abs(rtiAreaS(pts));
const rtiC = pts0 => { const [ox, oy] = pts0[0], pts = pts0.map(p => [p[0] - ox, p[1] - oy]); let a = 0, x = 0, y = 0; for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
  return Math.abs(a) < 1e-12 ? [ox + pts.reduce((s, p) => s + p[0], 0) / pts.length, oy + pts.reduce((s, p) => s + p[1], 0) / pts.length] : [ox + x / (3 * a), oy + y / (3 * a)]; };
const rtiDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rtiCross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Poligono semplice valido: almeno 3 vertici finiti, area non nulla, lati che non si intersecano. */
export function rtiPoligonoValido(pts){
  if (!Array.isArray(pts) || pts.length < 3 || !pts.every(rtiFin) || rtiArea(pts) < 1e-6) return false;
  const n = pts.length, inter = (a, b, c, d) => { const d1 = rtiCross(c, d, a), d2 = rtiCross(c, d, b), d3 = rtiCross(a, b, c), d4 = rtiCross(a, b, d); return ((d1 > 1e-12 && d2 < -1e-12) || (d1 < -1e-12 && d2 > 1e-12)) && ((d3 > 1e-12 && d4 < -1e-12) || (d3 < -1e-12 && d4 > 1e-12)); };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++){ if (j === i + 1 || (i === 0 && j === n - 1)) continue; if (inter(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false; }
  const scala = Math.max(1, ...pts.flatMap(p => [Math.abs(p[0] - pts[0][0]), Math.abs(p[1] - pts[0][1])])), eps = 1e-9 * scala;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++){ if (i === k || (i + 1) % n === k) continue; const a = pts[i], b = pts[(i + 1) % n], p = pts[k];   // vertice che tocca un altro lato: due figure unite in un punto
    if (rtiDSeg(p, {a, b}) <= eps) return false; }
  return true;
}
/** Triangolazione per orecchie di un poligono semplice (anche concavo). */
function rtiTriangoli(pts){
  let P = rtiAreaS(pts) > 0 ? pts.slice() : pts.slice().reverse(); const T = []; let guard = 0;
  P = P.filter((p, i) => rtiDist(p, P[(i + 1) % P.length]) > 1e-12);
  while (P.length > 3 && guard++ < 10000){ let fatto = false;
    for (let i = 0; i < P.length; i++){ const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length];
      if (rtiCross(a, b, c) <= 1e-12) continue;
      if (P.some(p => p !== a && p !== b && p !== c && rtiCross(a, b, p) >= -1e-12 && rtiCross(b, c, p) >= -1e-12 && rtiCross(c, a, p) >= -1e-12)) continue;
      T.push([a, b, c]); P.splice(i, 1); fatto = true; break; }
    if (!fatto) break; }
  if (P.length === 3) T.push(P); return T;
}
/** Area esatta di intersezione di due triangoli antiorari (Sutherland–Hodgman su ritaglio convesso). */
function rtiInterTri(A, B){ let out = A.slice();
  for (let i = 0; i < 3 && out.length; i++){ const c = B[i], d = B[(i + 1) % 3], inp = out; out = [];
    for (let k = 0; k < inp.length; k++){ const p = inp[k], q = inp[(k + 1) % inp.length], dp = rtiCross(c, d, p), dq = rtiCross(c, d, q);
      if (dp >= 0) out.push(p); if ((dp >= 0) !== (dq >= 0)){ const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } }
  return out.length >= 3 ? rtiArea(out) : 0; }
/** Area esatta dell'intersezione di due poligoni semplici (somma sulle coppie di triangoli). */
export function rtiAreaIntersezione(A0, B0){ const [ox, oy] = A0[0], L = p => [p[0] - ox, p[1] - oy], A = A0.map(L), B = B0.map(L), ta = rtiTriangoli(A), tb = rtiTriangoli(B); let s = 0; for (const a of ta) for (const b of tb) s += rtiInterTri(a, b); return s; }

/** Stato (pianta di un piano) in forma semplice: muri, aperture con centro e larghezza, locali. */
export function rtiStato(P, levelId){
  P = P && typeof P === "object" ? P : {}; const arr = v => Array.isArray(v) ? v : [];
  const L = levelId || arr(P.levels)[0]?.id, walls = arr(P.walls).filter(w => w && Array.isArray(w.a) && Array.isArray(w.b) && (!L || w.level === L));
  const byId = Object.fromEntries(walls.map(w => [w.id, w]));
  const tutte = arr(P.openings).filter(o => o && (!L || !o.level || o.level === L)), openings = tutte.filter(o => byId[o.wall]).map(o => { const w = byId[o.wall], len = rtiDist(w.a, w.b) || 1, t = (o.t ?? len / 2) / len;
    return {c:[w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t], w:+o.w || 0, tipo:o.type === "window" ? "finestra" : "porta", muro:o.wall}; });
  return {walls:walls.map(w => ({id:w.id, a:[...w.a], b:[...w.b], s:+w.thick || .1})), openings, rooms:arr(P.rooms).filter(r => r && (!L || r.level === L)).map(r => ({nome:r.name || "Locale", pts:arr(r.pts).map(p => Array.isArray(p) ? [...p] : p)})),
    scartate:tutte.filter(o => !byId[o.wall] && arr(P.walls).every(w => w?.id !== o.wall)).length};
}
/** Elementi validi dello stato e avvisi sugli scartati. */
function rtiValida(st, nome){
  const avvisi = [], s = st && typeof st === "object" ? st : {}, arr = v => Array.isArray(v) ? v : [];
  for (const k of ["walls", "openings", "rooms"]) if (s[k] != null && !Array.isArray(s[k])) avvisi.push(`${nome}: elenco «${k}» non valido, ignorato`);
  const walls = [], openings = [], rooms = [];
  for (const w of arr(s.walls)){ const sp = typeof w?.s === "number" ? w.s : NaN;
    if (w && rtiFin(w.a) && rtiFin(w.b) && rtiDist(w.a, w.b) > .01 && sp > 0 && isFinite(sp)) walls.push({...w, a:[w.a[0], w.a[1]], b:[w.b[0], w.b[1]], s:sp}); else avvisi.push(`${nome}: muro con geometria non valida escluso`); }
  for (const o of arr(s.openings)){ if (o && rtiFin(o.c) && rtiN(o.w) && o.w > 0) openings.push({...o, c:[o.c[0], o.c[1]]}); else avvisi.push(`${nome}: apertura con geometria non valida esclusa`); }
  for (const r of arr(s.rooms)){ if (r && rtiPoligonoValido(r.pts)) rooms.push({...r, pts:r.pts.map(p => [p[0], p[1]])}); else avvisi.push(`${nome}: locale «${(r && r.nome) || "?"}» con contorno non valido escluso`); }
  if (s.scartate > 0) avvisi.push(`${nome}: apertura su muro inesistente esclusa (${s.scartate})`);
  return {stato:{walls, openings, rooms}, avvisi, esclusi:avvisi.length > 0, vuoto:!walls.length && !rooms.length};
}
function rtiTrasf(st, f){ return {walls:st.walls.map(w => ({...w, a:f(w.a), b:f(w.b)})), openings:st.openings.map(o => ({...o, c:f(o.c)})), rooms:st.rooms.map(r => ({...r, pts:r.pts.map(f)}))}; }
const rtiZero = v => Math.abs(v) < 1e-12 ? 0 : v;
/** Trasformazione rigida: rotazione (gradi, qualsiasi angolo, senza arrotondare seno e coseno) attorno a (cx, cy), poi spostamento. */
const rtiRigida = ({rot = 0, dx = 0, dy = 0, cx = 0, cy = 0}) => { const a = rot * Math.PI / 180, c = rtiZero(Math.cos(a)), sn = rtiZero(Math.sin(a));
  return p => { const x = p[0] - cx, y = p[1] - cy; return [cx + dx + x * c - y * sn, cy + dy + x * sn + y * c]; }; };
function rtiBari(st, soloLocali = false){ const pts = st.walls.length && !soloLocali ? st.walls.flatMap(w => [w.a, w.b]) : st.rooms.flatMap(r => r.pts); if (!pts.length) return [0, 0];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
const rtiDSeg = (p, w) => { const vx = w.b[0] - w.a[0], vy = w.b[1] - w.a[1], l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * vx + (p[1] - w.a[1]) * vy) / l2)); return Math.hypot(p[0] - w.a[0] - vx * t, p[1] - w.a[1] - vy * t); };
const rtiRif = st => st.walls.length ? st : {walls:st.rooms.flatMap(r => r.pts.map((p, i) => ({a:p, b:r.pts[(i + 1) % r.pts.length], s:0})))};   // senza muri: i lati dei locali
function rtiScost(A0, B0){ // media simmetrica delle distanze dei punti medi dei muri dal muro più vicino dell'altro stato
  const A = A0.walls.length && B0.walls.length ? A0 : rtiRif(A0), B = A0.walls.length && B0.walls.length ? B0 : rtiRif(B0);
  if (!A.walls.length || !B.walls.length) return Infinity;
  const m = (X, Y) => X.walls.reduce((s, w) => s + Math.min(...Y.walls.map(v => rtiDSeg([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], v))), 0) / X.walls.length;
  // le aperture distinguono le rotazioni di un contorno simmetrico (scarto limitato a 1 m per apertura)
  const o = (X, Y) => X.openings?.length && Y.openings?.length ? X.openings.reduce((s, a) => s + Math.min(1, ...Y.openings.map(b => rtiDist(a.c, b.c))), 0) / X.openings.length : 0;
  return (m(A, B) + m(B, A)) / 2 + (o(A0, B0) + o(B0, A0)) / 4; }
/** Allineamento con punti omologhi (almeno 2 coppie {leg, ril}): rototraslazione ai minimi quadrati, residui per punto. */
export function rtiAllineaPunti(leg, punti){
  const P = (Array.isArray(punti) ? punti : []).filter(q => rtiFin(q?.leg) && rtiFin(q?.ril)); if (P.length < 2) return null;
  const span = Math.max(...P.flatMap(a => P.map(b => rtiDist(a.leg, b.leg)))); if (span < .1) return null;   // punti coincidenti: rotazione indeterminata
  const cl = [0, 1].map(k => P.reduce((s, q) => s + q.leg[k], 0) / P.length), cr = [0, 1].map(k => P.reduce((s, q) => s + q.ril[k], 0) / P.length);
  let sc = 0, ss = 0; for (const q of P){ const lx = q.leg[0] - cl[0], ly = q.leg[1] - cl[1], rx = q.ril[0] - cr[0], ry = q.ril[1] - cr[1]; sc += lx * rx + ly * ry; ss += lx * ry - ly * rx; }
  const rot = Math.atan2(ss, sc) * 180 / Math.PI, par = {rot, dx:cr[0] - cl[0], dy:cr[1] - cl[1], cx:cl[0], cy:cl[1]}, f = rtiRigida(par);
  const residui = P.map(q => rtiDist(f(q.leg), q.ril));
  return {...par, stato:rtiTrasf(leg, f), metodo:"punti", residui, residuoMedio:residui.reduce((s, r) => s + r, 0) / residui.length, residuoMax:Math.max(...residui), ambiguo:false};
}
/** Allineamento automatico: centro del riquadro dei muri e rotazioni a 90°; segnala l'ambiguità se due soluzioni si equivalgono. */
export function rtiAllinea(leg, ril){
  const id = rtiScost(leg, ril); if (id < .05) return {stato:leg, rot:0, dx:0, dy:0, cx:0, cy:0, metodo:"automatico", residuoMedio:id, ambiguo:false};
  const loc = !leg.walls.length || !ril.walls.length, cl = rtiBari(leg, loc), cr = rtiBari(ril, loc), prove = [{s:id, stato:leg, rot:0, dx:0, dy:0, cx:0, cy:0}];
  for (const rot of [0, 90, 180, 270]){ const par = {rot, dx:cr[0] - cl[0], dy:cr[1] - cl[1], cx:cl[0], cy:cl[1]}, st = rtiTrasf(leg, rtiRigida(par)); prove.push({...par, s:rtiScost(st, ril), stato:st}); }
  prove.sort((a, b) => a.s - b.s); const marg = x => Math.max(.05, x * .15);
  // disegni già nello stesso sistema: si preferisce non spostarli se lo scarto è comparabile con quello della soluzione migliore
  let best = prove[0]; if (best !== prove.find(p => p.cx === 0 && p.dx === 0 && p.rot === 0) && isFinite(id) && id < 1 && id - best.s < marg(best.s)) best = prove.find(p => p.cx === 0 && p.dx === 0 && p.rot === 0);
  const sec = prove.find(p => p.rot !== best.rot);   // ambiguità: una rotazione diversa quasi altrettanto buona
  const stessoSistema = best.cx === 0 && best.dx === 0 && best.rot === 0 && id < .3;   // disegni già sovrapposti: nessuna ambiguità di rotazione
  return {...best, metodo:"automatico", residuoMedio:best.s, ambiguo:!isFinite(best.s) || (!stessoSistema && !!sec && sec.s - best.s < marg(best.s))};
}
/** Allineamento dato (stesso di un altro piano della tavola, o manuale): rotazione in gradi qualsiasi, spostamento dx/dy. */
export function rtiAllineaDato(leg, {rot = 0, dx = 0, dy = 0, cx = 0, cy = 0} = {}){
  const par = {rot:+rot || 0, dx:+dx || 0, dy:+dy || 0, cx:+cx || 0, cy:+cy || 0}; return {stato:rtiTrasf(leg, rtiRigida(par)), ...par, metodo:"dato", ambiguo:false}; }

/* ---------- confronto tra stato legittimo e rilievo ----------
   opt: superficieAssentita (m², dal titolo), entro24maggio2024 (true | false | null = non nota), allinea {rot, dx, dy, cx, cy},
   punti [{leg:[x, y], ril:[x, y]}, ...]. Non attesta nulla: l'esito numerico va valutato e dichiarato dal tecnico. */
export function rtiConfronto(legittimo, rilievo, opt){
  opt = opt && typeof opt === "object" ? opt : {};
  const vl = rtiValida(legittimo, "Stato legittimo"), vr = rtiValida(rilievo, "Rilievo"), avvisi = [...vl.avvisi, ...vr.avvisi];
  const soglia = rtiSoglia(opt.superficieAssentita, opt.entro24maggio2024 ?? null), base = {soglia, tolleranzaPerc:soglia.perc, entro24maggio2024:soglia.entro24maggio2024, superficieAssentita:soglia.superficieAssentita};
  if (vl.vuoto || vr.vuoto){
    avvisi.push(`Confronto non eseguito: ${vl.vuoto ? "lo stato legittimo" : "il rilievo"} non ha muri né locali validi.`);
    return {...base, esito:"indeterminato", avvisi, superficieUtile:0, superficieTitolo:0, allineamento:null, legittimo:vl.stato, rilievo:vr.stato, difformita:[], entroSoglia:null};
  }
  let al = null;
  if (opt.punti){ al = rtiAllineaPunti(vl.stato, opt.punti); if (!al) avvisi.push("Punti omologhi insufficienti (ne servono almeno 2, distinti): allineamento automatico.");
    else if (al.residuoMax > .1) avvisi.push(`Punti omologhi poco coerenti: scarto massimo ${rNum(al.residuoMax)} m; verificare i punti.`); }
  if (!al) al = opt.allinea ? rtiAllineaDato(vl.stato, opt.allinea) : rtiAllinea(vl.stato, vr.stato);
  if (al.ambiguo) avvisi.push("Allineamento automatico ambiguo: indicare punti omologhi o l'allineamento a mano.");
  const leg = al.stato, ril = vr.stato, val = p => rtiValuta(p, soglia), out = [];
  const muri = !!leg.walls.length === !!ril.walls.length;   // muri e aperture si confrontano solo se ci sono in entrambi gli stati
  if (!muri) avvisi.push(`Muri e aperture non confrontati: ${leg.walls.length ? "il rilievo" : "lo stato legittimo"} non ha muri.`);
  const locali = !!leg.rooms.length === !!ril.rooms.length;
  if (!locali) avvisi.push(`Locali non confrontati: ${leg.rooms.length ? "il rilievo" : "lo stato legittimo"} non ha locali.`);
  const su = ril.rooms.reduce((s, r) => s + rtiArea(r.pts), 0), suLeg = leg.rooms.reduce((s, r) => s + rtiArea(r.pts), 0);
  // locali: quota di sovrapposizione esatta (intersezione di poligoni)
  const meglio = (A, lista) => { let bi = -1, bu = 0; const aA = rtiArea(A.pts);
    lista.forEach((B, i) => { const x = rtiAreaIntersezione(A.pts, B.pts), u = x / (aA + rtiArea(B.pts) - x); if (x / aA > .5 && u > bu){ bu = u; bi = i; } }); return bi; };
  const RL = locali ? leg.rooms : [], RR = locali ? ril.rooms : [];
  const legSu = RL.map(A => meglio(A, RR)), rilSu = RR.map(B => meglio(B, RL)), fatte = new Set();
  RL.forEach((A, i) => { if (legSu[i] < 0) out.push({tipo:"locale_assente", titolo:`Locale «${A.nome}» del titolo non presente nel rilievo`, mq:rtiArea(A.pts), tolleranza:false, geo:{c:rtiC(A.pts)}}); });
  RR.forEach((B, j) => { if (rilSu[j] < 0 && !legSu.includes(j)) out.push({tipo:"locale_nuovo", titolo:`Locale «${B.nome}» non presente negli elaborati del titolo`, mq:rtiArea(B.pts), tolleranza:false, geo:{c:rtiC(B.pts)}}); });
  RR.forEach((B, j) => { const da = RL.filter((_, i) => legSu[i] === j); if (da.length > 1){ fatte.add(j); const s0 = da.reduce((s, A) => s + rtiArea(A.pts), 0);
    out.push({tipo:"locali_accorpati", titolo:`Locali ${da.map(A => "«" + A.nome + "»").join(", ")} del titolo accorpati in «${B.nome}» (${rNum(rtiArea(B.pts))} m² contro ${rNum(s0)} m²)`, tolleranza:false, geo:{c:rtiC(B.pts)}}); } });
  RL.forEach((A, i) => { const in_ = RR.filter((_, j) => rilSu[j] === i); if (in_.length > 1){ in_.forEach(B => fatte.add(ril.rooms.indexOf(B)));
    out.push({tipo:"locale_diviso", titolo:`Locale «${A.nome}» del titolo diviso in ${in_.map(B => "«" + B.nome + "»").join(", ")}`, tolleranza:false, geo:{c:rtiC(A.pts)}}); } });
  RL.forEach((A, i) => { const j = legSu[i]; if (j < 0 || fatte.has(j) || rilSu[j] !== i) return; const B = ril.rooms[j], a = rtiArea(A.pts), b = rtiArea(B.pts), d = a ? (b - a) / a * 100 : 0;
    if (Math.abs(b - a) >= Math.min(.05, a * .005) && Math.abs(b - a) >= 1e-4) out.push({tipo:"superficie", titolo:`${B.nome}: superficie ${rNum(b)} m² rilevata contro ${rNum(a)} m² del titolo (${d > 0 ? "+" : ""}${rNum(d, 1)}%)`, mq:b - a, perc:d, tolleranza:val(d), geo:{c:rtiC(B.pts)}}); });
  // muri: copertura lungo l'asse da parte dei muri paralleli e allineati dell'altro stato (una parete divisa in più tratti non è una differenza)
  const len = w => rtiDist(w.a, w.b), dir = w => { const l = len(w); return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; };
  const W_L = muri ? leg.walls : [], W_R = muri ? ril.walls : [];
  const copertura = (w, lista) => { const u = dir(w), L = len(w), n = [-u[1], u[0]], iv = []; let sw = 0, so = 0;
    for (const v of lista){ const uv = dir(v); if (Math.abs(u[0] * uv[1] - u[1] * uv[0]) > .05) continue;
      // stesso asse, oppure asse spostato di metà della differenza di spessore (una faccia mantenuta): un muro traslato non copre
      const off = p => (p[0] - w.a[0]) * n[0] + (p[1] - w.a[1]) * n[1]; if (Math.max(Math.abs(off(v.a)), Math.abs(off(v.b))) > Math.abs(w.s - v.s) / 2 + .03) continue;
      const t = p => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], t0 = Math.max(0, Math.min(t(v.a), t(v.b))), t1 = Math.min(L, Math.max(t(v.a), t(v.b)));
      if (t1 - t0 > 1e-6){ iv.push([t0, t1]); sw += v.s * (t1 - t0); so += t1 - t0; } }
    iv.sort((a, b) => a[0] - b[0]); const un = []; for (const x of iv){ if (un.length && x[0] <= un.at(-1)[1] + 1e-6) un.at(-1)[1] = Math.max(un.at(-1)[1], x[1]); else un.push([...x]); }
    const coperto = un.reduce((s, x) => s + x[1] - x[0], 0), buchi = []; let c = 0; for (const x of un){ if (x[0] > c) buchi.push([c, x[0]]); c = x[1]; } if (c < L) buchi.push([c, L]);
    return {coperto, buchi, spessore:so ? sw / so : null}; };
  // a un estremo, un tratto scoperto non più lungo di metà spessore dei muri che vi si innestano è solo il diverso modo di disegnare l'incrocio
  // l'incrocio deve trovarsi nello stesso punto anche nell'altro stato (entro 3 cm), altrimenti il tratto è una differenza vera
  // muro trasversale dell'altro stato il cui asse passa per l'estremo (entro 3 cm) e il cui tratto vi arriva entro metà spessore: stesso incrocio disegnato al filo o all'asse
  const dRetta = (p, v) => { const u = dir(v); return Math.abs((p[0] - v.a[0]) * u[1] - (p[1] - v.a[1]) * u[0]); };
  const giunto = (p, w, altri) => Math.max(0, ...altri.filter(v => Math.abs(dir(v)[0] * dir(w)[1] - dir(v)[1] * dir(w)[0]) > .5 && dRetta(p, v) <= .03 && rtiDSeg(p, v) <= w.s / 2 + .05).map(v => v.s / 2));
  const pt = (w, t) => { const u = dir(w); return [w.a[0] + u[0] * t, w.a[1] + u[1] * t]; };
  const spostati = new Set();
  const esamina = (w, altri, legit) => { const L = len(w), c = copertura(w, altri);
    if (!legit && spostati.has(w)) return;
    if (c.coperto < Math.max(.3, .1 * L)){
      if (legit){ // muro traslato: parallelo, entro 60 cm, sovrapposto per almeno metà lunghezza
        const u = dir(w), n = [-u[1], u[0]], cand = altri.filter(v => !spostati.has(v) && Math.abs(u[0] * dir(v)[1] - u[1] * dir(v)[0]) <= .05 && copertura(v, W_L).coperto < Math.max(.3, .1 * len(v))).map(v => {   // solo muri del rilievo che altrimenti sarebbero nuovi
          const off = (((v.a[0] + v.b[0]) / 2 - w.a[0]) * n[0] + ((v.a[1] + v.b[1]) / 2 - w.a[1]) * n[1]), t = p => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1];
          const ov = Math.min(L, Math.max(t(v.a), t(v.b))) - Math.max(0, Math.min(t(v.a), t(v.b))); return {v, off, ov}; }).filter(x => Math.abs(x.off) <= .6 && x.ov >= .5 * Math.min(L, len(x.v))).sort((a, b) => Math.abs(a.off) - Math.abs(b.off));
        if (cand.length){ const {v, off} = cand[0]; spostati.add(v); out.push({tipo:"muro_spostato", titolo:`Muro di ${rNum(L)} m spostato di ${rNum(Math.abs(off))} m rispetto agli elaborati del titolo`, spostamento:Math.abs(off), tolleranza:null, geo:{a:v.a, b:v.b}}); return; } }
      if (L > .3) out.push({tipo:legit ? "muro_demolito" : "muro_nuovo", titolo:legit ? `Muro del titolo non presente nel rilievo (${rNum(L)} m, spessore ${rNum(w.s * 100, 0)} cm)` : `Muro rilevato non presente negli elaborati del titolo (${rNum(L)} m, spessore ${rNum(w.s * 100, 0)} cm)`, ml:L, tolleranza:false, geo:{a:w.a, b:w.b}}); return; }
    // estremo scoperto: incrocio nello stesso punto se il muro trasversale passa per l'estremo (disegno al filo interno) o per il punto dove finisce la copertura (al filo esterno)
    const veri = c.buchi.filter(([t0, t1]) => { const lb = t1 - t0, g = t0 < 1e-6 ? Math.max(giunto(w.a, w, altri), giunto(pt(w, t1), w, altri)) : t1 > L - 1e-6 ? Math.max(giunto(w.b, w, altri), giunto(pt(w, t0), w, altri)) : 0; return lb > Math.max(.03, g + .02); });
    if (veri.length){ const manca = veri.reduce((s, [t0, t1]) => s + t1 - t0, 0), perc = (legit ? -manca : manca) / (legit ? L : L - manca) * 100, [t0, t1] = veri.reduce((m, x) => x[1] - x[0] > m[1] - m[0] ? x : m);
      out.push({tipo:legit ? "muro_accorciato" : "muro_allungato", titolo:legit ? `Muro del titolo di ${rNum(L)} m: nel rilievo ${rNum(L - manca)} m (tratto non presente ${rNum(manca)} m, ${rNum(perc, 1)}%)` : `Muro rilevato di ${rNum(L)} m: negli elaborati del titolo ${rNum(L - manca)} m (tratto in più ${rNum(manca)} m, +${rNum(perc, 1)}%)`,
        ml:manca, perc, tolleranza:val(perc), geo:{a:pt(w, t0), b:pt(w, t1)}}); }
    if (legit && c.spessore != null && Math.abs(c.spessore - w.s) >= .015){ const perc = (c.spessore - w.s) / w.s * 100;
      out.push({tipo:"muro_spessore", titolo:`Muro di ${rNum(L)} m: spessore ${rNum(c.spessore * 100, 0)} cm rilevato contro ${rNum(w.s * 100, 0)} cm del titolo (${perc > 0 ? "+" : ""}${rNum(perc, 1)}%)`, perc, tolleranza:val(perc), geo:{a:w.a, b:w.b}}); } };
  for (const w of W_L) esamina(w, W_R, true);
  for (const v of W_R) esamina(v, W_L, false);
  // aperture: abbinate per vicinanza (entro 1 m); tipo, posizione e larghezza confrontati sempre
  const nome = t => t === "finestra" ? "Finestra" : "Porta", coppie = [];
  const O_L = muri ? leg.openings : [], O_R = muri ? ril.openings : [];
  for (const [i, o] of O_L.entries()) for (const [j, q] of O_R.entries()){ const d = rtiDist(o.c, q.c); if (d < 1) coppie.push([d, i, j]); }
  coppie.sort((a, b) => a[0] - b[0]); const usL = new Set(), usR = new Set();
  for (const [d, i, j] of coppie){ if (usL.has(i) || usR.has(j)) continue; usL.add(i); usR.add(j); const o = O_L[i], q = O_R[j];
    if (o.tipo !== q.tipo) out.push({tipo:"apertura_tipo", titolo:`${nome(o.tipo)} del titolo (larghezza ${rNum(o.w)} m) trasformata in ${q.tipo} nel rilievo (larghezza ${rNum(q.w)} m)`, tolleranza:false, geo:{c:q.c}});
    if (d >= .03) out.push({tipo:"apertura_spostata", titolo:`${nome(q.tipo)}: posizione spostata di ${rNum(d)} m rispetto agli elaborati del titolo`, spostamento:d, tolleranza:null, geo:{c:q.c}});
    const p = o.w ? (q.w - o.w) / o.w * 100 : 0;
    if (Math.abs(q.w - o.w) >= .02) out.push({tipo:"apertura_misura", titolo:`${nome(q.tipo)}: larghezza ${rNum(q.w)} m rilevata contro ${rNum(o.w)} m del titolo (${p > 0 ? "+" : ""}${rNum(p, 1)}%)`, perc:p, tolleranza:val(p), geo:{c:q.c}}); }
  O_L.forEach((o, i) => { if (!usL.has(i)) out.push({tipo:"apertura_chiusa", titolo:`${nome(o.tipo)} del titolo (larghezza ${rNum(o.w)} m) non presente nel rilievo`, tolleranza:false, geo:{c:o.c}}); });
  O_R.forEach((q, j) => { if (!usR.has(j)) out.push({tipo:"apertura_nuova", titolo:`${nome(q.tipo)} rilevata (larghezza ${rNum(q.w)} m) non presente negli elaborati del titolo`, tolleranza:false, geo:{c:q.c}}); });
  // parziale: elementi esclusi o parti non confrontate; allora nessun esito complessivo, nemmeno «oltre soglia»
  const parziale = vl.esclusi || vr.esclusi || !muri || !locali;
  const entroSoglia = al.ambiguo || parziale ? null : out.some(d => d.tolleranza === false) ? false : out.some(d => d.tolleranza === null) ? null : true;
  return {...base, esito:al.ambiguo ? "indeterminato" : parziale ? "parziale" : "eseguito", avvisi, superficieUtile:su, superficieTitolo:suLeg,
    allineamento:{metodo:al.metodo, rot:al.rot, dx:al.dx || 0, dy:al.dy || 0, cx:al.cx || 0, cy:al.cy || 0, residuoMedio:al.residuoMedio ?? null, residuoMax:al.residuoMax ?? null, residui:al.residui || null, ambiguo:!!al.ambiguo},
    legittimo:leg, rilievo:ril, difformita:out, entroSoglia};
}

/* ---------- documento: blocchi neutri (titoli, paragrafi, voci, firme) per Word, PDF e testo ---------- */
const RTI_CONDONI = [["47/1985", "1985-03-01", "1987-12-31"], ["724/1994", "1994-12-01", "1996-12-31"], ["326/2003", "2003-10-01", "2004-12-31"]];
const rtiCondono = d => { const m = /\b(47|724|326)\s*\/\s*(?:19|20)?(?:85|94|03)\b/.exec(d.oggetto || ""); if (m) return {47:"47/1985", 724:"724/1994", 326:"326/2003"}[m[1]];
  return d.data ? (RTI_CONDONI.find(([, a, b]) => d.data >= a && d.data <= b) || [""])[0] : ""; };
const rtiEstremi = d => [d.numero && "n. " + d.numero, d.data && "del " + rData(d.data), d.ente, d.oggetto && d.fonte !== "rti" ? d.oggetto : ""].filter(Boolean).join(", ");

const RTI_AGIB = {abitabilita:"certificato di abitabilità/agibilità", conformita:"certificato di conformità edilizia e agibilità", sca:"segnalazione certificata per l'agibilità (SCA)", scea:"segnalazione certificata di conformità edilizia e di agibilità (SCEA)"};
/** Raggruppa i titoli del fascicolo come nello schema: anteriori e successivi al 1/9/1967, condoni per legge, sanatorie. */
export function rtiTitoli(documenti){
  const P = (documenti || []).filter(d => d.tipo === "pratica"), pre = [], post = [], condoni = [], sanatorie = [], altriSan = [];
  for (const d of P){
    if (d.titolo === "condono") condoni.push({legge:rtiCondono(d) || "Altro", testo:rtiEstremi(d)});
    else if (d.titolo === "sanatoria") (/accertamento|art\.?\s*(?:3[67]|17)\b/i.test(d.oggetto || "") ? sanatorie : altriSan).push({testo:rtiEstremi(d)});
    else if (d.data && d.data < "1967-09-01") pre.push({voce:d.titolo === "licenza" ? "Licenza edilizia" : "Altri titoli Autorizzativi", testo:rtiEstremi(d)});
    else post.push({voce:{pdc:"Permesso di costruire", variante:"Varianti", concessione:"Concessione Edilizia", licenza:"Licenza edilizia", autorizzazione:"Autorizzazione Edilizia", dia:"DIA", scia:"SCIA", cil:"CIL", cila:"CILA"}[d.titolo] || "Altri", testo:rtiEstremi(d)});
  }
  return {pre, post, condoni, sanatorie, altriSan};
}

export const RTI_VERIFICHE = [["vincoli", "ricade / non ricade nell'area con campitura nella carta dei Vincoli del Comune"], ["dlgs42", "è stato / non è stato riconosciuto di interesse storico artistico e/o sottoposto a tutela paesaggistica ai sensi del D.lgs. 42/2004"],
  ["convenzione", "è oggetto / non è oggetto di convenzione urbanistica"], ["peep", "è oggetto / non è oggetto di convenzioni di attuazione di P.E.E.P. o di edilizia convenzionata"], ["custode", "è classificato / non è classificato come alloggio del custode al servizio dell'attività"],
  ["tognoli", "è soggetto / non è soggetto ai vincoli di cui alla Legge Tognoli"], ["paesaggistica", "verifica della presenza di autorizzazioni paesaggistiche"], ["sismica", "ricerca di deposito / autorizzazione sismica"],
  ["vvf", "presenza di eventuali pratiche per VVFF / AUSL / emissioni in atmosfera"], ["impianti", "verifica di progetti impianti e relative dichiarazioni di conformità"], ["scarico", "autorizzazione allo scarico"],
  ["cdu", "destinazione urbanistica da Certificato di Destinazione Urbanistica"]];

/** Note C del confronto, con la stessa numerazione e le stesse etichette della tavola PDF e del DXF. */
export function rtiNoteConfronto(conf){
  const s = conf.soglia || rtiSoglia(conf.superficieAssentita, conf.entro24maggio2024), n = [];
  if (conf.esito === "indeterminato" && !conf.allineamento){ n.push("Confronto automatico tra gli elaborati del titolo e il rilievo non eseguito: " + (conf.avvisi || []).join(" ")); return n; }
  const soglia = s.perc != null ? `${s.perc}% (art. 34-bis, comma ${s.comma}, D.P.R. 380/2001${s.superficieAssentita ? `, superficie utile assentita ${rNum(s.superficieAssentita)} m²` : ""})`
    : `non determinata, tra ${s.min}% e ${s.max}%: ${s.motivi.join("; ")}`;
  n.push(`Confronto automatico tra gli elaborati del titolo e il rilievo (allineamento ${conf.allineamento.metodo}${conf.allineamento.residuoMedio != null ? `, scarto medio ${rNum(conf.allineamento.residuoMedio)} m` : ""}): soglia numerica di tolleranza ${soglia}. La soglia è solo numerica: l'applicabilità delle tolleranze costruttive ed esecutive (art. 34-bis, commi 1, 1-bis, 2 e 2-bis; immobili tutelati; disciplina regionale, in Emilia-Romagna art. 19-bis L.R. 23/2004) è valutata dal tecnico.`);
  if (s.confine300) n.push("Superficie assentita di 300 m²: valore compreso in entrambe le fasce del comma 1-bis; applicata la soglia più restrittiva (3%).");
  for (const a of conf.avvisi || []) n.push("Avviso: " + a);
  conf.difformita.forEach((d, i) => n.push(rtiEtichetta(d, i) + "."));
  if (!conf.difformita.length) n.push("Il confronto automatico non ha rilevato differenze.");
  return n;
}
/** Bozza della RTI come elenco di blocchi: {t:"titolo"|"sezione"|"sotto"|"p"|"voce"|"nota"|"firma"|"avviso", testo, liv?}. */
export function rtiDocumento(d){
  const t = d.tecnico || {}, c = d.committente || {}, im = d.immobile || {}, ca = d.catasto || {}, f = d.fascicolo || {documenti:[]}, B = [];
  const add = (tt, testo, x = {}) => B.push({t:tt, testo, ...x});
  const scelta = (v, si, no) => v === true ? si : v === false ? no : `${si} / ${no}`;
  const immobileRiga = `sito in località ${rV(im.localita)}, Comune ${rV(im.comune)}, Provincia ${rV(im.provincia)}, via ${rV(im.via)}, civico ${rV(im.civico, "____")}, censito al Catasto dei Fabbricati del Comune di ${rV(im.catComune || im.comune)}, foglio ${rV(im.foglio)}, particella ${rV(im.particella)}, subalterno ${rV(im.sub)}`;
  add("avviso", "BOZZA preparata con Pianta Libera dai dati del fascicolo dell'immobile: da verificare, completare e firmare a cura del tecnico incaricato. Schema: relazione tecnica integrata condivisa da Consiglio Notarile di Bologna, Ordine degli Architetti, Ordine degli Ingegneri e Collegio dei Geometri e G.L. di Bologna (protocollo d'intesa del 12/7/2017).");
  add("titolo", "RELAZIONE TECNICA INTEGRATA");
  // A
  add("sezione", "A. ATTESTAZIONE DI CONFORMITÀ CATASTALE");
  add("p", `Io sottoscritto ${rV(t.titolo, "(Arch., Geom., Ing.)")} ${rV(t.nome)}, nato a ${rV(t.natoA)}, il ${rData(t.natoIl) || RTI_BLANK}, domicilio professionale ${rV(t.domicilio)}, tel/cell ${rV(t.tel)}, pec ${rV(t.pec)}, iscritto all'Albo dei ${rV(t.albo)} della Provincia di ${rV(t.provAlbo)}, al n. ${rV(t.numero)},`);
  add("p", c.testo ? `incaricato da: ${rS(c.testo, 1000)},`   // più committenti: testo libero
    : `incaricato da: Sig. ${rV(c.nome)}, nato a ${rV(c.natoA)}, il ${rData(c.natoIl) || RTI_BLANK}, residente in ${rV(c.residenza)}, C.F. / P.iva ${rV(c.cf)}, in qualità di ${rV(c.qualita, "(Proprietario / Promissario acquirente / altro)")},`);
  add("p", `in relazione all'immobile ${immobileRiga}${im.confini ? ", confinante con " + rS(im.confini) : ""},`);
  add("sotto", "IDENTIFICAZIONE CATASTALE");
  add("voce", `1. Dati catastali completi dell'immobile, rilevati dal Catasto dei Fabbricati di ${rV(im.catComune || im.comune)} (all. A): Sezione ${rV(im.sezione, "—")}, foglio ${rV(im.foglio)}, particella ${rV(im.particella)}, subalterno ${rV(im.sub)}, categoria ${rV(ca.categoria)}, classe ${rV(ca.classe)}, consistenza ${rV(ca.consistenza)} (con riferimento alle planimetrie).`);
  add("voce", `2. Descrizione dell'immobile, come verificato da sopralluogo eseguito in data ${rData(d.sopralluogo) || RTI_BLANK} (all. B):${d.descrizione ? " " + rS(d.descrizione, 3000) : ""}`);
  add("p", `Quanto sopra rilevato dai documenti in atti al Catasto dei Fabbricati di ${rV(im.catComune || im.comune)}, planimetria depositata il ${rData(ca.depositata) || RTI_BLANK}, al prot. n. ${rV(ca.protocollo)}${ca.estratta ? ` / estratta in copia il ${rData(ca.estratta)}` : ""} (ultima planimetria in atti a detta data, allegata alla presente relazione), e da verifica eseguita in loco, alla data della presente:`);
  add("sotto", "DICHIARO");
  add("p", `ai sensi dell'articolo 29, comma 1 bis, della Legge 52/85, come modificata ed integrata dal decreto legge 31 maggio 2010, n. 78, che i sopra riportati dati catastali e la sopra indicata (o allegata) planimetria catastale ${scelta(ca.conforme, "sono conformi", "non sono conformi")} allo stato di fatto, sulla base delle disposizioni vigenti in materia catastale.`);
  add("sotto", "NOTE E OSSERVAZIONI");
  add("p", rS(ca.note, 4000) || (ca.conforme === false ? "Ragioni della non conformità: " + RTI_BLANK : "—"));
  add("nota", "Qualora le planimetrie catastali depositate in atti, in conformità alle norme catastali vigenti al momento del deposito ed attuali, non siano corrispondenti allo stato di fatto, in ragione di modifiche da non presentare al catasto, descrivere le difformità rilevate rispetto allo stato di fatto.");
  add("firma", `Luogo e data: ${rV(d.luogo)}, ${rData(d.data) || RTI_BLANK}`);
  // B
  add("sezione", "B. RELAZIONE URBANISTICA EDILIZIA");
  add("p", `In relazione all'immobile ${immobileRiga}, sopra identificato,`);
  add("sotto", "DICHIARO CHE");
  const dich = rtiTitoli(d.titoliDichiarati || []), atti = rtiTitoli(f.documenti), gruppi = (g, lab) => {
    add("voce", "1. Provvedimenti anteriori al 1° settembre 1967", {liv:1}); for (const x of g.pre) add("voce", `${x.voce}: ${x.testo}`, {liv:2}); if (!g.pre.length) add("voce", "nessuno " + lab, {liv:2});
    add("voce", "2. Provvedimenti edilizi successivi al 1° settembre 1967", {liv:1}); for (const x of g.post) add("voce", `${x.voce}: ${x.testo}`, {liv:2}); if (!g.post.length) add("voce", "nessuno " + lab, {liv:2});
    add("voce", "3. Condoni edilizi", {liv:1}); for (const x of g.condoni) add("voce", `${x.legge === "Altro" ? "Altro" : "Legge " + x.legge}: ${x.testo}`, {liv:2}); if (!g.condoni.length) add("voce", "nessuno " + lab, {liv:2});
    add("voce", "4. Sanatoria edilizia", {liv:1}); for (const x of g.sanatorie) add("voce", x.testo, {liv:2}); if (!g.sanatorie.length) add("voce", "nessuna " + lab.replace(/o$/, "a"), {liv:2});
    add("voce", "5. Altri tipi di sanatoria edilizia", {liv:1}); for (const x of g.altriSan) add("voce", x.testo, {liv:2}); if (!g.altriSan.length) add("voce", "nessuna " + lab.replace(/o$/, "a"), {liv:2}); };
  if ((d.titoliDichiarati || []).length){ add("voce", "I. Per dichiarazione del Proprietario l'immobile risulta edificato in forza di:"); gruppi(dich, "dichiarato"); }   // senza titoli dichiarati la sezione si omette
  const enti = d.enti || {};
  add("voce", `II. È stato inoltre eseguito accesso agli atti depositati presso: ${[["comune", "Comune"], ["provincia", "Provincia"], ["soprintendenza", "Soprintendenza"], ["comunita", "Comunità Montana"], ["parco", "Ente Parco"], ["altro", "Altro"]].filter(([k]) => enti[k]).map(([k, n]) => `${n} ${k === "altro" ? "" : "di "}${rS(enti[k])}`).join("; ") || RTI_BLANK}.`);
  add("p", "In relazione all'immobile sopra identificato, presso gli enti sopraindicati sono stati individuati i seguenti atti:");
  add("sotto", "A. TITOLI EDILIZI");
  gruppi(atti, "individuato");
  add("voce", `6. Altri provvedimenti in corso: ${rS(d.inCorso) || "nessuno"}`, {liv:1});
  const st = fascStato(f, d.data || undefined), ag = (f.documenti || []).filter(x => x.tipo === "agibilita").at(-1);
  add("sotto", "B. AGIBILITÀ / ABITABILITÀ");
  if (d.agibTesto) add("p", rS(d.agibTesto, 2000)); else add("p", ag ? `In relazione all'immobile di cui alla presente relazione risulta rilasciato ${RTI_AGIB[ag.titolo] || "certificato di agibilità/abitabilità"}${ag.numero ? " n. " + ag.numero : ""}${ag.data ? " del " + rData(ag.data) : ""}${d.agibAllegato ? ", che si allega sotto la lettera " + rS(d.agibAllegato, 10) : ""}.`
    : "In relazione all'immobile di cui alla presente relazione non risulta rilasciato certificato di agibilità/abitabilità.");
  if (st.agibilita.stato === "da_verificare") add("p", st.agibilita.testo);
  add("sotto", "C. NOTE E OSSERVAZIONI");
  const note = [];
  if (d.accessoData) note.push(`Accesso agli uffici eseguito in data ${rData(d.accessoData)}.`);
  const conf = d.confronto;
  if (conf){ for (const n of rtiNoteConfronto(conf)) note.push(n); }
  if (d.note) note.push(...String(d.note).split(/\n+/).map(x => rS(x, 4000)).filter(Boolean));
  note.push(st.ape.testo);
  for (const i of st.impianti) note.push(`Impianto ${FASC_IMPIANTI[i.impianto].toLowerCase()}: ${i.doc === "DiCo" ? "dichiarazione di conformità" : "dichiarazione di rispondenza"} del ${rData(i.data)}.`);
  for (const a of st.avvisi) note.push(a);
  for (const n of note) add("voce", n);
  add("nota", "Spazio dedicato alle osservazioni, note di dettaglio e a tutte le evidenze rilevate dal tecnico incaricato, inclusa l'indicazione della data di accesso agli uffici, gli ulteriori elementi a richiesta del notaio, dei vincoli, delle difformità non essenziali. Agibilità: dichiarare eventuale deposito, attestazione, dichiarazione sul silenzio assenso.");
  add("sotto", "D. CORRISPONDENZA");
  const corr = d.corrispondente === true || d.corrispondente === false ? d.corrispondente : null;   // solo la scelta esplicita del tecnico: mai dedotta dal confronto automatico
  if (corr === null) add("avviso", "Corrispondenza agli elaborati NON ATTESTATA: la dichiarazione spetta al tecnico, che deve sceglierla esplicitamente; l'esito del confronto automatico non la sostituisce.");
  add("p", `L'immobile nello stato di fatto accertato dallo scrivente sulla base delle valutazioni visive e dimensionali in sede di sopralluogo ${scelta(corr, "è corrispondente", "non è corrispondente")} agli elaborati grafici allegati ai titoli edilizi sopra indicati ed estratti dal Comune di ${rV(im.comune)} in data ${rData(d.elaboratiData) || RTI_BLANK}${d.elaboratiTitolo ? ", e più precisamente: " + rS(d.elaboratiTitolo, 300) : ""}.`);
  add("nota", "Ove il tecnico riscontrasse difformità non essenziali tra lo stato di fatto accertato visivamente e gli elaborati allegati ai titoli edilizi / all'ultimo dei titoli edilizi, acquisiti mediante accesso agli atti delle Amministrazioni competenti, il tecnico è tenuto a descrivere tali difformità all'interno delle note e osservazioni «C».");
  add("p", "La presente relazione riguarda ed è circoscritta esclusivamente all'unità immobiliare identificata in premessa con i suoi dati catastali; non riguarda eventuali altre porzioni o parti comuni ad essa correlate.");
  add("firma", `Luogo e data: ${rV(d.luogo)}, ${rData(d.data) || RTI_BLANK}`);
  add("sotto", "NOTA SULLA RELAZIONE");
  add("p", "Nella predisposizione della presente relazione il tecnico incaricato non ha effettuato (né conseguentemente assume alcuna responsabilità in ordine) ulteriori verifiche sull'immobile oggetto della presente relazione, in particolare a titolo esemplificativo:");
  const ver = d.verifiche || {};
  for (const [k, txt] of RTI_VERIFICHE) add("voce", `${ver[k] ? "☒" : "☐"} ${txt}${ver[k] && typeof ver[k] === "string" ? ": " + rS(ver[k], 300) : ""}`);
  return B;
}

/** Testo semplice della bozza (anteprima, prove). */
export function rtiTesto(B){ return B.map(b => b.t === "titolo" || b.t === "sezione" ? "\n" + b.testo.toUpperCase() : b.t === "sotto" ? "\n" + b.testo : b.t === "voce" ? "  ".repeat(b.liv || 0) + "- " + b.testo : b.t === "firma" ? "\n" + b.testo + "\nFirma e timbro ______________" : b.t === "nota" ? "  (" + b.testo + ")" : b.testo).join("\n"); }

/* ---------- Word (.docx): file del pacchetto, da comprimere con fflate ---------- */
const rtiXe = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function rtiDocxFiles(B, titolo = "Relazione tecnica integrata"){
  const run = (s, o = {}) => `<w:r><w:rPr>${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.c ? `<w:color w:val="${o.c}"/>` : ""}<w:sz w:val="${o.sz || 22}"/></w:rPr><w:t xml:space="preserve">${rtiXe(s)}</w:t></w:r>`;
  const par = (inner, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ""}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 120}"/>${o.ind ? `<w:ind w:left="${o.ind}"/>` : ""}${o.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>` : ""}</w:pPr>${inner}</w:p>`;
  const body = B.map(b => b.t === "titolo" ? par(run(b.testo, {b:1, sz:32}), {jc:"center", after:240, style:"Titolo"})
    : b.t === "sezione" ? par(run(b.testo, {b:1, sz:26}), {before:360, after:160, style:"Titolo1"})
    : b.t === "sotto" ? par(run(b.testo, {b:1, sz:22}), {before:200, after:100, style:"Titolo2"})
    : b.t === "voce" ? par(run(b.testo), {ind:360 * ((b.liv || 0) + 1)})
    : b.t === "nota" ? par(run(b.testo, {i:1, sz:18, c:"555555"}), {ind:360})
    : b.t === "avviso" ? par(run(b.testo, {i:1, sz:18, c:"8a5a00"}), {shd:"FFF4D6", after:240})
    : b.t === "firma" ? par(run(b.testo), {before:240}) + par(run("Firma e timbro ______________________"), {jc:"right", after:240})
    : par(run(b.testo), {jc:"both"})).join("");
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="it-IT"/></w:rPr></w:rPrDefault></w:docDefaults>`
    + ["Titolo", "Titolo1", "Titolo2"].map((s, i) => `<w:style w:type="paragraph" w:styleId="${s}"><w:name w:val="${["Title", "heading 1", "heading 2"][i]}"/><w:basedOn w:val="Normal"/><w:qFormat/>${i ? `<w:pPr><w:outlineLvl w:val="${i - 1}"/></w:pPr>` : ""}</w:style>`).join("")
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  return {
    "[Content_Types].xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    "_rels/.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    "word/_rels/document.xml.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "word/document.xml":doc, "word/styles.xml":styles,
    "docProps/core.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${rtiXe(titolo)}</dc:title><dc:creator>Pianta Libera</dc:creator></cp:coreProperties>`};
}

/* ---------- PDF: pagine A4 in mm per lo scrittore PDF dell'editor (voci {t:"p"} e testi) ---------- */
export function rtiPagine(B, confronto = null){
  const W = 210, H = 297, M = 20, pages = []; let pg, y;
  const nuova = () => { pg = {w:W, h:H, items:[]}; pages.push(pg); y = M; };
  const PT = .3528;   // dimensioni dei testi in punti tipografici, lo scrittore PDF lavora in mm
  const testo = (s, x, size, o = {}) => pg.items.push({t:"t", text:s.replace(/m²/g, "mq").replace(/☒/g, "[X]").replace(/☐/g, "[  ]"), x, y, size:size * PT, bold:!!o.bold, color:o.color || [20, 20, 20], rot:0, align:o.align || "left"});
  const righe = (s, size, larg) => { const n = Math.max(10, Math.floor(larg / (size * PT * .52))), out = []; for (const par of String(s).split("\n")){ let r = ""; for (const w of par.split(" ")){ if ((r + " " + w).trim().length > n){ if (r) out.push(r); r = w; } else r = (r + " " + w).trim(); } out.push(r); } return out; };
  const blocco = (s, size, o = {}) => { const x = M + (o.ind || 0), ls = righe(s, size, W - M - x - 2), lh = size * PT * 1.45;
    if (y + (o.tieni ? ls.length + 4 : ls.length) * lh > H - M - 8) nuova(); /* i titoli non restano soli in fondo alla pagina */ y += o.prima || 0; for (const l of ls){ if (y > H - M - 8) nuova(); y += lh; testo(l, x, size, o); } y += o.dopo ?? 1.5; };
  nuova();
  for (const b of B){
    if (b.t === "titolo") blocco(b.testo, 15, {bold:1, prima:2, dopo:4});
    else if (b.t === "sezione") blocco(b.testo, 11.5, {bold:1, prima:5, dopo:2.5, tieni:1});
    else if (b.t === "sotto") blocco(b.testo, 10, {bold:1, prima:2.5, dopo:1.5, tieni:1});
    else if (b.t === "voce") blocco(b.testo, 9, {ind:5 * ((b.liv || 0) + 1)});
    else if (b.t === "nota") blocco(b.testo, 7.5, {ind:5, color:[90, 90, 90]});
    else if (b.t === "avviso") blocco(b.testo, 8, {color:[140, 90, 0], dopo:3});
    else if (b.t === "firma"){ blocco(b.testo, 9, {prima:4}); blocco("Firma e timbro ______________________", 9, {ind:100, dopo:4}); }
    else blocco(b.testo, 9);
  }
  if (confronto) pages.push(...rtiTavole(confronto));
  pages.forEach((p, i) => p.items.push({t:"t", text:`Relazione tecnica integrata — bozza Pianta Libera — pag. ${i + 1}/${pages.length}`, x:p.w / 2, y:p.h - 8, size:7 * .3528, bold:false, color:[120, 120, 120], rot:0, align:"center"}));
  return pages;
}
/** Layer e colore di ogni tipo di differenza: gli stessi in PDF e DXF. */
export const RTI_DIFF_LAYER = {muro_demolito:"DIFF_DEMOLITO", muro_accorciato:"DIFF_DEMOLITO", apertura_chiusa:"DIFF_DEMOLITO", locale_assente:"DIFF_LOCALI",
  muro_nuovo:"DIFF_NUOVO", muro_allungato:"DIFF_NUOVO", apertura_nuova:"DIFF_NUOVO", locale_nuovo:"DIFF_LOCALI", locali_accorpati:"DIFF_LOCALI", locale_diviso:"DIFF_LOCALI", superficie:"DIFF_LOCALI",
  muro_spessore:"DIFF_SPESSORE", muro_spostato:"DIFF_SPOSTATO", apertura_misura:"DIFF_APERTURE", apertura_spostata:"DIFF_APERTURE", apertura_tipo:"DIFF_APERTURE"};
const RTI_RGB = {DIFF_SPOSTATO:[230, 100, 20], DIFF_DEMOLITO:[200, 40, 40], DIFF_NUOVO:[30, 140, 60], DIFF_APERTURE:[210, 140, 0], DIFF_SPESSORE:[150, 60, 170], DIFF_LOCALI:[30, 110, 190]};
const rtiPosDiff = d => d.geo?.a ? [(d.geo.a[0] + d.geo.b[0]) / 2, (d.geo.a[1] + d.geo.b[1]) / 2] : d.geo?.c || null;
/** Tavole A4 orizzontali: pianta sovrapposta e legenda; la legenda continua nelle pagine seguenti quando le differenze sono molte. */
export function rtiTavole(conf){
  const W = 297, H = 210, M = 15, L = conf.legittimo || {walls:[]}, R = conf.rilievo || {walls:[]}, pages = [];
  const tx = (items, s, x, y, size, o = {}) => items.push({t:"t", text:String(s).replace(/m²/g, "mq"), x, y, size:size * .3528, bold:!!o.bold, color:o.color || [20, 20, 20], rot:0, align:"left"});
  const voci = conf.difformita.map((d, i) => ({testo:rtiEtichetta(d, i), col:d.tolleranza === true ? [80, 80, 80] : d.tolleranza === false ? [160, 30, 30] : [150, 95, 0]}));
  const righe = s => { const out = []; let r = ""; for (const w of s.split(" ")){ if ((r + " " + w).length > 78){ out.push(r); r = w; } else r = (r + " " + w).trim(); } if (r) out.push(r); return out; };
  const first = {w:W, h:H, items:[]}; pages.push(first); const items = first.items;
  tx(items, "Confronto tra stato legittimo (elaborati del titolo) e rilievo", M, M + 2, 12, {bold:1});
  tx(items, "Grigio tratteggiato: stato legittimo · Nero: rilievo · Rosso: tolto o chiuso · Verde: nuovo · Arancio: aperture · Viola: spessore · Blu: locali", M, M + 8, 8, {color:[80, 80, 80]});
  const s = conf.soglia || rtiSoglia(conf.superficieAssentita, conf.entro24maggio2024);
  tx(items, `Soglia numerica: ${s.perc != null ? s.perc + "% (art. 34-bis, comma " + s.comma + ")" : `non determinata (${s.min}%-${s.max}%)`} · esito ${conf.esito} · applicabilità valutata dal tecnico`, M, H - M + 2, 7.5, {color:[80, 80, 80]});
  const pts = [...L.walls, ...R.walls].flatMap(w => [w.a, w.b]);
  if (pts.length){
    const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    const k = Math.min((W - 2 * M - 100) / (x1 - x0 || 1), (H - 2 * M - 30) / (y1 - y0 || 1)), T = p => [M + (p[0] - x0) * k, M + 16 + (p[1] - y0) * k];
    const seg = (a, b, stroke, lw, dash) => items.push({t:"p", sub:[{pts:[T(a), T(b)], closed:false}], stroke, lw, dash});
    for (const w of L.walls) seg(w.a, w.b, [150, 150, 150], .35, [1.2, .8]);
    for (const w of R.walls) seg(w.a, w.b, [20, 20, 20], .5);
    conf.difformita.forEach((d, i) => { const col = RTI_RGB[RTI_DIFF_LAYER[d.tipo]] || [160, 30, 30];
      if (d.geo?.a) seg(d.geo.a, d.geo.b, col, 1.1);
      else if (d.geo?.c){ const c = T(d.geo.c); items.push({t:"p", sub:[{pts:[[c[0] - 1.5, c[1] - 1.5], [c[0] + 1.5, c[1] - 1.5], [c[0] + 1.5, c[1] + 1.5], [c[0] - 1.5, c[1] + 1.5]], closed:true}], stroke:col, lw:.6}); }
      const p = rtiPosDiff(d); if (p){ const q = T(p); tx(items, "D" + (i + 1), q[0] + 2, q[1] - 1.5, 7.4, {bold:1, color:[160, 30, 30]}); } });
  } else tx(items, "Nessuna geometria valida da disegnare.", M, M + 30, 9, {color:[160, 30, 30]});
  // legenda: colonna a destra nella prima pagina, poi pagine intere
  let pg = first, x = W - M - 95, y = M + 20, yMax = H - M - 6, larg = 78;
  for (const v of voci){ const rr = righe(v.testo);
    if (y + rr.length * 3.6 > yMax){ pg = {w:W, h:H, items:[]}; pages.push(pg); tx(pg.items, "Confronto tra stato legittimo e rilievo — legenda (segue)", M, M + 2, 11, {bold:1}); x = M; y = M + 12; larg = 78; }
    for (const r of rr){ tx(pg.items, r, x, y, 6.5, {color:v.col}); y += 3.6; } y += .8;
    if (pg !== first && y > yMax && x === M){ x = W / 2; y = M + 12; } }
  void larg; return pages;
}
/** Prima tavola del confronto (compatibilità). */
export function rtiTavolaConfronto(conf){ return rtiTavole(conf)[0]; }

/* ---------- DXF R12 con layer separati: per AutoCAD (si salva poi in DWG) e ogni CAD ---------- */
export const RTI_LAYER = {LEGITTIMO_MURI:8, LEGITTIMO_APERTURE:9, RILIEVO_MURI:7, RILIEVO_APERTURE:4, RILIEVO_LOCALI:3, RILIEVO_TESTI:2, DIFF_DEMOLITO:1, DIFF_NUOVO:3, DIFF_APERTURE:30, DIFF_SPESSORE:6, DIFF_SPOSTATO:40, DIFF_LOCALI:5, DIFF_NOTE:6, CARTIGLIO:7};
/** Testo DXF R12: una riga, caratteri non ASCII come \U+XXXX (indipendente dalla codepage). */
export const rtiDxfTesto = s => String(s).replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7e]/g, c => "\\U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"));
/** Etichette lunghe divise su più righe del cartiglio (un TEXT R12 tiene 250 caratteri): nessuna parte va persa. */
export const rtiDxfRighe = s => { const t = String(s).replace(/[\r\n]+/g, " "), out = []; let r = "";
  for (const w of t.split(" ")){ const prova = r ? r + " " + w : w; if (rtiDxfTesto(prova).length > 240 && r){ out.push(r); r = w; } else r = prova; } if (r) out.push(r);
  return out.flatMap(x => { const o = []; let y = x; while (rtiDxfTesto(y).length > 240){ o.push(y.slice(0, 60)); y = y.slice(60); } o.push(y); return o; }); };
export function rtiDXF(conf, titolo = "Confronto stato legittimo / rilievo"){
  const out = [], f = v => (+v).toFixed(4), used = new Set();
  const line = (lay, a, b) => { used.add(lay); out.push("0", "LINE", "8", lay, "10", f(a[0]), "20", f(-a[1]), "30", "0", "11", f(b[0]), "21", f(-b[1]), "31", "0"); };
  const text = (lay, p, h, s) => { used.add(lay); out.push("0", "TEXT", "8", lay, "10", f(p[0]), "20", f(-p[1]), "30", "0", "40", f(h), "1", rtiDxfTesto(s).slice(0, 250)); };
  const muro = (lay, w) => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w.s / 2, ny = dx / l * w.s / 2;
    const q = [[w.a[0] + nx, w.a[1] + ny], [w.b[0] + nx, w.b[1] + ny], [w.b[0] - nx, w.b[1] - ny], [w.a[0] - nx, w.a[1] - ny]]; for (let i = 0; i < 4; i++) line(lay, q[i], q[(i + 1) % 4]); };
  const croce = (lay, c, r = .15) => { line(lay, [c[0] - r, c[1] - r], [c[0] + r, c[1] + r]); line(lay, [c[0] - r, c[1] + r], [c[0] + r, c[1] - r]); };
  for (const w of conf.legittimo.walls) muro("LEGITTIMO_MURI", w);
  for (const o of conf.legittimo.openings) croce("LEGITTIMO_APERTURE", o.c, Math.max(.1, o.w / 2));
  for (const w of conf.rilievo.walls) muro("RILIEVO_MURI", w);
  for (const o of conf.rilievo.openings) croce("RILIEVO_APERTURE", o.c, Math.max(.1, o.w / 2));
  for (const r of conf.rilievo.rooms){ r.pts.forEach((p, i) => line("RILIEVO_LOCALI", p, r.pts[(i + 1) % r.pts.length])); const c = rtiC(r.pts); text("RILIEVO_TESTI", c, .22, r.nome); text("RILIEVO_TESTI", [c[0], c[1] + .35], .16, rNum(rtiArea(r.pts)) + " mq"); }
  conf.difformita.forEach((d, i) => { const n = `D${i + 1}`;
    const lay = RTI_DIFF_LAYER[d.tipo] || "DIFF_NOTE";
    if (d.geo?.a){ line(lay, d.geo.a, d.geo.b); text("DIFF_NOTE", [(d.geo.a[0] + d.geo.b[0]) / 2, (d.geo.a[1] + d.geo.b[1]) / 2 - .25], .2, n); }
    else if (d.geo?.c){ croce(lay, d.geo.c, .3); text("DIFF_NOTE", [d.geo.c[0] + .35, d.geo.c[1]], .2, n); } });
  const pts = [...conf.rilievo.walls, ...conf.legittimo.walls].flatMap(w => [w.a, w.b]), xm = pts.length ? Math.min(...pts.map(p => p[0])) : 0, ym = pts.length ? Math.max(...pts.map(p => p[1])) : 0;
  text("CARTIGLIO", [xm, ym + 1.2], .3, titolo);
  let riga = 0; conf.difformita.forEach((d, i) => { for (const pezzo of rtiDxfRighe(rtiEtichetta(d, i))) text("CARTIGLIO", [xm, ym + 1.7 + riga++ * .35], .18, pezzo); });
  const head = ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "9", "$INSUNITS", "70", "6", "0", "ENDSEC",
    "0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LTYPE", "70", "1", "0", "LTYPE", "2", "CONTINUOUS", "70", "0", "3", "Continua", "72", "65", "73", "0", "40", "0.0", "0", "ENDTAB",
    "0", "TABLE", "2", "LAYER", "70", String(used.size + 1), "0", "LAYER", "2", "0", "70", "0", "62", "7", "6", "CONTINUOUS"];
  for (const n of used) head.push("0", "LAYER", "2", n, "70", "0", "62", String(RTI_LAYER[n] || 7), "6", "CONTINUOUS");
  head.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");
  return [...head, ...out, "0", "ENDSEC", "0", "EOF"].join("\n");
}

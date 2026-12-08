/* ============================================================
   Arredo automatico per stile (GIA-70 punto 4, PL-04).
   Funzione pura: locali (poligoni in metri, nome), porte e finestre sul bordo, ingombri del catalogo → arredi posati.
   Ogni pezzo ha lo schienale contro un muro vero, non copre porte né il loro raggio d'apertura,
   i pezzi alti non coprono le finestre e davanti a ciascuno resta lo spazio per usarlo.
   Il catalogo è quello esistente (shared con editor-src/02-lib.js): il fronte dei pezzi è +z, lo schienale −z.
   ============================================================ */
import { roomTypeOf } from "./catasto.js";

/** Stili: varianti del catalogo esistente e pavimenti per zona giorno, notte e bagno. */
export const STILI_ARREDO = {
  contemporaneo:{nome:"Contemporaneo", divano:["divano_ang", "divano3"], poltrona:"poltrona", sedia:"sedia", tavolo:"tavolo6", tavolino:"tavolino", tappeto:true, lampada:true, pianta:true,
    pav:{giorno:"parquet", notte:"parquet", cucina:"gres", bagno:"gres"},
    tessuti:{divano3:{tessuto:"tessuto_antracite", cuscino:"tessuto_terracotta"}, divano_ang:{tessuto_beige:"tessuto_antracite", cuscino:"tessuto_terracotta"}, poltrona:{tessuto_blu:"tessuto_terracotta"}, tappeto:{tappeto:"tappeto_grigio"}, sedia:{legno_chiaro:"metallo_nero", tessuto_beige:"tessuto_antracite"}, letto2:{tessuto:"tessuto_antracite", tessuto_beige:"tessuto_terracotta", cuscino:"tessuto_terracotta"}, letto1:{tessuto_blu:"tessuto_antracite", cuscino:"tessuto_terracotta"}}},
  classico:{nome:"Classico", divano:["divano_pelle", "velluto", "divano3"], poltrona:"poltroncina", sedia:"sedia", tavolo:"tavolo6", tavolino:"tavolino_t", tappeto:true, lampada:true, pianta:true,
    pav:{giorno:"parquet_scuro", notte:"parquet_scuro", cucina:"marmo", bagno:"marmo"},
    tessuti:{divano3:{tessuto:"tessuto_blu", cuscino:"tessuto_beige"}, sedia:{legno_chiaro:"legno_scuro", tessuto_beige:"tessuto_blu"}, letto2:{tessuto:"tessuto_blu", tessuto_beige:"tessuto_beige", cuscino:"tessuto_blu"}}},
  scandinavo:{nome:"Scandinavo", divano:["divano3"], poltrona:"pouf", sedia:"sedia", tavolo:"tavolo6", tavolino:"tavolino_t", tappeto:true, lampada:true, pianta:true,
    pav:{giorno:"parquet", notte:"parquet", cucina:"parquet", bagno:"gres"},
    tessuti:{divano3:{tessuto:"tessuto_salvia"}, letto2:{tessuto_beige:"tessuto_salvia"}, letto1:{tessuto_blu:"tessuto_salvia"}}},   // cuscini senape (colore di base)
  minimal:{nome:"Minimal", divano:["divano3"], poltrona:null, sedia:"sedia", tavolo:"tavolo_tondo", tavolino:null, tappeto:false, lampada:false, pianta:false,
    pav:{giorno:"cemento", notte:"parquet", cucina:"cemento", bagno:"cemento"},
    tessuti:{divano3:{tessuto:"tessuto_antracite", cuscino:"lenzuola"}, sedia:{legno_chiaro:"metallo_nero", tessuto_beige:"lenzuola"}, letto2:{tessuto_beige:"tessuto_antracite", cuscino:"lenzuola"}}},
};
/** Pezzi caricati da file: se non sono disponibili si usa l'equivalente disegnato. */
export const RIPIEGO = {divano_pelle:"velluto", vaso_fiori:null, velluto:"divano3", poltroncina:"poltrona", sedia_capitonne:"sedia", divano_ang:"divano3"};
const ZONA = {soggiorno:"giorno", pranzo:"giorno", cucina:"cucina", disimpegno:"giorno", altro:"giorno", camera:"notte", cameretta:"notte", bagno:"bagno"};

/* ---------- geometria nel riferimento del locale ---------- */
function inPolyL(p, pts){ let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++){ const a = pts[i], b = pts[j]; if (((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) ins = !ins; } return ins; }
function areaL(pts){ let a = 0; for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
const hit = (A, B) => A[0] < B[2] - 1e-3 && B[0] < A[2] - 1e-3 && A[1] < B[3] - 1e-3 && B[1] < A[3] - 1e-3;   // [u0, v0, u1, v1]

/** Riferimento del locale allineato al lato più lungo. */
export function riferimento(pts){
  let best = -1, ang = 0;
  for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > best + 1e-6){ best = L; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  const c = Math.cos(ang), s = Math.sin(ang);
  const toL = p => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], toW = q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c], dirW = d => [d[0] * c - d[1] * s, d[0] * s + d[1] * c];
  const lp = pts.map(toL), us = lp.map(p => p[0]), vs = lp.map(p => p[1]);
  return {toL, toW, dirW, lp, u0:Math.min(...us), u1:Math.max(...us), v0:Math.min(...vs), v1:Math.max(...vs)};
}
/* lati del rettangolo d'ingombro: muro, normale verso l'interno n, asse x del pezzo (n ruotata di −90°), coordinata lungo il lato */
function lati(R){
  return [
    {k:0, n:[0, 1], x:[1, 0], at:t => [t, R.v0], lo:R.u0, hi:R.u1, sgn:1},
    {k:1, n:[-1, 0], x:[0, 1], at:t => [R.u1, t], lo:R.v0, hi:R.v1, sgn:1},
    {k:2, n:[0, -1], x:[-1, 0], at:t => [t, R.v1], lo:R.u0, hi:R.u1, sgn:-1},
    {k:3, n:[1, 0], x:[0, -1], at:t => [R.u0, t], lo:R.v0, hi:R.v1, sgn:-1},
  ];
}
const box = (c, x, n, w, d) => { const hu = Math.abs(x[0]) * w / 2 + Math.abs(n[0]) * d / 2, hv = Math.abs(x[1]) * w / 2 + Math.abs(n[1]) * d / 2; return [c[0] - hu, c[1] - hv, c[0] + hu, c[1] + hv]; };

/**
 * Arreda un locale.
 * @param room {pts, name, tipo?}  poligono interno (filo dei muri), metri
 * @param aperture [{a, b, kind:"door"|"window"}]  segmenti sul bordo del locale (asse del muro)
 * @param dims {ref: {w, d, h, cx, cz}}  ingombri del catalogo (scala 1)
 * @param stile chiave di STILI_ARREDO
 * @returns {pezzi:[{ref, x, y, rot}], tipo, note:[…]}
 */
export function arredaLocale(room, aperture, dims, stile = "contemporaneo"){
  const ST = STILI_ARREDO[stile] || STILI_ARREDO.contemporaneo, nome = String(room.name || "").toLowerCase();
  const tipo = room.tipo || (/pranzo/.test(nome) && !/sogg|living/.test(nome) ? "pranzo" : roomTypeOf(room.name));
  const R = riferimento(room.pts), L = lati(R), pts = R.lp, area = areaL(pts), W = R.u1 - R.u0, H = R.v1 - R.v0;
  const solidi = [], liberi = [], alti = [], pezzi = [], note = [], dopo = [];   // dopo: pezzi secondari, posati per ultimi
  const ref = r => { let x = r; for (let i = 0; i < 3 && x && !dims[x]; i++) x = RIPIEGO[x]; return x && dims[x] ? x : null; };
  const dentro = b => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]].every(p => inPolyL(p, pts));
  // porte e finestre: zona libera davanti alle porte (raggio d'apertura), fascia davanti alle finestre per i pezzi alti
  for (const o of aperture || []){
    const A = R.toL(o.a), B = R.toL(o.b), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const dl = [Math.abs(m[1] - R.v0), Math.abs(m[0] - R.u1), Math.abs(m[1] - R.v1), Math.abs(m[0] - R.u0)], k = dl.indexOf(Math.min(...dl)), s = L[k];
    const along = (p, s) => s.k % 2 ? p[1] : p[0], t0 = Math.min(along(A, s), along(B, s)), t1 = Math.max(along(A, s), along(B, s)), w = t1 - t0;
    if (dl[k] > .6){ const r = Math.max(w, .8); liberi.push([m[0] - r, m[1] - r, m[0] + r, m[1] + r]); continue; }   // apertura non su un lato del rettangolo: zona attorno
    const c = s.at((t0 + t1) / 2), dep = o.kind === "door" ? w + .1 : .55;
    const z = box([c[0] + s.n[0] * dep / 2, c[1] + s.n[1] * dep / 2], s.x, s.n, w + (o.kind === "door" ? .1 : .1), dep);
    (o.kind === "door" ? liberi : alti).push(z);
  }
  const libero = (b, alto) => dentro(b) && !solidi.some(z => hit(z, b)) && !liberi.some(z => hit(z, b)) && !(alto && alti.some(z => hit(z, b)));
  const metti = (r, c, front, zone, spazio) => {
    const D = dims[r], f = R.dirW(front), a = Math.atan2(-f[0], f[1]), cw = R.toW(c);
    // il pezzo può non essere centrato sul suo riferimento: si sposta il riferimento in modo che l'ingombro cada nel punto voluto
    const ox = D.cx || 0, oz = D.cz || 0, x = cw[0] - (ox * Math.cos(a) - oz * Math.sin(a)), y = cw[1] - (ox * Math.sin(a) + oz * Math.cos(a));
    const pz = {ref:r, x:+x.toFixed(3), y:+y.toFixed(3), rot:+(((a * 180 / Math.PI) % 360 + 360) % 360).toFixed(1)};
    if (ST.tessuti?.[r]) pz.mats = {...ST.tessuti[r]};   // palette dello stile
    pezzi.push(pz);
    if (zone) solidi.push(zone); if (spazio) liberi.push(spazio);
  };
  /** Contro un muro. allinea: "centro" | "angolo" | "angoloSx" (lato −x del pezzo contro l'altro muro); largo: ingombro in più ai fianchi (comodini). */
  const controMuro = (r0, o = {}) => {
    const r = ref(r0); if (!r) return null; const D = dims[r], w = D.w, d = D.d, alto = (D.h || 0) > 1.2, c0 = o.spazio ?? .6, extra = o.largo || 0, gap = .01;
    const lontano = o.lontano, dist = (s, t) => { const p = s.at(t); return Math.hypot(p[0] - lontano[0], p[1] - lontano[1]); };
    const ordine = (o.lati || L).slice(); if (lontano) ordine.sort((a, b) => Math.max(dist(b, b.lo), dist(b, b.hi)) - Math.max(dist(a, a.lo), dist(a, a.hi)));
    for (const s of ordine){
      const len = s.hi - s.lo; if (len < w + extra) continue;
      const ts = []; for (let t = s.lo + (w + extra) / 2; t <= s.hi - (w + extra) / 2 + 1e-6; t += .05) ts.push(t);
      const mid = (s.lo + s.hi) / 2, pos = o.t != null ? o.t : null;
      ts.sort((a, b) => lontano ? dist(s, b) - dist(s, a) : pos != null ? Math.abs(a - pos) - Math.abs(b - pos)
        : o.allinea === "angoloSx" ? s.sgn * (a - b) : o.allinea === "angolo" ? Math.min(a - s.lo, s.hi - a) - Math.min(b - s.lo, s.hi - b) : Math.abs(a - mid) - Math.abs(b - mid));
      for (const t of ts){
        const p = s.at(t), c = [p[0] + s.n[0] * (gap + d / 2), p[1] + s.n[1] * (gap + d / 2)];
        const corpo = box(c, s.x, s.n, w + extra, d), cc = [p[0] + s.n[0] * (gap + d + c0 / 2), p[1] + s.n[1] * (gap + d + c0 / 2)], davanti = c0 > 0 ? box(cc, s.x, s.n, w, c0) : null;
        if (!libero(corpo, alto) || (davanti && (!dentro(davanti) || solidi.some(z => hit(z, davanti))))) continue;
        // dietro lo schienale ci dev'essere il muro: due punti appena fuori dal lato sono fuori dal locale
        const dietro = [-1, 1].map(q => [p[0] + s.x[0] * q * w / 2 * .9 - s.n[0] * .08, p[1] + s.x[1] * q * w / 2 * .9 - s.n[1] * .08]);
        if (dietro.some(q => inPolyL(q, pts))) continue;
        metti(r, c, s.n, box(c, s.x, s.n, w + extra, d), davanti);
        return {r, s, t, c, w, d, davanti};
      }
    }
    return null;
  };
  /** Tavolo con le sedie in mezzo al locale, il più vicino possibile al punto indicato. */
  const tavoloSedie = (tr0, sr0, vicino) => {
    const tr = ref(tr0), sr = ref(sr0); if (!tr || !sr) return null;
    const T = dims[tr], S = dims[sr], tondo = /tondo/.test(tr), giro = .35 + S.d;
    const target = vicino || [(R.u0 + R.u1) / 2, (R.v0 + R.v1) / 2];
    let best = null;
    for (const ruota of tondo ? [false] : [false, true]){
      const tw = ruota ? T.d : T.w, td = ruota ? T.w : T.d;
      for (let u = R.u0 + tw / 2 + giro; u <= R.u1 - tw / 2 - giro + 1e-6; u += .1) for (let v = R.v0 + td / 2 + giro; v <= R.v1 - td / 2 - giro + 1e-6; v += .1){
        const zona = [u - tw / 2 - giro, v - td / 2 - giro, u + tw / 2 + giro, v + td / 2 + giro];
        if (!libero(zona, false)) continue;
        const dd = Math.hypot(u - target[0], v - target[1]); if (!best || dd < best.dd) best = {u, v, ruota, tw, td, dd, zona};
      }
    }
    if (!best) return null;
    const {u, v, ruota, tw, td} = best, ax = ruota ? [0, 1] : [1, 0], nx = ruota ? [-1, 0] : [0, 1];
    metti(tr, [u, v], nx, [u - tw / 2, v - td / 2, u + tw / 2, v + td / 2], null);
    if (ST.fiori && dims.vaso_fiori){ metti("vaso_fiori", [u, v], nx, null, null); pezzi[pezzi.length - 1].z = +((T.h || .76) - .01).toFixed(3); }   // fiori sul tavolo
    const posti = tondo ? [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([a, b]) => ({p:[u + a * (T.w / 2 + .2), v + b * (T.w / 2 + .2)], f:[-a, -b]}))
      : [-.6, 0, .6].filter(k => Math.abs(k) * 2 + S.w <= T.w + .1 || k === 0).flatMap(k => [1, -1].map(sg => ({p:[u + ax[0] * k + nx[0] * sg * (td / 2 + .18), v + ax[1] * k + nx[1] * sg * (td / 2 + .18)], f:[-nx[0] * sg, -nx[1] * sg]})));
    for (const q of posti){ const z = [q.p[0] - S.w / 2, q.p[1] - S.w / 2, q.p[0] + S.w / 2, q.p[1] + S.w / 2]; metti(sr, q.p, q.f, null, null); solidi.push(z); }
    liberi.push(best.zona);
    return best;
  };
  const accanto = (base, r0, lato) => { const r = ref(r0); if (!r || !base) return null; const D = dims[r], t = base.t + lato * (base.w / 2 + D.w / 2 + .03); return controMuro(r, {lati:[base.s], t, spazio:0}); };
  const senzaFinestre = (ls = L) => ls.slice().sort((a, b) => (alti.some(z => hit(z, box(a.at((a.lo + a.hi) / 2), a.x, a.n, a.hi - a.lo, .3))) ? 1 : 0) - (alti.some(z => hit(z, box(b.at((b.lo + b.hi) / 2), b.x, b.n, b.hi - b.lo, .3))) ? 1 : 0) || (b.hi - b.lo) - (a.hi - a.lo));
  const lunghi = () => L.slice().sort((a, b) => (b.hi - b.lo) - (a.hi - a.lo));

  if (area < 2.5){ note.push("troppo piccolo"); return {pezzi, tipo, note}; }
  if (tipo === "camera" || tipo === "cameretta"){
    const matr = tipo === "camera" && area >= 11 && Math.min(W, H) >= 2.8;
    const letto = controMuro(matr ? "letto2" : "letto1", matr ? {lati:senzaFinestre(), largo:1.04, spazio:.6} : {lati:senzaFinestre(), allinea:"angolo", spazio:.6});
    if (!letto) note.push("il letto non entra");
    else if (matr){
      if (ST.tappeto && ref("tappeto")){ const T = dims.tappeto, k = letto.d / 2 - .45 + T.w / 2 * 0; metti("tappeto", [letto.c[0] + letto.s.n[0] * (letto.d / 2 - .55), letto.c[1] + letto.s.n[1] * (letto.d / 2 - .55)], letto.s.n, null, null); void k; }
      for (const sg of [-1, 1]){ const r = ref("comodino"), D = dims[r]; if (r) metti(r, [letto.c[0] + letto.s.x[0] * sg * (letto.w / 2 + .02 + D.w / 2) - letto.s.n[0] * (letto.d / 2 - D.d / 2), letto.c[1] + letto.s.x[1] * sg * (letto.w / 2 + .02 + D.w / 2) - letto.s.n[1] * (letto.d / 2 - D.d / 2)], letto.s.n, null, null); } }
    if (!controMuro(matr ? "armadio4" : "armadio2", {spazio:.7}) && matr) controMuro("armadio2", {spazio:.7});
    if (tipo === "cameretta" || (!matr && area >= 9)){ const sc = controMuro("scrivania", {spazio:.75}); if (sc){ const r = ref("sedia_uff"); if (r) metti(r, [sc.c[0] + sc.s.n[0] * (sc.d / 2 + .3), sc.c[1] + sc.s.n[1] * (sc.d / 2 + .3)], [-sc.s.n[0], -sc.s.n[1]], null, null); } }
    else if (matr && area >= 14) controMuro("cassettiera", {spazio:.6});
  }
  else if (tipo === "bagno"){
    const vasca = area >= 5.5 && Math.max(W, H) >= 2.1 && controMuro("vasca", {allinea:"angolo", spazio:.6});
    if (!vasca && !controMuro("doccia", {allinea:"angoloSx", spazio:.6})) note.push("doccia non posata");
    controMuro("lavabo", {spazio:.6}); controMuro("wc", {spazio:.55, allinea:"angolo"}); if (area >= 3.8) controMuro("bidet", {spazio:.55, allinea:"angolo"});
  }
  else if (tipo === "cucina" || tipo === "soggiorno" || tipo === "pranzo"){
    const conCucina = tipo === "cucina" || /cucin|cottura|kitchen/.test(nome);
    let cuc = null;
    if (conCucina){ cuc = controMuro("cucina", {lati:senzaFinestre(lunghi()), allinea:"angolo", spazio:1.0}); if (cuc){ const fr = accanto(cuc, "frigo", 1) || accanto(cuc, "frigo", -1); if (!fr) controMuro("frigo", {spazio:.8, allinea:"angolo"}); } else { note.push("la cucina lineare da 3 m non entra"); controMuro("frigo", {spazio:.8, allinea:"angolo"}); } }
    if (tipo !== "cucina" && tipo !== "pranzo"){
      // zona giorno: divano contro il muro lungo senza porte, TV di fronte, tavolino in mezzo, poltrona e lampada
      const lont = cuc ? cuc.c : null;
      let div = null; for (const r of ST.divano){ div = controMuro(r, lont ? {lontano:lont, spazio:1.1} : {lati:lunghi(), spazio:1.1}); if (div) break; }
      if (!div) note.push("il divano non entra");
      else {
        const opp = L[(div.s.k + 2) % 4], dist = div.s.k % 2 ? W : H;
        if (dist - div.d >= 2.2) controMuro("mobile_tv", {lati:[opp], t:div.t, spazio:0});
        // lo spazio davanti al divano accoglie tavolino e tappeto: si libera e si riprende dopo
        if (div.davanti){ const i = liberi.indexOf(div.davanti); if (i >= 0) liberi.splice(i, 1); }
        if (ST.tavolino && ref(ST.tavolino)){ const r = ref(ST.tavolino), D = dims[r], c = [div.c[0] + div.s.n[0] * (div.d / 2 + .4 + D.d / 2), div.c[1] + div.s.n[1] * (div.d / 2 + .4 + D.d / 2)], z = box(c, div.s.x, div.s.n, D.w, D.d);
          if (libero(z)){ if (ST.tappeto && ref("tappeto")){ const T = dims.tappeto; metti("tappeto", [c[0], c[1]], div.s.n, null, null); void T; } metti(r, c, div.s.n, z, null); } }
        if (div.davanti) liberi.push(div.davanti);
        if (ST.lampada) accanto(div, "lampada", 1) || accanto(div, "lampada", -1);
        if (ST.poltrona) dopo.push(() => controMuro(ST.poltrona, {spazio:.6, allinea:"angolo"}));
        if (ST.pianta) dopo.push(() => controMuro("vaso_verde", {spazio:0, allinea:"angolo"}));
      }
    }
    const pranzo = tipo === "pranzo" || (tipo === "cucina" && area >= 8) || (tipo === "soggiorno" && (conCucina || area >= 24));
    if (pranzo){ const vic = cuc ? [cuc.c[0] + cuc.s.n[0] * 2, cuc.c[1] + cuc.s.n[1] * 2] : null;
      if (!tavoloSedie(tipo === "cucina" && area < 12 ? "tavolo_tondo" : ST.tavolo, ST.sedia, vic) && !tavoloSedie("tavolo_tondo", ST.sedia, vic)) note.push("il tavolo da pranzo non entra"); }
    if (tipo === "pranzo") controMuro("madia", {spazio:.6});
    for (const f of dopo) f();
  }
  else if (/studio|ufficio/.test(nome)){ const sc = controMuro("scrivania", {spazio:.75}); if (sc){ const r = ref("sedia_uff"); if (r) metti(r, [sc.c[0] + sc.s.n[0] * (sc.d / 2 + .3), sc.c[1] + sc.s.n[1] * (sc.d / 2 + .3)], [-sc.s.n[0], -sc.s.n[1]], null, null); } controMuro("libreria", {spazio:.6}); }
  else if (tipo === "balcone"){ if (area >= 4) controMuro("tavolo_giard", {spazio:.5}); controMuro("vaso_verde", {spazio:0, allinea:"angolo"}); }
  else note.push("tipo di locale senza arredo");
  return {pezzi, tipo, note};
}

/** Pavimento consigliato dallo stile per il tipo di locale (null: lascia com'è). */
export function pavimentoStile(tipo, stile){ const ST = STILI_ARREDO[stile]; const z = ZONA[tipo]; return ST && z ? (ST.pav[z] || ST.pav.giorno) : null; }

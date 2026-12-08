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

/* ---------- tolleranze costruttive (art. 34-bis D.P.R. 380/2001, come modificato dal D.L. 69/2024) ---------- */
/** Percentuale di tolleranza: 2% per interventi dopo il 24/5/2024; entro quella data in funzione della superficie utile. */
export function rtiTolleranza(superficieUtile, entro24maggio2024 = true){
  if (!entro24maggio2024) return 2;
  const s = +superficieUtile || 0;
  return s < 60 ? 6 : s < 100 ? 5 : s < 300 ? 4 : s <= 500 ? 3 : 2;
}

/* ---------- confronto tra stato legittimo e rilievo ---------- */
const rtiArea = pts => { let a = 0; for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
const rtiC = pts => { let a = 0, x = 0, y = 0; for (let i = 0; i < pts.length; i++){ const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
  return Math.abs(a) < 1e-9 ? [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] : [x / (3 * a), y / (3 * a)]; };
const rtiDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rtiNome = s => String(s || "").toLowerCase().replace(/[^a-zà-ù]/g, "");

/** Stato (pianta di un piano) in forma semplice: muri, aperture con centro e larghezza, locali. */
export function rtiStato(P, levelId){
  const L = levelId || P.levels?.[0]?.id, walls = (P.walls || []).filter(w => !L || w.level === L);
  const byId = Object.fromEntries(walls.map(w => [w.id, w]));
  const openings = (P.openings || []).filter(o => byId[o.wall]).map(o => { const w = byId[o.wall], len = rtiDist(w.a, w.b) || 1, t = (o.t ?? len / 2) / len;
    return {c:[w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t], w:+o.w || 0, tipo:o.type === "window" ? "finestra" : "porta", muro:o.wall}; });
  return {walls:walls.map(w => ({id:w.id, a:[...w.a], b:[...w.b], s:+w.thick || .1})), openings, rooms:(P.rooms || []).filter(r => !L || r.level === L).map(r => ({nome:r.name || "Locale", pts:r.pts.map(p => [...p])}))};
}
function rtiTrasf(st, f){ return {walls:st.walls.map(w => ({...w, a:f(w.a), b:f(w.b)})), openings:st.openings.map(o => ({...o, c:f(o.c)})), rooms:st.rooms.map(r => ({...r, pts:r.pts.map(f)}))}; }
function rtiBari(st){ const pts = st.walls.length ? st.walls.flatMap(w => [w.a, w.b]) : st.rooms.flatMap(r => r.pts); if (!pts.length) return [0, 0];   // centro del riquadro dei muri: stabile anche se cambiano i locali
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
function rtiScost(A, B){ // media delle distanze dei punti medi dei muri di A dal muro più vicino di B
  if (!A.walls.length || !B.walls.length) return Infinity;
  const dSeg = (p, w) => { const vx = w.b[0] - w.a[0], vy = w.b[1] - w.a[1], l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((p[0] - w.a[0]) * vx + (p[1] - w.a[1]) * vy) / l2)); return Math.hypot(p[0] - w.a[0] - vx * t, p[1] - w.a[1] - vy * t); };
  let s = 0; for (const w of A.walls){ const m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]; s += Math.min(...B.walls.map(v => dSeg(m, v))); } return s / A.walls.length;
}
/** Porta lo stato legittimo nel sistema del rilievo: stessa origine se già allineati, altrimenti baricentri e una rotazione a 90°. */
export function rtiAllinea(leg, ril){
  const id = rtiScost(leg, ril); if (id < .05) return {stato:leg, rot:0, dx:0, dy:0};
  const cl = rtiBari(leg), cr = rtiBari(ril); let best = {s:id, stato:leg, rot:0, dx:0, dy:0, cx:cl[0], cy:cl[1]};
  for (const rot of [0, 90, 180, 270]){ const a = rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const f = p => { const x = p[0] - cl[0], y = p[1] - cl[1]; return [cr[0] + x * c - y * s, cr[1] + x * s + y * c]; };
    const st = rtiTrasf(leg, f), sc = rtiScost(st, ril); if (sc < best.s - 1e-6) best = {s:sc, stato:st, rot, dx:cr[0] - cl[0], dy:cr[1] - cl[1], cx:cl[0], cy:cl[1]}; }
  return best;
}
/** Confronto: locali (superfici), tramezzi demoliti o nuovi, aperture chiuse, nuove o modificate; tolleranze art. 34-bis. */
export function rtiAllineaDato(leg, {rot = 0, dx = 0, dy = 0, cx = 0, cy = 0}){
  const a = rot * Math.PI / 180, c = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a));
  return {stato:rtiTrasf(leg, p => { const x = p[0] - cx, y = p[1] - cy; return [cx + dx + x * c - y * sn, cy + dy + x * sn + y * c]; }), rot, dx, dy, cx, cy};
}
export function rtiConfronto(legittimo, rilievo, opt = {}){
  // opt.allinea: stesso allineamento di un altro piano della stessa tavola (rot in gradi, spostamento dx/dy)
  const al = opt.allinea ? rtiAllineaDato(legittimo, opt.allinea) : rtiAllinea(legittimo, rilievo), leg = al.stato, ril = rilievo;
  const su = ril.rooms.reduce((s, r) => s + rtiArea(r.pts), 0), suLeg = leg.rooms.reduce((s, r) => s + rtiArea(r.pts), 0);
  const tol = rtiTolleranza(su, opt.entro24maggio2024 !== false), out = [];
  // locali: per sovrapposizione (campioni su griglia); riconosce accorpamenti e divisioni di ambienti
  const dentro = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi || 1e-12) + xi) c = !c; } return c; };
  const campioni = poly => { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), n = 14, out = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){ const q = [x0 + (i + .5) * (x1 - x0) / n, y0 + (j + .5) * (y1 - y0) / n]; if (dentro(q, poly)) out.push(q); } return out; };
  const quota = (A, B) => { const c = campioni(A.pts); return c.length ? c.filter(q => dentro(q, B.pts)).length / c.length : 0; };
  const meglio = (A, lista) => { let bi = -1, bq = .5; lista.forEach((B, i) => { const q = quota(A, B); if (q > bq){ bq = q; bi = i; } }); return bi; };
  const legSu = leg.rooms.map(A => meglio(A, ril.rooms)), rilSu = ril.rooms.map(B => meglio(B, leg.rooms)), fatte = new Set();
  leg.rooms.forEach((A, i) => { if (legSu[i] < 0) out.push({tipo:"locale_assente", titolo:`Locale «${A.nome}» del titolo non presente nel rilievo`, mq:rtiArea(A.pts), tolleranza:false}); });
  ril.rooms.forEach((B, j) => { if (rilSu[j] < 0 && !legSu.includes(j)) out.push({tipo:"locale_nuovo", titolo:`Locale «${B.nome}» non presente negli elaborati del titolo`, mq:rtiArea(B.pts), tolleranza:false}); });
  ril.rooms.forEach((B, j) => { const da = leg.rooms.filter((_, i) => legSu[i] === j); if (da.length > 1){ fatte.add(j); const s0 = da.reduce((s, A) => s + rtiArea(A.pts), 0);
    out.push({tipo:"locali_accorpati", titolo:`Locali ${da.map(A => "«" + A.nome + "»").join(", ")} del titolo accorpati in «${B.nome}» (${rNum(rtiArea(B.pts))} m² contro ${rNum(s0)} m²)`, tolleranza:false}); } });
  leg.rooms.forEach((A, i) => { const in_ = ril.rooms.filter((_, j) => rilSu[j] === i); if (in_.length > 1){ in_.forEach(B => fatte.add(ril.rooms.indexOf(B)));
    out.push({tipo:"locale_diviso", titolo:`Locale «${A.nome}» del titolo diviso in ${in_.map(B => "«" + B.nome + "»").join(", ")}`, tolleranza:false}); } });
  leg.rooms.forEach((A, i) => { const j = legSu[i]; if (j < 0 || fatte.has(j) || rilSu[j] !== i) return; const B = ril.rooms[j], a = rtiArea(A.pts), b = rtiArea(B.pts), d = a ? (b - a) / a * 100 : 0;
    if (Math.abs(b - a) >= .05) out.push({tipo:"superficie", titolo:`${B.nome}: superficie ${rNum(b)} m² rilevata contro ${rNum(a)} m² del titolo (${d > 0 ? "+" : ""}${rNum(d, 1)}%)`, mq:b - a, perc:d, tolleranza:Math.abs(d) <= tol}); });
  // muri: paralleli, vicini e sovrapposti per almeno metà
  const ang = w => Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]), len = w => rtiDist(w.a, w.b);
  const uguale = (w, v) => { let da = Math.abs(ang(w) - ang(v)) % Math.PI; da = Math.min(da, Math.PI - da); if (da > .09) return false;
    const ux = Math.cos(ang(v)), uy = Math.sin(ang(v)), m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
    if (Math.abs(-(m[0] - v.a[0]) * uy + (m[1] - v.a[1]) * ux) > Math.max(.15, (w.s + v.s) / 2)) return false;
    const pr = p => (p[0] - v.a[0]) * ux + (p[1] - v.a[1]) * uy, [p0, p1] = [pr(w.a), pr(w.b)].sort((x, y) => x - y), ov = Math.min(p1, len(v)) - Math.max(p0, 0);
    return ov >= .5 * Math.min(len(w), len(v)); };
  const demoliti = leg.walls.filter(w => len(w) > .3 && !ril.walls.some(v => uguale(w, v))), nuovi = ril.walls.filter(v => len(v) > .3 && !leg.walls.some(w => uguale(w, v)));
  for (const w of demoliti) out.push({tipo:"muro_demolito", titolo:`Muro del titolo non presente nel rilievo (${rNum(len(w))} m, spessore ${rNum(w.s * 100, 0)} cm)`, ml:len(w), tolleranza:false, geo:{a:w.a, b:w.b}});
  for (const w of nuovi) out.push({tipo:"muro_nuovo", titolo:`Muro rilevato non presente negli elaborati del titolo (${rNum(len(w))} m, spessore ${rNum(w.s * 100, 0)} cm)`, ml:len(w), tolleranza:false, geo:{a:w.a, b:w.b}});
  // aperture: centro entro 40 cm
  const usate = new Set();
  for (const o of leg.openings){ let bi = -1, bd = .4; ril.openings.forEach((q, i) => { const d = rtiDist(o.c, q.c); if (!usate.has(i) && d < bd){ bd = d; bi = i; } });
    if (bi < 0){ out.push({tipo:"apertura_chiusa", titolo:`${o.tipo === "finestra" ? "Finestra" : "Porta"} del titolo (larghezza ${rNum(o.w)} m) non presente nel rilievo`, tolleranza:false, geo:{c:o.c}}); continue; }
    usate.add(bi); const q = ril.openings[bi], d = o.w ? (q.w - o.w) / o.w * 100 : 0;
    if (Math.abs(q.w - o.w) >= .02) out.push({tipo:"apertura_misura", titolo:`${q.tipo === "finestra" ? "Finestra" : "Porta"}: larghezza ${rNum(q.w)} m rilevata contro ${rNum(o.w)} m del titolo (${d > 0 ? "+" : ""}${rNum(d, 1)}%)`, perc:d, tolleranza:Math.abs(d) <= tol, geo:{c:q.c}}); }
  ril.openings.forEach((q, i) => { if (!usate.has(i)) out.push({tipo:"apertura_nuova", titolo:`${q.tipo === "finestra" ? "Finestra" : "Porta"} rilevata (larghezza ${rNum(q.w)} m) non presente negli elaborati del titolo`, tolleranza:false, geo:{c:q.c}}); });
  return {superficieUtile:su, superficieTitolo:suLeg, tolleranzaPerc:tol, entro24maggio2024:opt.entro24maggio2024 !== false, allineamento:{rot:al.rot, dx:al.dx || 0, dy:al.dy || 0, cx:al.cx || 0, cy:al.cy || 0}, legittimo:leg, rilievo:ril,
    difformita:out, corrispondente:out.every(d => d.tolleranza)};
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
  if (conf){ note.push(`Confronto tra gli elaborati del titolo e il rilievo: superficie utile rilevata ${rNum(conf.superficieUtile)} m² (titolo ${rNum(conf.superficieTitolo)} m²); tolleranza costruttiva applicabile ${conf.tolleranzaPerc}% (art. 34-bis D.P.R. 380/2001, interventi ${conf.entro24maggio2024 ? "realizzati entro il 24/05/2024" : "successivi al 24/05/2024"}).`);
    for (const x of conf.difformita) note.push(`${x.titolo}${x.tolleranza ? ": rientra nelle tolleranze costruttive" : ": da valutare (non rientra nelle tolleranze costruttive)"}.`); }
  if (d.note) note.push(...String(d.note).split(/\n+/).map(x => rS(x, 4000)).filter(Boolean));
  note.push(st.ape.testo);
  for (const i of st.impianti) note.push(`Impianto ${FASC_IMPIANTI[i.impianto].toLowerCase()}: ${i.doc === "DiCo" ? "dichiarazione di conformità" : "dichiarazione di rispondenza"} del ${rData(i.data)}.`);
  for (const a of st.avvisi) note.push(a);
  for (const n of note) add("voce", n);
  add("nota", "Spazio dedicato alle osservazioni, note di dettaglio e a tutte le evidenze rilevate dal tecnico incaricato, inclusa l'indicazione della data di accesso agli uffici, gli ulteriori elementi a richiesta del notaio, dei vincoli, delle difformità non essenziali. Agibilità: dichiarare eventuale deposito, attestazione, dichiarazione sul silenzio assenso.");
  add("sotto", "D. CORRISPONDENZA");
  const corr = d.corrispondente ?? (conf ? conf.corrispondente : null);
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
  if (confronto) pages.push(rtiTavolaConfronto(confronto));
  pages.forEach((p, i) => p.items.push({t:"t", text:`Relazione tecnica integrata — bozza Pianta Libera — pag. ${i + 1}/${pages.length}`, x:p.w / 2, y:p.h - 8, size:7 * .3528, bold:false, color:[120, 120, 120], rot:0, align:"center"}));
  return pages;
}
/** Tavola A4 orizzontale: stato legittimo (tratteggio grigio), rilievo (nero), difformità (rosso demolito, verde nuovo). */
export function rtiTavolaConfronto(conf){
  const W = 297, H = 210, M = 15, items = [], L = conf.legittimo, R = conf.rilievo;
  const pts = [...L.walls, ...R.walls].flatMap(w => [w.a, w.b]); if (!pts.length) return {w:W, h:H, items};
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  const k = Math.min((W - 2 * M - 100) / (x1 - x0 || 1), (H - 2 * M - 30) / (y1 - y0 || 1)), T = p => [M + (p[0] - x0) * k, M + 16 + (p[1] - y0) * k];
  const seg = (a, b, stroke, lw, dash) => items.push({t:"p", sub:[{pts:[T(a), T(b)], closed:false}], stroke, lw, dash});
  for (const w of L.walls) seg(w.a, w.b, [150, 150, 150], .35, [1.2, .8]);
  for (const w of R.walls) seg(w.a, w.b, [20, 20, 20], .5);
  conf.difformita.forEach((d, i) => { const p = d.geo?.a ? [(d.geo.a[0] + d.geo.b[0]) / 2, (d.geo.a[1] + d.geo.b[1]) / 2] : d.geo?.c; if (p){ const q = T(p); items.push({t:"t", text:"D" + (i + 1), x:q[0] + 2, y:q[1] - 1.5, size:2.6, bold:true, color:[160, 30, 30], rot:0, align:"left"}); } });
  for (const d of conf.difformita){ if (d.geo?.a) seg(d.geo.a, d.geo.b, d.tipo === "muro_demolito" ? [200, 40, 40] : [30, 140, 60], 1.1);
    if (d.geo?.c){ const c = T(d.geo.c); items.push({t:"p", sub:[{pts:[[c[0] - 1.5, c[1] - 1.5], [c[0] + 1.5, c[1] - 1.5], [c[0] + 1.5, c[1] + 1.5], [c[0] - 1.5, c[1] + 1.5]], closed:true}], stroke:d.tipo === "apertura_chiusa" ? [200, 40, 40] : d.tipo === "apertura_nuova" ? [30, 140, 60] : [210, 140, 0], lw:.6}); } }
  const tx = (s, x, y, size, o = {}) => items.push({t:"t", text:s.replace(/m²/g, "mq"), x, y, size:size * .3528, bold:!!o.bold, color:o.color || [20, 20, 20], rot:0, align:"left"});
  tx("Confronto tra stato legittimo (elaborati del titolo) e rilievo", M, M + 2, 12, {bold:1});
  tx("Grigio tratteggiato: stato legittimo · Nero: rilievo · Rosso: demolito o chiuso · Verde: nuovo · Arancio: misura diversa", M, M + 8, 8, {color:[80, 80, 80]});
  conf.difformita.slice(0, 18).forEach((d, i) => tx(`D${i + 1} ${d.titolo}${d.tolleranza ? " (entro tolleranza)" : ""}`.slice(0, 120), W - M - 95, M + 20 + i * 5, 6.5, {color:d.tolleranza ? [80, 80, 80] : [160, 30, 30]}));
  tx(`Superficie utile rilevata ${rNum(conf.superficieUtile)} m² · tolleranza ${conf.tolleranzaPerc}% (art. 34-bis D.P.R. 380/2001)`, M, H - M + 2, 7.5, {color:[80, 80, 80]});
  return {w:W, h:H, items};
}

/* ---------- DXF R12 con layer separati: per AutoCAD (si salva poi in DWG) e ogni CAD ---------- */
export const RTI_LAYER = {LEGITTIMO_MURI:8, LEGITTIMO_APERTURE:9, RILIEVO_MURI:7, RILIEVO_APERTURE:4, RILIEVO_LOCALI:3, RILIEVO_TESTI:2, DIFF_DEMOLITO:1, DIFF_NUOVO:3, DIFF_APERTURE:30, DIFF_NOTE:6, CARTIGLIO:7};
export function rtiDXF(conf, titolo = "Confronto stato legittimo / rilievo"){
  const out = [], f = v => (+v).toFixed(4), used = new Set();
  const line = (lay, a, b) => { used.add(lay); out.push("0", "LINE", "8", lay, "10", f(a[0]), "20", f(-a[1]), "30", "0", "11", f(b[0]), "21", f(-b[1]), "31", "0"); };
  const text = (lay, p, h, s) => { used.add(lay); out.push("0", "TEXT", "8", lay, "10", f(p[0]), "20", f(-p[1]), "30", "0", "40", f(h), "1", String(s).replace(/[\r\n]+/g, " ").slice(0, 250)); };
  const muro = (lay, w) => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w.s / 2, ny = dx / l * w.s / 2;
    const q = [[w.a[0] + nx, w.a[1] + ny], [w.b[0] + nx, w.b[1] + ny], [w.b[0] - nx, w.b[1] - ny], [w.a[0] - nx, w.a[1] - ny]]; for (let i = 0; i < 4; i++) line(lay, q[i], q[(i + 1) % 4]); };
  const croce = (lay, c, r = .15) => { line(lay, [c[0] - r, c[1] - r], [c[0] + r, c[1] + r]); line(lay, [c[0] - r, c[1] + r], [c[0] + r, c[1] - r]); };
  for (const w of conf.legittimo.walls) muro("LEGITTIMO_MURI", w);
  for (const o of conf.legittimo.openings) croce("LEGITTIMO_APERTURE", o.c, Math.max(.1, o.w / 2));
  for (const w of conf.rilievo.walls) muro("RILIEVO_MURI", w);
  for (const o of conf.rilievo.openings) croce("RILIEVO_APERTURE", o.c, Math.max(.1, o.w / 2));
  for (const r of conf.rilievo.rooms){ r.pts.forEach((p, i) => line("RILIEVO_LOCALI", p, r.pts[(i + 1) % r.pts.length])); const c = rtiC(r.pts); text("RILIEVO_TESTI", c, .22, r.nome); text("RILIEVO_TESTI", [c[0], c[1] + .35], .16, rNum(rtiArea(r.pts)) + " mq"); }
  conf.difformita.forEach((d, i) => { const n = `D${i + 1}`;
    if (d.geo?.a){ const lay = d.tipo === "muro_demolito" ? "DIFF_DEMOLITO" : "DIFF_NUOVO"; line(lay, d.geo.a, d.geo.b); text("DIFF_NOTE", [(d.geo.a[0] + d.geo.b[0]) / 2, (d.geo.a[1] + d.geo.b[1]) / 2 - .25], .2, n); }
    else if (d.geo?.c){ croce("DIFF_APERTURE", d.geo.c, .3); text("DIFF_NOTE", [d.geo.c[0] + .35, d.geo.c[1]], .2, n); } });
  const pts = [...conf.rilievo.walls, ...conf.legittimo.walls].flatMap(w => [w.a, w.b]), xm = pts.length ? Math.min(...pts.map(p => p[0])) : 0, ym = pts.length ? Math.max(...pts.map(p => p[1])) : 0;
  text("CARTIGLIO", [xm, ym + 1.2], .3, titolo);
  conf.difformita.forEach((d, i) => text("CARTIGLIO", [xm, ym + 1.7 + i * .35], .18, `D${i + 1} ${d.titolo}${d.tolleranza ? " (entro tolleranza)" : ""}`));
  const head = ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "9", "$INSUNITS", "70", "6", "0", "ENDSEC",
    "0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LTYPE", "70", "1", "0", "LTYPE", "2", "CONTINUOUS", "70", "0", "3", "Continua", "72", "65", "73", "0", "40", "0.0", "0", "ENDTAB",
    "0", "TABLE", "2", "LAYER", "70", String(used.size + 1), "0", "LAYER", "2", "0", "70", "0", "62", "7", "6", "CONTINUOUS"];
  for (const n of used) head.push("0", "LAYER", "2", n, "70", "0", "62", String(RTI_LAYER[n] || 7), "6", "CONTINUOUS");
  head.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");
  return [...head, ...out, "0", "ENDSEC", "0", "EOF"].join("\n");
}

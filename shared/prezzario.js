/* ============================================================
   Prezzari (elenchi prezzi) — lettura dei file ufficiali, ricerca, proposte
   Funzioni pure, senza DOM: le usano l'editor (editor-src/079-cme.js) e i test (tests/cme.test.mjs).
   Formati: XLSX (Emilia-Romagna, Lombardia), ODS (Veneto), XML generico, CSV, elenco prezzi PriMus (.xpwe).
   Il file si legge nel dispositivo: non viene inviato a nessuno.
   ============================================================ */

/* ---------- numeri e testo ---------- */
/** «1.234,56» · «1234.56» · «12,5 %» · 12.5 → numero; null se non è un numero. */
export function parseNum(v){
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v ?? "").replace(/[€\s\u00a0%]/g, "");
  if (!s || !/\d/.test(s)) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  const n = Number(s); return Number.isFinite(n) ? n : null;
}
/** Arrotondamento al centesimo come sulla carta (18,025 → 18,03), senza l'errore dei numeri binari. */
export const cent = v => Math.round(Number(v + "e2")) / 100;
const XML_ENT = {amp:"&", lt:"<", gt:">", quot:'"', apos:"'"};
export function xmlText(s){ return String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (XML_ENT[e] ?? m)); }
export function xmlEsc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;"})[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); }
const dec = u8 => typeof u8 === "string" ? u8 : new TextDecoder("utf-8").decode(u8);

/** Unità di misura uniformate: m², m³, m, kg, t, n., h, a corpo. */
export function normUm(u){
  const s = String(u ?? "").toLowerCase().replace(/\s+/g, "").replace(/\.$/, "");
  if (/^(m2|mq|m²|metriquadri|metroquadro)$/.test(s)) return "m²";
  if (/^(m3|mc|m³|metricubi|metrocubo)$/.test(s)) return "m³";
  if (/^(m|ml|metro|metri|metrolineare)$/.test(s)) return "m";
  if (/^(n|nr|n°|num|cad|cadauno|pz|pezzi?|ognuno|caduno|n\.)$/.test(s)) return "n.";
  if (/^(kg|chilogrammi?)$/.test(s)) return "kg";
  if (/^(t|ton|tonnellat[ae])$/.test(s)) return "t";
  if (/^(h|ora|ore|hh)$/.test(s)) return "h";
  if (/^(acorpo|corpo|ac)$/.test(s)) return "a corpo";
  return String(u ?? "").trim().slice(0, 12);
}

/* ---------- tabelle: CSV, XLSX, ODS ---------- */
export function parseCSV(text){
  text = dec(text).replace(/^\ufeff/, "");
  const first = text.split(/\r?\n/, 1)[0], cnt = c => first.split(c).length;
  const d = [";", "\t", ","].sort((a, b) => cnt(b) - cnt(a))[0], rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (q){ if (c === '"'){ if (text[i + 1] === '"'){ cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === "") q = true;
    else if (c === d){ row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r"){ if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length){ row.push(cell); rows.push(row); }
  return rows;
}
const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
/** XLSX già decompresso (oggetto percorso → Uint8Array, es. fflate.unzipSync): righe del foglio più grande. */
export function readXlsx(files){
  const shared = [], ss = files["xl/sharedStrings.xml"];
  if (ss) for (const m of dec(ss).matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(xmlText([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join("")));
  const sheets = Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => files[b].length - files[a].length);
  if (!sheets.length) throw new Error("nel file XLSX non trovo fogli");
  const rows = [];
  for (const rm of dec(files[sheets[0]]).matchAll(/<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)){
    const row = [];
    for (const cm of (rm[1] || "").matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
      const attr = cm[1], body = cm[2] || "", r = attr.match(/\br="([A-Z]+)\d+"/), t = (attr.match(/\bt="(\w+)"/) || [])[1];
      const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      let val = "";
      if (t === "s") val = shared[+v] ?? "";
      else if (t === "inlineStr") val = xmlText([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(""));
      else if (v != null) val = t === "str" || t === "e" ? xmlText(v) : (t === "b" ? v : Number(v));
      row[r ? colIdx(r[1]) : row.length] = val;
    }
    rows.push(Array.from(row, x => x ?? ""));
  }
  return rows;
}
/** ODS già decompresso: righe della prima tabella (celle ripetute comprese, fino a 60 colonne). */
export function readOds(files){
  const x = dec(files["content.xml"] || ""), tab = x.match(/<table:table\b[\s\S]*?<\/table:table>/);
  if (!tab) throw new Error("nel file ODS non trovo tabelle");
  const rows = [];
  for (const rm of tab[0].matchAll(/<table:table-row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)){
    const row = [];
    for (const cm of (rm[2] || "").matchAll(/<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g)){
      const a = cm[1], rep = Math.min(+((a.match(/number-columns-repeated="(\d+)"/) || [])[1] || 1), 60);
      const num = (a.match(/office:value="([^"]+)"/) || [])[1];
      const txt = xmlText((cm[2] || "").replace(/<text:s\b[^>]*\/>/g, " ").replace(/<text:line-break\/>/g, " ").replace(/<\/text:p>\s*<text:p[^>]*>/g, " ").replace(/<[^>]+>/g, ""));
      for (let k = 0; k < rep && row.length < 60; k++) row.push(num != null && /float|percentage|currency/.test(a) ? Number(num) : txt);
    }
    const rep = Math.min(+((rm[1].match(/number-rows-repeated="(\d+)"/) || [])[1] || 1), 3);
    for (let k = 0; k < rep; k++) rows.push(row);
  }
  return rows;
}

/* ---------- dalla tabella alle voci ---------- */
const HEAD = {
  cod: /^(cod(ice|\.)?|tariffa|articolo|n\.?\s*(art|tar)|voce|cod\.?\s*voce|codice\s+(voce|articolo|tariffa))$/i,
  des: /descri|declarator|designazion|denominazion|indicazione/i,
  um:  /^(u\.?\s*m\.?|u\.?\s*mis(ura)?\.?|unit[aà](\s*di\s*misura)?|um)$/i,
  pr:  /prezz|importo|euro|€|valore|costo/i,
  mo:  /mano\s*d.?opera|^m\.?\s*d?\.?\s*o\.?\b|^mdo|incid/i,
};
const headCells = r => r.map(c => String(c ?? "").trim());
/** Trova la riga d'intestazione e le colonne (codice, descrizione, u.m., prezzo, % manodopera).
 *  Si cerca in tutto il file: molti prezzari (es. Emilia-Romagna) hanno prima un indice di centinaia di righe.
 *  Manodopera: se c'è la colonna «al netto di spese generali e utile» (es. «MDO SENZA 27,60%»), vale quella:
 *  è il costo della manodopera da tenere fuori dal ribasso (art. 41 c. 14 D.Lgs. 36/2023). */
export function detectColumns(rows){
  for (let i = 0; i < rows.length; i++){
    const r = headCells(rows[i]), f = re => r.findIndex(c => c && re.test(c));
    const cod = f(HEAD.cod), des = f(HEAD.des);
    if (cod < 0 || des < 0) continue;
    const pr = r.findIndex((c, k) => c && HEAD.pr.test(c) && !HEAD.mo.test(c) && k !== cod && k !== des);
    if (pr < 0) continue;
    const moCols = r.map((c, k) => c && HEAD.mo.test(c) && k !== pr && k !== des ? k : -1).filter(k => k >= 0);
    const moNet = moCols.find(k => /senza|netto|escl|s\.?\s*g\.?\s*e\s*u/i.test(r[k]));
    const um = r.findIndex((c, k) => c && HEAD.um.test(c) && k !== des);
    return {head:i, cod, des, um, pr, mo:moNet ?? moCols[0] ?? -1, moLabel:moNet != null ? r[moNet] : (moCols.length ? r[moCols[0]] : null)};
  }
  return null;
}
/** Tabella → voci. Le righe senza prezzo sono titoli: la loro descrizione introduce quella delle voci con codice che le continua
 *  (prezzari a struttura gerarchica, es. «D01.022» titolo → «D01.022.005» sottotitolo → «D01.022.005.a» voce).
 *  Una riga di solo testo continua il titolo (o la voce) che la precede. Le intestazioni ripetute si saltano. */
export function tableToVoci(rows, meta = {}){
  const c = detectColumns(rows); if (!c) throw new Error("non trovo le colonne codice, descrizione e prezzo");
  const titles = new Map(), voci = [], moVals = [], headTxt = headCells(rows[c.head]).join("|").toLowerCase();
  let last = null;   // ultima riga strutturale: {kind:"t", cod} oppure {kind:"v", v}
  let parte = "", nomeParte = false;   // «Parte G — OPERE IN AMBITO SANITARIO…»: sezioni del prezzario
  for (let i = c.head - 1; i >= Math.max(0, c.head - 8); i--){   // la Parte scritta subito sopra la prima intestazione
    const t = String(rows[i][c.des] ?? "").trim();
    if (/^parte\s+[A-Z0-9]{1,3}$/i.test(t)){ const n = String(rows[i + 1]?.[c.des] ?? "").trim(); parte = t + (n && i + 1 < c.head ? " — " + n : ""); break; }
  }
  for (let i = c.head + 1; i < rows.length; i++){
    const r = rows[i], cod = String(r[c.cod] ?? "").trim(), des = String(r[c.des] ?? "").replace(/\s+/g, " ").trim();
    if (!cod && !des) continue;
    if (headCells(r).join("|").toLowerCase() === headTxt || HEAD.cod.test(cod)) continue;            // intestazione ripetuta
    const pr = parseNum(r[c.pr]);
    if (!cod){                                                                                       // testo che continua la riga precedente
      if (/^parte\s+[A-Z0-9]{1,3}$/i.test(des)){ parte = des; nomeParte = true; last = null; continue; }
      if (nomeParte){ parte += " — " + des; nomeParte = false; continue; }
      // titoli di capitolo («A18. OPERE DA FALEGNAME») e «AVVERTENZE»: chiudono il gruppo, non si attaccano a nulla
      const letters = des.replace(/[^A-Za-zÀ-ÿ]/g, ""), upper = letters && letters === letters.toUpperCase() && letters.length > 3;
      if (/^[A-Z]{1,2}\d{1,2}\.\s/.test(des) || /^avvertenz/i.test(des) || (upper && last?.kind === "v")){ last = null; continue; }
      if (last?.kind === "t"){ const t = titles.get(last.cod); titles.set(last.cod, t ? t + " " + des : des); }
      else if (last?.kind === "v") last.v.des += " " + des, last.v.breve = (last.v.breve + " " + des).slice(0, 200);
      continue;
    }
    if (pr == null){ titles.set(cod, des); last = {kind:"t", cod}; nomeParte = false; continue; }
    // titoli genitori: i prefissi del codice («D01.022.005.a» → «D01.022.005», «D01.022», «D01»)
    const parents = [], parts = cod.split(/(?=[.\-/])/);
    for (let k = 1; k < parts.length; k++){ const pc = parts.slice(0, k).join(""), t = titles.get(pc); if (t && !des.toLowerCase().startsWith(t.toLowerCase().slice(0, 30))) parents.push(t); }
    const mo = c.mo >= 0 ? parseNum(r[c.mo]) : null; if (mo != null) moVals.push(mo);
    // descrizione breve leggibile: se la voce dice solo «spessore 30 cm», si premette l'inizio del titolo più vicino
    let near = (parents[parents.length - 1] || "").replace(/^[A-ZÀ-Ý0-9 ,.'’()-]{12,}?\s(?=[A-Z][a-zà-ÿ])/, "");
    if (near.length > 110) near = near.slice(0, 110).replace(/\s+\S*$/, "");
    const breve = des.length < 70 && near ? `${near}… ${des}` : des;
    const v = {codice:cod.slice(0, 40), des:[...parents, des].join(" — ").slice(0, 2000), breve:breve.slice(0, 200), um:normUm(c.um >= 0 ? r[c.um] : ""), prezzo:cent(pr), mo};
    if (parte) v.parte = parte.slice(0, 80);
    voci.push(v); last = {kind:"v", v}; nomeParte = false;
  }
  // manodopera scritta come frazione (0,25) invece che percentuale (25)
  const frac = moVals.length && moVals.every(v => v <= 1);
  for (const v of voci){
    v.mo = v.mo == null ? null : cent(frac ? v.mo * 100 : v.mo);
    // tariffe orarie della manodopera (es. RER «M01»): il prezzo è tutto costo del lavoratore, senza spese generali e utile
    if (v.mo == null && v.um === "h" && /^manodopera\b/i.test(v.des)){ v.mo = 100; v.nota = "tariffa oraria senza spese generali e utile d'impresa"; }
  }
  return {nome:meta.nome || "Prezzario", edizione:meta.edizione || "", fonte:meta.fonte || "", voci, moLabel:c.moLabel};
}

/* ---------- XML: PriMus (.xpwe) e generico ---------- */
/** Elenco prezzi da un file PriMus .xpwe (EPItem). */
export function readXpweEP(text){
  const x = dec(text), voci = [];
  for (const m of x.matchAll(/<EPItem\b[^>]*>([\s\S]*?)<\/EPItem>/g)){
    const g = t => xmlText((m[1].match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || "").trim();
    const pr = parseNum(g("Prezzo1")); if (pr == null) continue;
    voci.push({codice:(g("Tariffa") || g("Articolo")).slice(0, 40), des:(g("DesEstesa") || g("DesRidotta")).slice(0, 2000), breve:(g("DesRidotta") || g("DesEstesa")).slice(0, 200), um:normUm(g("UnMisura")), prezzo:pr, mo:parseNum(g("IncMDO") || g("IncMO"))});
  }
  return voci;
}
/** XML generico (es. Veneto, Lombardia): ogni elemento che ha tra i figli (o attributi) un codice, una descrizione e un prezzo è una voce. */
export function readXmlGeneric(text){
  const x = dec(text), voci = [];
  const leaf = /<([\w:.-]+)(\s[^>]*)?>([^<]*)<\/\1>/g;
  // si cercano blocchi «record»: elementi che contengono solo foglie
  for (const m of x.matchAll(/<([\w:.-]+)(\s[^>]*)?>((?:\s*<([\w:.-]+)(?:\s[^>]*)?>[^<]*<\/\4>\s*){3,})<\/\1>/g)){
    const f = {}; for (const l of m[3].matchAll(leaf)) f[l[1].replace(/^.*:/, "").toLowerCase()] = xmlText(l[3]).trim();
    for (const a of (m[2] || "").matchAll(/([\w:.-]+)="([^"]*)"/g)) f[a[1].replace(/^.*:/, "").toLowerCase()] ??= xmlText(a[2]);
    const k = re => Object.keys(f).find(n => re.test(n));
    const kc = k(/^(cod|codice|tariffa|articolo|id_?voce)/), kd = k(/descr|declarat/), kp = k(/prezz|importo|valore|euro/);
    if (!kc || !kd || !kp) continue; const pr = parseNum(f[kp]); if (pr == null) continue;
    const ku = k(/^(um|u_?m|unit)/), km = k(/manodop|^mo$|incid/);
    voci.push({codice:f[kc].slice(0, 40), des:f[kd].replace(/\s+/g, " ").slice(0, 2000), breve:f[kd].replace(/\s+/g, " ").slice(0, 200), um:normUm(ku ? f[ku] : ""), prezzo:pr, mo:km ? parseNum(f[km]) : null});
  }
  return voci;
}

/** Qualsiasi file di prezzario → {nome, edizione, voci}. «unzip» decomprime (fflate.unzipSync), «name» decide il formato. */
export function readPrezzario(name, bytes, unzip, meta = {}){
  const ext = String(name).toLowerCase().split(".").pop(); let voci;
  if (ext === "xlsx" || ext === "xlsm") voci = tableToVoci(readXlsx(unzip(bytes)), meta).voci;
  else if (ext === "ods") voci = tableToVoci(readOds(unzip(bytes)), meta).voci;
  else if (ext === "csv" || ext === "txt") voci = tableToVoci(parseCSV(bytes), meta).voci;
  else if (ext === "xpwe" || ext === "pwe") voci = readXpweEP(bytes);
  else if (ext === "xml") voci = readXmlGeneric(bytes);
  else if (ext === "xls") throw new Error("il vecchio formato .xls non si legge: aprilo e salvalo come .xlsx (o scarica la versione .xlsx/.ods)");
  else throw new Error("formato non riconosciuto: usa XLSX, ODS, XML, CSV o XPWE");
  if (!voci.length) throw new Error("nessuna voce con codice e prezzo nel file");
  const seen = new Set(); voci = voci.filter(v => v.codice && !seen.has(v.codice) && seen.add(v.codice));
  return {nome:meta.nome || String(name).replace(/\.[^.]+$/, "").slice(0, 80), edizione:meta.edizione || (String(name).match(/20\d\d/) || [""])[0], voci};
}

/* ---------- ricerca ---------- */
const STOP = new Set("a ad al alla alle allo ai agli anche che con col da dal dalla dalle dei del della delle dello di e ed fino fra gli i il in la le lo nei nel nella nelle o od per su sul sulla sulle tra un una uno compreso compresi compresa comprese ogni onere oneri ed ecc tipo tipi".split(" "));
const SYN = {mq:"m2", "m²":"m2", mc:"m3", ml:"m", mattoni:"laterizio", mattone:"laterizio", forati:"forato", piastrelle:"piastrella", ceramiche:"ceramica", pittura:"tinteggiatura", idropittura:"tinteggiatura", imbiancatura:"tinteggiatura",
  muro:"muratura", muri:"muratura", tramezzo:"tramezzatura", tramezzi:"tramezzatura", parete:"muratura", infisso:"serramento", infissi:"serramento", finestre:"finestra", serramenti:"serramento", tegole:"tegola", coppi:"coppo", parquet:"legno", gres:"gres", pavimenti:"pavimento", porte:"porta", tapparelle:"avvolgibile", tapparella:"avvolgibile", persiane:"persiana", cartongesso:"cartongesso", demolizione:"demolizion", rimozione:"rimozion"};
let SYN_ST = null;   // sinonimi sulle radici: valgono anche per i plurali («idropitture» = «idropittura»)
export function tokens(s){
  SYN_ST ??= Object.fromEntries(Object.entries(SYN).map(([k, v]) => [stem(k), stem(v)]));
  return String(s ?? "").toLowerCase().replace(/(\d)\s*[x×]\s*(?=\d)/g, "$1 x ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9²³]+/g, " ").split(" ")
    .filter(w => w && !STOP.has(w)).map(w => SYN[w] || w).map(stem).map(w => SYN_ST[w] || w);
}
function stem(w){
  if (/^\d/.test(w) || w.length <= 4) return w;
  return w.replace(/(azion[ei]|azion)$/, "azion").replace(/(ament[oi])$/, "ament").replace(/(ist[aei]|ich[ei]|ier[aei])$/, m => m.slice(0, -1)).replace(/[aeio]$/, "");
}
/** Indice BM25 sulle descrizioni (e sui pezzi del codice). */
export function buildIndex(voci){
  const docs = voci.map(v => { const t = tokens(v.des + " " + v.codice.replace(/[._/-]/g, " ")); const tf = new Map(); for (const w of t) tf.set(w, (tf.get(w) || 0) + 1); return {tf, len:t.length}; });
  const df = new Map(); for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  return {voci, docs, df, avg, N:docs.length};
}
/** Ricerca: a parole (BM25) o per codice (inizio del codice). Filtro facoltativo sull'unità di misura. */
export function search(ix, q, {limit = 20, um = null} = {}){
  const raw = String(q ?? "").trim(); if (!raw) return [];
  const okUm = v => !um || v.um === um;
  if (/^[\w.\-/]+$/.test(raw) && /\d/.test(raw)){   // un codice: nessuno spazio e almeno una cifra
    const p = raw.toLowerCase(), byCode = ix.voci.filter(v => v.codice.toLowerCase().startsWith(p) && okUm(v));
    if (byCode.length) return byCode.slice(0, limit).map(v => ({v, score:100}));
  }
  const qt = [...new Set(tokens(raw))], k1 = 1.2, b = .75, res = [];
  if (!qt.length) return [];
  ix.docs.forEach((d, i) => {
    let s = 0, hit = 0;
    for (const w of qt){ const f = d.tf.get(w); if (!f) continue; hit++; const idf = Math.log(1 + (ix.N - ix.df.get(w) + .5) / (ix.df.get(w) + .5)); s += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / ix.avg)); }
    if (s > 0 && okUm(ix.voci[i])) res.push({v:ix.voci[i], score:s * (.5 + .5 * hit / qt.length)});
  });
  // sovrapprezzi, demolizioni, noli e parti specialistiche: dopo, salvo che la domanda li chieda
  const chiede = NON_NUOVO.test(raw);
  for (const x of res){ if (!chiede && NON_NUOVO.test(inizi(x.v.des))) x.score *= .5; if (!PARTE_SPECIALE.test(raw)) x.score *= pesoParte(x.v.parte || ""); }
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}
/** «Descrivi il lavoro»: dalle parole si cercano le voci; i numeri con l'unità («18 mq», «12 ml», «3 porte») diventano una prima misura. */
export function assistente(ix, testo, opt = {}){
  const s = String(testo ?? ""), qty = [];
  for (const m of s.matchAll(/(\d+(?:[.,]\d+)?)\s*(mq|m2|m²|metri\s*quadri|mc|m3|m³|ml|metri|m\b|cad|pz|n\.?\b|porte|finestre)/gi)){
    const u = /porte|finestre|cad|pz|^n/i.test(m[2]) ? "n." : normUm(m[2].replace(/metri\s*quadri/i, "mq").replace(/^metri$/i, "m")); qty.push({q:parseNum(m[1]), um:u});
  }
  const q0 = qty[0];
  const words = s.replace(/(\d+(?:[.,]\d+)?)\s*(mq|m2|m²|mc|m3|m³|ml|m\b|cad|pz|n\.)/gi, " ");
  const hits = search(ix, words, {limit:opt.limit || 8, um:q0?.um && q0.um !== "n." ? q0.um : null});
  return {hits: hits.length ? hits : search(ix, words, {limit:opt.limit || 8}), quantita:q0 || null};
}

/* ---------- proposte per le quantità del modello (computo() di 050-tavole.js) ---------- */
/** Testo di ricerca e unità attesa per una riga del computo delle quantità; null = non è un lavoro da prezzare (arredi, volume doppio). */
export function queryForRow(row){
  const k = String(row.key), v = String(row.voce).toLowerCase(), m = v.match(/\(([^)]+)\)/), mat = m ? m[1] : "";
  if (k.startsWith("muro_v:")) return null;                                         // il volume ripete le stesse murature in m³
  if (k.startsWith("muro:")){ const sp = +k.split(":")[1]; return {q:`${sp <= .12 ? "tramezzatura" : "muratura"} ${mat} laterizio spessore ${Math.round(sp * 100)} cm`, um:"m²", must:/muratur|tramezz|parete|pareti/i}; }
  if (k.startsWith("fin:")){ const f = k.slice(4); return {q:/intonac|calce|civile/i.test(v) ? "intonaco civile pareti" : /piastrell|ceramic|gres|rivest|mosaic/.test(v) ? "rivestimento piastrelle ceramica pareti" : /legno|boiserie/.test(v) ? "rivestimento legno pareti" : /pietra|mattoncin/.test(v) ? "rivestimento pietra pareti" : `tinteggiatura idropittura pareti ${f === "bianco" ? "" : v.replace("finitura", "")}`, um:"m²"}; }
  if (k.startsWith("fin_e:")) return {q:/intonac|calce|civile/i.test(v) ? "intonaco esterno facciate" : /pietra|mattoncin|faccia a vista|klinker/.test(v) ? "rivestimento facciata pietra" : /legno/.test(v) ? "rivestimento facciata legno" : "tinteggiatura esterna facciate silossanica", um:"m²", must:/intonac|rivestim|tinteggiatur|pittur|rasatur/i};
  if (k.startsWith("pav:")) return {q:`pavimento ${v.replace("pavimento", "")}`, um:"m²", must:/paviment/i};
  if (k.startsWith("bat:")) return {q:`battiscopa ${v.replace(/battiscopa|h \d+ cm/g, "")}`, um:"m", must:/battiscopa|zoccolin/i};
  if (k === "soffitto") return {q:"tinteggiatura idropittura soffitti", um:"m²", must:/tinteggiatur|pittur/i};
  if (k === "controsoffitto") return {q:"controsoffitto cartongesso", um:"m²", must:/controsoffitt/i};
  if (k.startsWith("ap:door")){
    // larga almeno 90 e alta almeno 220: porta d'ingresso
    const d = k.match(/:(\d+):(\d+)$/);
    if (d && +d[1] >= 90 && +d[2] >= 220) return {q:"portoncino ingresso blindato", um:"n.", must:/portoncin|blindat|portone|porta d.ingresso|ingresso/i};
    return {q:`porta interna ${/scorrevol/.test(v) ? "scorrevole" : "battente"} legno`, um:"n.", must:/\bport[ae]\b|portoncin/i};
  }
  if (k.startsWith("ap:window")) return {q:`serramento finestra ${/scorrevol/.test(v) ? "scorrevole" : "battente"} vetrocamera`, um:"m²", must:/serrament|finestr|infiss/i};
  if (k.startsWith("osc:")) return {q:/persian/.test(v) ? "persiana legno" : "avvolgibile tapparella pvc", um:null, must:/avvolgib|persian|tapparell|scuri/i};
  if (k.startsWith("tetto:")) return {q:`manto copertura ${/coppi|coppo/.test(v) ? "coppi" : /lamier|metall/.test(v) ? "lamiera" : "tegole"}`, um:"m²", must:/manto|copertur/i};
  if (k === "ringhiera") return {q:"ringhiera parapetto ferro", um:null, must:/ringhier|parapett|balaustr/i};   // a metro o a peso (kg)
  if (k.startsWith("cor")) return {q:`${v}`, um:null};
  if (k.startsWith("scala:")) return {q:"scala gradini rivestimento", um:null};
  return null;                                                                       // arredi, luci, verde: non sono lavori
}
/** Voci proposte per una riga del modello (la prima è la consigliata); vuoto se non c'è nulla di compatibile. */
/** Voci che non sono una lavorazione nuova: demolizioni, rimozioni, sovrapprezzi, prove, noli, opere provvisionali, antincendio. */
export const NON_NUOVO = /demoliz|rimozion|smantell|smontagg|raschiatur|sverniciat|ricolloc|\bprove\b|\bprova\b|sovrapprezz|maggiorazion|\bnol[oi]\b|manutenzion|riparazion|revisione e restauro|tagliafuoco|\bREI\b|\bEI\s?\d|antincendio|protezione collettiva|cadute nel vuoto|anticaduta|linee? vita|provvisor|ponteggi|opere forestali|stradal/i;
/** Parti del prezzario per opere specialistiche. */
export const PARTE_SPECIALE = /sanitar|ospedal|forestal|marittim|fluvial|stradal|ferroviar|idraulic|agricol|verde|impiant|urbanizzaz|difesa del suolo/i;
const pesoParte = p => /impiant|forestal|urbanizzaz|difesa del suolo|stradal|ferroviar|marittim|fluvial|agricol/i.test(p) ? .4 : /sanitar|ospedal/i.test(p) ? .5 : 1;
/** Il verbo della lavorazione sta all'inizio di ogni livello della descrizione: «Demolizione di…», «Sovrapprezzo per…». */
const inizi = d => d.split(" — ").map(x => x.slice(0, 90)).join(" | ");
/** Voci proposte per una riga del modello (la prima è la consigliata); vuoto se non c'è nulla di compatibile.
 *  Le misure scritte nella domanda (es. «spessore 30 cm») premiano le voci con la stessa misura e penalizzano le altre. */
export function proposte(ix, row, limit = 3){
  const qf = queryForRow(row); if (!qf) return [];
  const um = qf.um || null, cand = search(ix, qf.q, {limit:Math.max(60, limit * 20), um}).filter(x => (!NON_NUOVO.test(inizi(x.v.des)) || NON_NUOVO.test(qf.q)) && (!qf.must || qf.must.test(inizi(x.v.des))));
  const sp = qf.q.match(/spessore (\d+) cm/);
  // varianti speciali non chieste dal modello: muri accoppiati con isolante, mosaici, effetti decorativi, tagliafuoco
  for (const x of cand) if (/accoppiat|con isolante|coibentat|mosaic|effetti decorativ|decorativ|klinker/i.test(inizi(x.v.des)) && !/isolant|mosaic|decorativ|klinker/i.test(qf.q)) x.score *= .5;
  // sistemi e formati speciali non chiesti: facciate ventilate e cappotti, mani di fondo, lastre e grandi formati (lato da 80 cm in su)
  for (const x of cand){ const d = inizi(x.v.des);
    if (/facciata ventilata|sistema di facciata|cappotto|termoisolant/i.test(d) && !/ventilat|cappotto|isolant/i.test(qf.q)) x.score *= .4;
    if (/^(fondo|primer|fissativ|aggrappant|isolante)|fondo riempitivo|mano di fondo/i.test(d) && !/fondo|primer/i.test(qf.q)) x.score *= .5;
    if (/^fin/.test(row.key) && (/\b([89]\d|1\d\d|2\d\d)(,\d+)?\s?x\s?\d|\d\s?x\s?([89]\d|1\d\d|2\d\d)\b|lastr[ae]|grande formato/i.test(d)) && !/lastr|grande formato/i.test(qf.q)) x.score *= .5; }
  // finiture, pavimenti, battiscopa e soffitti del modello sono interni: le voci «per esterni» vengono dopo
  if (/^(fin:|pav|bat|soffitto|controsoffitto)/.test(row.key)) for (const x of cand) if (/estern/i.test(inizi(x.v.des)) && !/estern/i.test(qf.q)) x.score *= .5;
  for (const x of cand) if (sp){
    const m = x.v.des.match(/sp(?:essore|\.)\s*(?:di\s*)?(\d+(?:[.,]\d+)?)\s*cm/gi);
    if (m){ const vals = m.map(t => parseNum(t.match(/(\d+(?:[.,]\d+)?)\s*cm/i)[1])); x.score *= vals.includes(+sp[1]) ? 1.8 : .5; }
  }
  return cand.sort((a, b) => b.score - a.score).slice(0, limit).map(x => ({...x, q:qf.q}));
}

/* ---------- prezzario dimostrativo ----------
   SINTETICO: codici e prezzi INVENTATI per provare l'editor senza il file della Regione.
   Non usarlo per computi veri: carica il prezzario ufficiale della tua Regione. */
const D = (codice, des, um, prezzo, mo) => ({codice, des, breve:des.split(" — ").pop(), um, prezzo, mo});
export const PREZZARIO_DEMO = {nome:"Prezzario DIMOSTRATIVO (codici e prezzi inventati)", edizione:"demo", demo:true, voci:[
  D("DEMO.01.001", "Demolizioni — Demolizione di muratura in laterizio di qualsiasi spessore, compreso il carico e il trasporto a discarica", "m³", 95.00, 62),
  D("DEMO.01.002", "Demolizioni — Rimozione di pavimento in piastrelle di ceramica e del sottofondo", "m²", 14.50, 70),
  D("DEMO.01.003", "Demolizioni — Rimozione di rivestimento in piastrelle di ceramica alle pareti", "m²", 11.80, 72),
  D("DEMO.02.010", "Murature — Muratura in laterizio forato spessore 8 cm per tramezzatura, con malta bastarda", "m²", 32.40, 48),
  D("DEMO.02.011", "Murature — Tramezzatura in laterizio forato spessore 10 cm, con malta bastarda", "m²", 36.90, 47),
  D("DEMO.02.012", "Murature — Tramezzatura in laterizio forato spessore 12 cm, con malta bastarda", "m²", 40.20, 46),
  D("DEMO.02.020", "Murature — Muratura in blocchi di laterizio porizzato spessore 25 cm, portante", "m²", 68.50, 41),
  D("DEMO.02.021", "Murature — Muratura in blocchi di laterizio porizzato spessore 30 cm, portante", "m²", 79.30, 40),
  D("DEMO.02.022", "Murature — Muratura in blocchi di laterizio porizzato spessore 38 cm, portante", "m²", 96.10, 39),
  D("DEMO.02.030", "Murature — Muratura in calcestruzzo armato spessore 30 cm, compresi casseri e ferro", "m²", 142.00, 45),
  D("DEMO.02.040", "Murature — Parete in cartongesso spessore 10 cm con doppia lastra e isolante", "m²", 47.60, 52),
  D("DEMO.03.001", "Intonaci — Intonaco civile per interni su pareti, rinzaffo, arriccio e stabilitura", "m²", 24.80, 63),
  D("DEMO.03.002", "Intonaci — Intonaco civile per esterni su pareti, a base di calce idraulica", "m²", 28.90, 61),
  D("DEMO.04.001", "Tinteggiature — Tinteggiatura con idropittura lavabile di pareti interne, due mani", "m²", 7.60, 74),
  D("DEMO.04.002", "Tinteggiature — Tinteggiatura con idropittura traspirante di soffitti, due mani", "m²", 8.40, 75),
  D("DEMO.04.003", "Tinteggiature — Tinteggiatura con pittura ai silicati di pareti esterne, due mani", "m²", 13.20, 66),
  D("DEMO.05.001", "Pavimenti — Pavimento in gres porcellanato 60x60 posato a colla su massetto", "m²", 58.70, 38),
  D("DEMO.05.002", "Pavimenti — Pavimento in piastrelle di ceramica monocottura 30x30 posato a colla", "m²", 44.30, 42),
  D("DEMO.05.003", "Pavimenti — Pavimento in legno prefinito di rovere a listoni, incollato", "m²", 86.40, 30),
  D("DEMO.05.004", "Pavimenti — Pavimento in marmo levigato e lucidato, lastre spessore 2 cm", "m²", 112.00, 34),
  D("DEMO.05.005", "Pavimenti — Pavimento in resina autolivellante spessore 3 mm", "m²", 62.00, 40),
  D("DEMO.05.010", "Pavimenti — Massetto in sabbia e cemento spessore 5 cm", "m²", 19.60, 55),
  D("DEMO.05.020", "Pavimenti — Battiscopa in legno h 8 cm fissato a colla e chiodi", "m", 9.80, 45),
  D("DEMO.05.021", "Pavimenti — Battiscopa in gres porcellanato h 8 cm posato a colla", "m", 11.40, 50),
  D("DEMO.06.001", "Rivestimenti — Rivestimento di pareti in piastrelle di ceramica 20x20 posate a colla", "m²", 49.90, 46),
  D("DEMO.06.002", "Rivestimenti — Rivestimento di pareti in lastre di pietra naturale", "m²", 98.00, 37),
  D("DEMO.07.001", "Controsoffitti — Controsoffitto in lastre di cartongesso su orditura metallica", "m²", 38.50, 49),
  D("DEMO.08.001", "Serramenti — Porta interna in legno tamburato a battente, cieca, 80x210, con telaio e ferramenta", "n.", 420.00, 18),
  D("DEMO.08.002", "Serramenti — Porta interna scorrevole a scomparsa in legno, con controtelaio, 80x210", "n.", 690.00, 22),
  D("DEMO.08.003", "Serramenti — Portoncino d'ingresso blindato classe 3, 90x210", "n.", 1480.00, 12),
  D("DEMO.08.010", "Serramenti — Serramento finestra in legno a battente con vetrocamera basso emissivo", "m²", 520.00, 16),
  D("DEMO.08.011", "Serramenti — Serramento finestra in PVC a battente con vetrocamera basso emissivo", "m²", 410.00, 15),
  D("DEMO.08.012", "Serramenti — Serramento scorrevole alzante in alluminio a taglio termico con vetrocamera", "m²", 640.00, 14),
  D("DEMO.08.020", "Serramenti — Persiana in legno a due ante, verniciata", "m²", 330.00, 20),
  D("DEMO.08.021", "Serramenti — Avvolgibile tapparella in PVC con cassonetto e comando a cinghia", "m²", 120.00, 25),
  D("DEMO.09.001", "Coperture — Manto di copertura in tegole di laterizio portoghesi su listelli", "m²", 42.00, 44),
  D("DEMO.09.002", "Coperture — Manto di copertura in coppi di laterizio", "m²", 58.00, 50),
  D("DEMO.09.003", "Coperture — Copertura in lamiera grecata coibentata", "m²", 49.00, 33),
  D("DEMO.10.001", "Opere in ferro — Ringhiera parapetto in ferro verniciato a disegno semplice h 100 cm", "m", 165.00, 35),
  D("DEMO.10.002", "Opere in ferro — Parapetto in vetro stratificato con profilo in alluminio", "m", 310.00, 20),
  D("DEMO.11.001", "Scale — Rivestimento di gradini in pietra, alzata e pedata", "n.", 145.00, 45),
]};

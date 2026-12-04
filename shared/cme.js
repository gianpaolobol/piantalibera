/* ============================================================
   Computo metrico estimativo (CME) — funzioni pure
   Voci da prezzario con righe di misura (come PriMus) e righe COLLEGATE alle quantità del modello
   (computo() di 050-tavole.js): se il progetto cambia, le quantità si aggiornano da sole.
   Quantità e importi li calcola il programma, mai un modello linguistico.
   Riferimenti: art. 41 c. 13–14 D.Lgs. 36/2023 (prezzari, manodopera); All. I.14 (analisi prezzi: spese generali 13–17 %, utile 10 %).
   ============================================================ */
import { xmlEsc, normUm } from "./prezzario.js";

export const CME_VER = 1;
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const str = (v, n) => String(v ?? "").slice(0, n);
const numOr = (v, d = null) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

export function cmeNew(){ return {v:CME_VER, prezzario:null, voci:[], sic:{pct:0, imp:null}, ribasso:0, ribassoSu:"lavori", seq:1}; }

/** Pulizia di un CME arrivato da un file o da un link (tipi, lunghezze, quantità massime). */
export function cmeClean(c){
  if (!c || typeof c !== "object") return cmeNew();
  const out = cmeNew();
  if (c.prezzario && typeof c.prezzario === "object") out.prezzario = {nome:str(c.prezzario.nome, 120), edizione:str(c.prezzario.edizione, 20), demo:!!c.prezzario.demo};
  out.sic = {pct:Math.min(20, Math.max(0, numOr(c.sic?.pct, 0))), imp:c.sic?.imp == null ? null : Math.max(0, numOr(c.sic.imp, 0))};
  out.ribasso = Math.min(80, Math.max(0, numOr(c.ribasso, 0)));
  out.ribassoSu = c.ribassoSu === "netto" ? "netto" : "lavori";
  if (c.doc && typeof c.doc === "object") out.doc = {committente:str(c.doc.committente, 120), luogo:str(c.doc.luogo, 120), progettista:str(c.doc.progettista, 120)};
  for (const v of (Array.isArray(c.voci) ? c.voci : []).slice(0, 3000)){
    if (!v || typeof v !== "object") continue;
    const voce = {id:str(v.id, 24) || "v" + out.seq, codice:str(v.codice, 40), des:str(v.des, 2000), breve:str(v.breve || v.des, 200), um:normUm(v.um), prezzo:r2(Math.max(0, numOr(v.prezzo, 0))), mo:v.mo == null ? null : Math.min(100, Math.max(0, numOr(v.mo, 0))), cap:str(v.cap, 80) || "Lavori", np:!!v.np,
      link:(Array.isArray(v.link) ? v.link : []).slice(0, 50).filter(l => l && typeof l.key === "string").map(l => ({key:str(l.key, 160), coeff:numOr(l.coeff, 1)})),
      misure:(Array.isArray(v.misure) ? v.misure : []).slice(0, 500).map(m => ({des:str(m?.des, 200), n:numOr(m?.n), a:numOr(m?.a), b:numOr(m?.b), h:numOr(m?.h)}))};
    if (v.analisi && typeof v.analisi === "object") voce.analisi = {sg:Math.min(30, Math.max(0, numOr(v.analisi.sg, 15))), ut:Math.min(30, Math.max(0, numOr(v.analisi.ut, 10))),
      righe:(Array.isArray(v.analisi.righe) ? v.analisi.righe : []).slice(0, 100).map(x => ({tipo:["mat", "mo", "nolo", "tra"].includes(x?.tipo) ? x.tipo : "mat", des:str(x?.des, 200), um:str(x?.um, 12), q:numOr(x?.q, 0), pu:numOr(x?.pu, 0)}))};
    out.voci.push(voce); out.seq++;
  }
  out.seq = Math.max(out.seq, numOr(c.seq, 1));
  return out;
}

/** Quantità di una riga di misura: prodotto dei campi scritti (parti uguali × lunghezza × larghezza × altezza/peso). Vuota = 0. */
export function misuraQ(m){
  const f = [m.n, m.a, m.b, m.h].filter(x => x != null && x !== "");
  return f.length ? f.reduce((p, x) => p * x, 1) : 0;
}
/** Quantità della voce: righe di misura + righe collegate al modello (quantità del modello × coefficiente). */
export function voceQ(v, qMap){
  let q = 0; for (const m of v.misure) q += misuraQ(m);
  for (const l of v.link){ const x = qMap?.get?.(l.key); if (x) q += x.q * (l.coeff ?? 1); }
  return r2(q);
}
/** Collegamenti a quantità che il modello non ha più (es. un muro eliminato): da segnalare, non da nascondere. */
export function linkMancanti(v, qMap){ return v.link.filter(l => !qMap?.has?.(l.key)); }

/** Prezzo da analisi: costo (materiali + manodopera + noli + trasporti) + spese generali + utile sul totale. */
export function analisiPrezzo(a){
  const tot = t => a.righe.filter(x => x.tipo === t).reduce((s, x) => s + (x.q || 0) * (x.pu || 0), 0);
  const costo = ["mat", "mo", "nolo", "tra"].reduce((s, t) => s + tot(t), 0), sg = costo * (a.sg ?? 15) / 100, ut = (costo + sg) * (a.ut ?? 10) / 100, prezzo = r2(costo + sg + ut);
  return {mat:r2(tot("mat")), mo:r2(tot("mo")), nolo:r2(tot("nolo")), tra:r2(tot("tra")), costo:r2(costo), sg:r2(sg), ut:r2(ut), prezzo, moPct:prezzo ? r2(tot("mo") / prezzo * 100) : 0};
}

/** Quadro economico: importi per voce e per capitolo, lavori, manodopera (art. 41 c. 14), sicurezza, ribasso sui soli lavori. */
export function quadro(c, qMap){
  const caps = new Map(), righe = [];
  let lavori = 0, mo = 0;
  for (const v of c.voci){
    const q = voceQ(v, qMap), imp = r2(q * v.prezzo), m = v.mo != null ? r2(imp * v.mo / 100) : 0;
    righe.push({v, q, imp, mo:m}); lavori += imp; mo += m;
    const k = v.cap || "Lavori", cp = caps.get(k) || {cap:k, imp:0, mo:0, n:0}; cp.imp += imp; cp.mo += m; cp.n++; caps.set(k, cp);
  }
  lavori = r2(lavori); mo = r2(mo);
  const sic = r2(c.sic?.imp != null ? c.sic.imp : lavori * (c.sic?.pct || 0) / 100);
  // art. 41 c. 14 D.Lgs. 36/2023: manodopera e sicurezza «scorporate» e indicate a parte. Sul ribasso le letture divergono:
  //  «lavori» (predefinito): ribasso sull'importo dei lavori comprensivo della manodopera, che resta indicata separatamente
  //             (orientamento di Consiglio di Stato e ANAC); «netto»: ribasso sui soli lavori meno manodopera (lettura letterale).
  //  La sicurezza non è mai soggetta a ribasso.
  const ribassabile = r2(c.ribassoSu === "netto" ? lavori - mo : lavori), ribasso = r2(ribassabile * (c.ribasso || 0) / 100);
  return {righe, capitoli:[...caps.values()].map(x => ({...x, imp:r2(x.imp), mo:r2(x.mo)})), lavori, mo, moPct:lavori ? r2(mo / lavori * 100) : 0, sic, ribassabile, ribasso, totale:r2(lavori + sic), aggiudicato:r2(lavori - ribasso + sic)};
}

/** Nuova voce dal prezzario (copia dei dati: il computo resta valido anche senza il file del prezzario). */
export function voceDaPrezzario(c, p, cap){
  const v = {id:"v" + (c.seq++), codice:p.codice, des:p.des, breve:p.breve || p.des.slice(0, 200), um:p.um, prezzo:p.prezzo, mo:p.mo ?? null, cap:cap || capDaDes(p.des), np:false, link:[], misure:[]};
  c.voci.push(v); return v;
}
const capDaDes = d => (String(d).split(" — ")[0] || "Lavori").slice(0, 80);
/** Nuovo prezzo (NP) con analisi: codice NP.nn. */
export function nuovoPrezzo(c, {des, um, cap, righe = [], sg = 15, ut = 10}){
  const n = c.voci.filter(v => v.np).length + 1, a = {sg, ut, righe}, ap = analisiPrezzo(a);
  const v = {id:"v" + (c.seq++), codice:`NP.${String(n).padStart(2, "0")}`, des, breve:des.slice(0, 200), um:normUm(um), prezzo:ap.prezzo, mo:ap.moPct, cap:cap || "Nuovi prezzi", np:true, analisi:a, link:[], misure:[]};
  c.voci.push(v); return v;
}

/** Collega le quantità del modello alle voci proposte. «scelte»: [{row, voce}] → una voce per codice, con più collegamenti. */
export function collegaModello(c, scelte){
  let nuove = 0, link = 0;
  for (const {row, voce} of scelte){
    let v = c.voci.find(x => x.codice === voce.codice && !x.np);
    if (!v){ v = voceDaPrezzario(c, voce, row.cat); nuove++; }
    if (!v.link.some(l => l.key === row.key)){ v.link.push({key:row.key, coeff:1}); link++; }
  }
  return {nuove, link};
}

/** Aggiornamento a un'altra edizione del prezzario: stesso codice → prezzo, descrizione e manodopera nuovi. I nuovi prezzi (NP) restano. */
export function aggiornaEdizione(c, nuovo){
  const by = new Map(nuovo.voci.map(v => [v.codice, v])), diff = [];
  for (const v of c.voci){ if (v.np) continue; const n = by.get(v.codice);
    if (!n){ diff.push({codice:v.codice, breve:v.breve, prima:v.prezzo, dopo:null, stato:"assente"}); continue; }
    if (n.prezzo !== v.prezzo || n.um !== v.um) diff.push({codice:v.codice, breve:v.breve, prima:v.prezzo, dopo:n.prezzo, stato:n.um !== v.um ? "unità cambiata" : "prezzo cambiato"});
    Object.assign(v, {prezzo:n.prezzo, des:n.des, breve:n.breve || v.breve, mo:n.mo ?? v.mo, um:n.um});
  }
  c.prezzario = {nome:nuovo.nome, edizione:nuovo.edizione, demo:!!nuovo.demo};
  return diff;
}

/* ---------- esportazioni ---------- */
const q2 = v => v.toLocaleString("it-IT", {minimumFractionDigits:2, maximumFractionDigits:2});
/** Righe del computo per tabella (CSV, XLSX): una riga per voce, poi le righe di misura e i collegamenti. */
export function tabella(c, qMap, voceModello = k => k){
  const Q = quadro(c, qMap), out = [["N.", "Codice", "Descrizione", "u.m.", "Quantità", "Prezzo €", "Importo €", "Manodopera %", "Manodopera €"]];
  let n = 0, cap = null;
  for (const r of Q.righe.slice().sort((a, b) => a.v.cap.localeCompare(b.v.cap, "it"))){
    if (r.v.cap !== cap){ cap = r.v.cap; out.push(["", "", cap.toUpperCase(), "", "", "", "", "", ""]); }
    out.push([++n, r.v.codice, r.v.des, r.v.um, r.q, r.v.prezzo, r.imp, r.v.mo ?? "", r.mo]);
    for (const m of r.v.misure) out.push(["", "", "   " + (m.des || "misura") + ` (${[m.n, m.a, m.b, m.h].map(x => x ?? "").join(" × ")})`, "", r2(misuraQ(m)), "", "", "", ""]);
    for (const l of r.v.link){ const x = qMap?.get?.(l.key); out.push(["", "", "   dal modello: " + (x ? voceModello(x) : "quantità non più presente") + (l.coeff !== 1 ? ` × ${l.coeff}` : ""), "", x ? r2(x.q * l.coeff) : 0, "", "", "", ""]); }
  }
  out.push([], ["", "", "Totale lavori", "", "", "", Q.lavori, "", Q.mo], ["", "", "Oneri della sicurezza (non soggetti a ribasso)", "", "", "", Q.sic, "", ""], ["", "", "TOTALE", "", "", "", Q.totale, "", ""]);
  return out;
}
export function toCSV(rows){
  const cell = v => typeof v === "number" ? q2(v).replace(/\./g, "") : `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n");
}
/** XLSX minimo (un foglio, numeri veri, testo inline): «zip» comprime (fflate.zipSync), «enc» codifica (fflate.strToU8). */
export function toXLSX(rows, zip, enc, sheet = "Computo"){
  const col = i => { let s = ""; i++; while (i){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };
  const data = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v === "" || v == null ? "" : typeof v === "number" ? `<c r="${col(ci)}${ri + 1}"${ri === 0 ? ' s="1"' : ""}><v>${v}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="inlineStr"${ri === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`).join("")}</row>`).join("");
  const files = {
    "[Content_Types].xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xmlEsc(sheet.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/><col min="3" max="3" width="80" customWidth="1"/><col min="4" max="9" width="13" customWidth="1"/></cols><sheetData>${data}</sheetData></worksheet>`,
  };
  const enc2 = {}; for (const [k, v] of Object.entries(files)) enc2[k] = enc(v);
  return zip(enc2);
}
/** PriMus (.xpwe): elenco prezzi (EPItem), voci del computo (VCItem) con le righe di misura (RGItem).
 *  Le righe collegate al modello diventano righe di misura con la quantità scritta («dal modello: …»). */
export function toXPWE(c, qMap, {titolo = "Computo", voceModello = k => k} = {}){
  const ep = [], vc = [], idOf = new Map(); let id = 1;
  for (const v of c.voci){ idOf.set(v.id, id);
    ep.push(`<EPItem ID="${id}"><TipoEP>0</TipoEP><Tariffa>${xmlEsc(v.codice)}</Tariffa><Articolo></Articolo><DesRidotta>${xmlEsc(v.breve)}</DesRidotta><DesEstesa>${xmlEsc(v.des)}</DesEstesa><DesBreve>${xmlEsc(v.breve.slice(0, 60))}</DesBreve><UnMisura>${xmlEsc(v.um)}</UnMisura><Prezzo1>${v.prezzo.toFixed(2)}</Prezzo1><IncSIC>0</IncSIC><IncMDO>${v.mo ?? 0}</IncMDO><IncMAT>0</IncMAT><IncATTR>0</IncATTR><Flags>0</Flags><Data>${new Date().toISOString().slice(0, 10)}</Data></EPItem>`); id++; }
  let n = 1;
  for (const v of c.voci){
    const rg = [];
    for (const m of v.misure) rg.push(`<RGItem ID="${rg.length + 1}"><Descrizione>${xmlEsc(m.des)}</Descrizione><PartiUguali>${m.n ?? ""}</PartiUguali><Lunghezza>${m.a ?? ""}</Lunghezza><Larghezza>${m.b ?? ""}</Larghezza><HPeso>${m.h ?? ""}</HPeso><Quantita>${r2(misuraQ(m))}</Quantita><Flags>0</Flags></RGItem>`);
    for (const l of v.link){ const x = qMap?.get?.(l.key); if (!x) continue; rg.push(`<RGItem ID="${rg.length + 1}"><Descrizione>${xmlEsc("dal modello: " + voceModello(x))}</Descrizione><PartiUguali>${l.coeff !== 1 ? l.coeff : ""}</PartiUguali><Lunghezza></Lunghezza><Larghezza></Larghezza><HPeso>${r2(x.q)}</HPeso><Quantita>${r2(x.q * l.coeff)}</Quantita><Flags>0</Flags></RGItem>`); }
    vc.push(`<VCItem ID="${n++}"><IDEP>${idOf.get(v.id)}</IDEP><Quantita>${voceQ(v, qMap)}</Quantita><DataMis>${new Date().toISOString().slice(0, 10)}</DataMis><Flags>0</Flags><PweVCMisure>${rg.join("")}</PweVCMisure></VCItem>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<PweDocumento><CopyRight>Pianta Libera</CopyRight><TipoDocumento>1</TipoDocumento><TipoFormato>XMLPwe</TipoFormato><Versione>1</Versione><PweDatiGenerali><PweDGProgetto><PweDGDatiGenerali><Oggetto>${xmlEsc(titolo)}</Oggetto><Comune></Comune><Provincia></Provincia><Committente></Committente><Impresa></Impresa><ParteOpera></ParteOpera></PweDGDatiGenerali></PweDGProgetto></PweDatiGenerali><PweMisurazioni><PweElencoPrezzi>${ep.join("")}</PweElencoPrezzi><PweVociComputo>${vc.join("")}</PweVociComputo></PweMisurazioni></PweDocumento>\n`;
}

/* ============================================================
   Computo metrico estimativo — documento A4 (stampa / PDF) ed Excel impaginato
   Usa la base comune shared/documento-a4.js. Titolo dell'intervento = nome del progetto di Pianta Libera.
   ============================================================ */
import { quadro, misuraQ } from "./cme.js";
import { xmlEsc } from "./prezzario.js";
import { hx, n2, n3, eu, dataIt, documentoA4 } from "./documento-a4.js";

/** Voci ordinate per capitolo, con il numero d'ordine che compare in computo ed elenco prezzi. */
function ordina(c, qMap){
  const Q = quadro(c, qMap), righe = Q.righe.slice().sort((a, b) => a.v.cap.localeCompare(b.v.cap, "it") || a.v.codice.localeCompare(b.v.codice, "it"));
  righe.forEach((r, i) => r.n = i + 1);
  return {Q, righe};
}
const capitoliDi = righe => { const m = new Map(); for (const r of righe){ const k = r.v.cap || "Lavori"; m.set(k, [...(m.get(k) || []), r]); } return [...m.entries()]; };

/** Dati della testata: intestazione del computo (committente, luogo, progettista), prezzario, data. */
export function datiTestata(c, opt = {}){
  const d = c.doc || {}, pz = c.prezzario;
  return [["Committente", d.committente], ["Luogo dell'intervento", d.luogo], ["Progettista", d.progettista],
    ["Prezzario di riferimento", pz ? `${pz.nome}${pz.edizione ? " — edizione " + pz.edizione : ""}${pz.demo ? " (dimostrativo: prezzi inventati)" : ""}` : ""],
    ["Data", opt.data || dataIt()]];
}

/** Pagina A4 completa del computo metrico estimativo. «voceModello» descrive una quantità del modello collegata. */
export function computoDocumento(c, qMap, opt = {}){
  const titolo = (opt.titolo || "Progetto senza nome").trim(), lab = opt.voceModello || (x => x.voce);
  const {Q, righe} = ordina(c, qMap), caps = capitoliDi(righe);
  const misure = r => [
    ...r.v.misure.map(m => `<tr class="sub"><td></td><td class="des" colspan="2">${hx(m.des || "misura")}</td><td class="num">${[m.n, m.a, m.b, m.h].some(x => x != null) ? [m.n, m.a, m.b, m.h].map(x => x == null ? "–" : n3(x)).join(" × ") : ""}</td><td class="num">${n2(misuraQ(m))}</td><td></td><td></td></tr>`),
    ...r.v.link.map(l => { const x = qMap?.get?.(l.key); return `<tr class="sub"><td></td><td class="des" colspan="2">dal modello: ${hx(x ? lab(x) : "quantità non più presente")}</td><td class="num">${x && l.coeff !== 1 ? `${n2(x.q)} × ${n3(l.coeff)}` : ""}</td><td class="num">${x ? n2(x.q * l.coeff) : "0,00"}</td><td></td><td></td></tr>`; }),
  ].join("");
  const computo = caps.map(([cap, rr], k) => `<tbody class="capitolo"><tr class="cap"><td colspan="7">Capitolo ${k + 1} · ${hx(cap)}</td></tr>` + rr.map(r => `<tr><td class="num">${r.n}</td><td class="cod">${hx(r.v.codice)}</td><td>${hx(r.v.breve)}${r.v.np ? ' <b>(nuovo prezzo)</b>' : ""}</td><td>${hx(r.v.um)}</td><td class="num">${n2(r.q)}</td><td class="num">${n2(r.v.prezzo)}</td><td class="num">${n2(r.imp)}</td></tr>${misure(r)}`).join("")
    + `<tr class="tot chiudi"><td class="etich" colspan="6">Totale capitolo ${k + 1} · <b>${hx(cap)}</b></td><td class="num">${eu(rr.reduce((s, r) => s + r.imp, 0))}</td></tr><tr class="spazio"><td colspan="7"></td></tr></tbody>`).join("");
  const riep = Q.capitoli.slice().sort((a, b) => a.cap.localeCompare(b.cap, "it"));
  const quadroRighe = [
    ["A", "Importo dei lavori", Q.lavori, ""],
    ["", `di cui costi della manodopera, indicati a parte (art. 41 c. 14 D.Lgs. 36/2023) — ${n2(Q.moPct)} %`, Q.mo, "sub"],
    ["B", `Oneri della sicurezza, non soggetti a ribasso${c.sic?.pct ? ` (${n2(c.sic.pct)} % dei lavori)` : ""}`, Q.sic, ""],
    ["A + B", "Importo complessivo dei lavori", Q.totale, "grande"],
    ...(c.ribasso ? [["", `Ribasso d'asta del ${n2(c.ribasso)} % su ${c.ribassoSu === "netto" ? "lavori meno manodopera" : "tutti i lavori"}`, -Q.ribasso, "sub"], ["", "Importo dopo il ribasso", Q.aggiudicato, "tot"]] : []),
  ];
  const elenco = righe.map(r => `<tr><td class="num">${r.n}</td><td class="cod">${hx(r.v.codice)}</td><td>${hx(r.v.des)}${r.v.np && r.v.analisi ? `<div class="desc">Nuovo prezzo da analisi: costo ${n2(r.v.analisi.righe.reduce((s, x) => s + (x.q || 0) * (x.pu || 0), 0))} € + spese generali ${n2(r.v.analisi.sg)} % + utile ${n2(r.v.analisi.ut)} %</div>` : ""}</td><td>${hx(r.v.um)}</td><td class="num">${n2(r.v.prezzo)}</td><td class="num">${r.v.mo == null ? "–" : n2(r.v.mo)}</td></tr>`).join("");
  const corpo = `
<h2><span class="n">1</span>Computo metrico estimativo</h2>
<table><colgroup><col style="width:7mm"><col style="width:24mm"><col><col style="width:10mm"><col style="width:19mm"><col style="width:19mm"><col style="width:23mm"></colgroup>
<thead><tr><th class="num">N.</th><th>Codice</th><th>Descrizione</th><th>U.M.</th><th class="num">Quantità</th><th class="num">Prezzo unit. (€)</th><th class="num">Importo (€)</th></tr></thead>
${computo || `<tbody><tr><td colspan="7">Nessuna voce.</td></tr></tbody>`}
<tbody><tr class="grande"><td colspan="6">Totale lavori (somma dei capitoli)</td><td class="num">${eu(Q.lavori)}</td></tr></tbody></table>
<p class="nota">Le righe «dal modello» sono quantità misurate sul modello di Pianta Libera e collegate: si aggiornano quando il progetto cambia. Prezzi e importi in euro, IVA esclusa.</p>

<h2><span class="n">2</span>Riepilogo per capitoli</h2>
<table><thead><tr><th>Capitolo</th><th class="num">Voci</th><th class="num">Manodopera (€)</th><th class="num">Importo (€)</th><th class="num">Incidenza</th></tr></thead>
<tbody>${riep.map(x => `<tr><td>${caps.findIndex(([k]) => k === x.cap) + 1} · ${hx(x.cap)}</td><td class="num">${x.n}</td><td class="num">${n2(x.mo)}</td><td class="num">${n2(x.imp)}</td><td class="num">${Q.lavori ? n2(x.imp / Q.lavori * 100) + " %" : "–"}</td></tr>`).join("")}
<tr class="tot"><td>Totale</td><td class="num">${righe.length}</td><td class="num">${n2(Q.mo)}</td><td class="num">${n2(Q.lavori)}</td><td class="num">100,00 %</td></tr></tbody></table>

<h2><span class="n">3</span>Quadro economico</h2>
<table><colgroup><col style="width:14mm"><col><col style="width:32mm"></colgroup>
<thead><tr><th></th><th>Voce</th><th class="num">Importo (€)</th></tr></thead>
<tbody>${quadroRighe.map(([k, t, v, cl]) => `<tr${cl ? ` class="${cl}"` : ""}><td>${hx(k)}</td><td>${hx(t)}</td><td class="num">${v < 0 ? "− " + eu(-v) : eu(v)}</td></tr>`).join("")}</tbody></table>
<p class="nota">Importi IVA esclusa. Le somme a disposizione dell'amministrazione (spese tecniche, imprevisti, IVA) non sono comprese.</p>

<section class="nuovo"><h2><span class="n">4</span>Elenco prezzi unitari</h2>
<table><colgroup><col style="width:7mm"><col style="width:24mm"><col><col style="width:10mm"><col style="width:19mm"><col style="width:16mm"></colgroup>
<thead><tr><th class="num">N.</th><th>Codice</th><th>Descrizione</th><th>U.M.</th><th class="num">Prezzo (€)</th><th class="num">Manod. %</th></tr></thead>
<tbody>${elenco}</tbody></table>
<p class="nota">Manodopera: incidenza del costo del lavoro sul prezzo, al netto di spese generali e utile d'impresa, come indicata dal prezzario.</p></section>

<div class="firme"><div>Luogo e data</div><div>Il progettista${c.doc?.progettista ? " — " + hx(c.doc.progettista) : ""}</div></div>`;
  return documentoA4({tipo:"Computo metrico estimativo", titolo, dati:datiTestata(c, opt), corpo, piede:`Computo metrico estimativo — ${titolo}`});
}

/* ---------- Excel impaginato: titolo, valuta, stampa A4 ---------- */
/** XLSX del computo pronto da stampare in A4: testata con titolo dell'intervento, formato euro, righe d'intestazione ripetute. */
export function computoXLSX(c, qMap, opt, zip, enc){
  const titolo = (opt.titolo || "Progetto senza nome").trim(), lab = opt.voceModello || (x => x.voce);
  const {Q, righe} = ordina(c, qMap), caps = capitoliDi(righe);
  // stili: 0 normale, 1 intestazione, 2 titolo, 3 sottotitolo, 4 euro, 5 numero, 6 testo a capo, 7 euro grassetto, 8 capitolo, 9 misura, 10 etichetta grassetto, 11 percentuale
  const R = []; const row = (cells, ht) => R.push({cells, ht});
  row([{v:"COMPUTO METRICO ESTIMATIVO", s:3}]); row([{v:titolo, s:2}], 26);
  for (const [k, v] of datiTestata(c, opt)) if (v) row([{v:k, s:3}, {v, s:0}]);
  row([]);
  const HEAD = R.length + 1;
  row(["N.", "Codice", "Descrizione", "U.M.", "Quantità", "Prezzo unit. (€)", "Importo (€)", "Manodopera (€)"].map(v => ({v, s:1})), 30);
  for (const [k, [cap, rr]] of caps.entries()){
    row([{v:"", s:8}, {v:"", s:8}, {v:`CAPITOLO ${k + 1} · ${cap.toUpperCase()}`, s:8}, ...Array(5).fill({v:"", s:8})], 20);
    for (const r of rr){
      row([{v:r.n, s:5}, {v:r.v.codice, s:10}, {v:r.v.breve, s:6}, {v:r.v.um}, {v:r.q, s:5}, {v:r.v.prezzo, s:4}, {v:r.imp, s:4}, {v:r.mo, s:4}]);
      for (const m of r.v.misure) row([{v:""}, {v:""}, {v:`   ${m.des || "misura"}  (${[m.n, m.a, m.b, m.h].map(x => x == null ? "–" : n3(x)).join(" × ")})`, s:9}, {v:""}, {v:misuraQ(m), s:5}]);
      for (const l of r.v.link){ const x = qMap?.get?.(l.key); row([{v:""}, {v:""}, {v:`   dal modello: ${x ? lab(x) : "quantità non più presente"}${l.coeff !== 1 ? ` × ${n3(l.coeff)}` : ""}`, s:9}, {v:""}, {v:x ? x.q * l.coeff : 0, s:5}]); }
    }
    row([{v:"", s:12}, {v:"", s:12}, {v:`Totale capitolo ${k + 1} · ${cap}`, s:13}, {v:"", s:12}, {v:"", s:12}, {v:"", s:12}, {v:rr.reduce((s, r) => s + r.imp, 0), s:7}, {v:rr.reduce((s, r) => s + r.mo, 0), s:14}]);
    row([]);
  }
  row([]);
  row([{v:""}, {v:""}, {v:"Totale lavori", s:10}, {v:""}, {v:""}, {v:""}, {v:Q.lavori, s:7}, {v:Q.mo, s:7}]);
  row([{v:""}, {v:""}, {v:`di cui manodopera (${n2(Q.moPct)} %), indicata a parte — art. 41 c. 14 D.Lgs. 36/2023`}, {v:""}, {v:""}, {v:""}, {v:Q.mo, s:4}]);
  row([{v:""}, {v:""}, {v:"Oneri della sicurezza (non soggetti a ribasso)"}, {v:""}, {v:""}, {v:""}, {v:Q.sic, s:4}]);
  row([{v:""}, {v:""}, {v:"IMPORTO COMPLESSIVO DEI LAVORI", s:10}, {v:""}, {v:""}, {v:""}, {v:Q.totale, s:7}]);
  if (c.ribasso){ row([{v:""}, {v:""}, {v:`Ribasso d'asta ${n2(c.ribasso)} %`}, {v:""}, {v:""}, {v:""}, {v:-Q.ribasso, s:4}]); row([{v:""}, {v:""}, {v:"Importo dopo il ribasso", s:10}, {v:""}, {v:""}, {v:""}, {v:Q.aggiudicato, s:7}]); }
  row([]); row([{v:""}, {v:""}, {v:"Importi in euro, IVA esclusa.", s:9}]);
  const col = i => String.fromCharCode(65 + i);
  const data = R.map((r, ri) => `<row r="${ri + 1}"${r.ht ? ` ht="${r.ht}" customHeight="1"` : ""}>${(r.cells || []).map((c0, ci) => { const x = typeof c0 === "object" && c0 !== null ? c0 : {v:c0}; const s = x.s ? ` s="${x.s}"` : "", ref = `${col(ci)}${ri + 1}`;
    if (x.v === "" || x.v == null) return x.s ? `<c r="${ref}"${s}/>` : "";
    return typeof x.v === "number" ? `<c r="${ref}"${s}><v>${Math.round(x.v * 1e4) / 1e4}</v></c>` : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xmlEsc(x.v)}</t></is></c>`; }).join("")}</row>`).join("");
  const foot = xmlEsc(`&L&8Computo metrico estimativo — ${titolo.replace(/&/g, "&&")}&R&8Pagina &P di &N`);
  const files = {
    "[Content_Types].xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Computo" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">Computo!$${HEAD}:$${HEAD}</definedName></definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="0.00&quot; %&quot;"/></numFmts>
<fonts count="7"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="9"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="16"/><color rgb="FF1D2330"/><name val="Georgia"/></font><font><b/><sz val="9"/><color rgb="FF1F5F4F"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><i/><sz val="8"/><color rgb="FF646B77"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FF1F5F4F"/><name val="Arial"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F5F4F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7F0ED"/></patternFill></fill></fills>
<borders count="3"><border/><border><bottom style="thin"><color rgb="FFD9DCE1"/></bottom></border><border><top style="thin"><color rgb="FF1D2330"/></top></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="15"><xf/>
<xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
<xf fontId="2" applyFont="1"/>
<xf fontId="3" applyFont="1"/>
<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="165" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="164" fontId="4" borderId="2" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf fontId="6" fillId="3" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
<xf fontId="5" applyFont="1" applyAlignment="1"><alignment wrapText="1"/></xf>
<xf fontId="4" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="166" applyNumberFormat="1"/>
<xf borderId="2" applyBorder="1"/>
<xf fontId="4" borderId="2" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="164" borderId="2" applyNumberFormat="1" applyBorder="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml":`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${HEAD}" topLeftCell="A${HEAD + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="5" customWidth="1"/><col min="2" max="2" width="15" customWidth="1"/><col min="3" max="3" width="60" customWidth="1"/><col min="4" max="4" width="6" customWidth="1"/><col min="5" max="8" width="14" customWidth="1"/></cols><sheetData>${data}</sheetData><printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.4" top="0.6" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>${foot}</oddFooter></headerFooter></worksheet>`,
  };
  const out = {}; for (const [k, v] of Object.entries(files)) out[k] = enc(v);
  return zip(out);
}

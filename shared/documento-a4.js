/* ============================================================
   Documento A4 da stampare o salvare in PDF — base comune dei documenti economici
   (computo metrico estimativo, elenco prezzi, quadro economico, capitolati).
   Funzioni pure: restituiscono una pagina HTML completa, senza script, pronta per la stampa
   (l'editor la stampa in un riquadro nascosto; i test la trasformano in PDF con Playwright).
   ============================================================ */

/** Testo sicuro dentro l'HTML del documento. */
export function hx(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[c]); }
const NF2 = new Intl.NumberFormat("it-IT", {minimumFractionDigits:2, maximumFractionDigits:2, useGrouping:"always"});
const NF3 = new Intl.NumberFormat("it-IT", {minimumFractionDigits:0, maximumFractionDigits:3, useGrouping:"always"});
/** 1234.5 → «1.234,50» (importi e prezzi, sempre due decimali). */
export const n2 = v => NF2.format(Number(v) || 0);
/** 1234.5 → «1.234,50 €» (con la valuta, per totali e riepiloghi). */
export const eu = v => n2(v) + " €";
/** Misure: fino a tre decimali, senza zeri inutili. */
export const n3 = v => v == null || v === "" ? "" : NF3.format(Number(v));
/** Data in italiano: «4 dicembre 2026». */
export const dataIt = (d = new Date()) => new Intl.DateTimeFormat("it-IT", {day:"numeric", month:"long", year:"numeric"}).format(d);

/** Caratteri: Archivo (testo e cifre incolonnate), Source Serif 4 (titoli). Se non arrivano, valgono quelli di sistema. */
export const FONT_LINK = "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600&display=swap";

/** Foglio di stile A4 comune: margini, intestazione e piè di pagina ripetuti, tabelle che non si spezzano male. */
export function stileA4(piede = ""){
  return `@page{size:A4 portrait;margin:17mm 14mm 18mm 16mm;
  @bottom-left{content:"${String(piede).replace(/["\\]/g, "").slice(0, 120)}";font:400 7.5pt Archivo,Arial,sans-serif;color:#7a7f87}
  @bottom-right{content:"Pagina " counter(page) " di " counter(pages);font:400 7.5pt Archivo,Arial,sans-serif;color:#7a7f87}}
:root{--ink:#1d2330;--muted:#646b77;--line:#d9dce1;--soft:#f3f4f6;--accent:#1f5f4f;--accent-soft:#e7f0ed}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;color:var(--ink);font:400 9pt/1.4 Archivo,"Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums}
.pagina{max-width:180mm;margin:0 auto}
h1,h2,h3{font-family:"Source Serif 4",Georgia,"Times New Roman",serif;font-weight:600;color:var(--ink);margin:0}
.testata{border-bottom:2pt solid var(--accent);padding:0 0 5mm;margin:0 0 6mm}
.testata .tipo{font:600 8pt Archivo,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin:0 0 2.5mm}
.testata h1{font-size:21pt;line-height:1.15;margin:0 0 3mm}
.dati{display:grid;grid-template-columns:auto 1fr;gap:1mm 5mm;font-size:8.5pt;margin:0}
.dati dt{color:var(--muted)} .dati dd{margin:0}
h2{font-size:12.5pt;margin:8mm 0 3mm;padding:0 0 1.5mm;border-bottom:.6pt solid var(--line);break-after:avoid}
h2 .n{color:var(--accent);margin-right:2mm}
table{width:100%;border-collapse:collapse;font-size:8pt}
thead{display:table-header-group}
th{font:600 7pt Archivo,Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:var(--accent);text-align:left;padding:1.6mm 1.6mm;vertical-align:bottom}
td{padding:1.4mm 1.6mm;border-bottom:.4pt solid var(--line);vertical-align:top}
tr{break-inside:avoid}
.num{text-align:right;white-space:nowrap}
.cod{font-weight:600;white-space:nowrap}
.cap td{background:var(--accent-soft);font-weight:700;color:var(--accent);text-transform:uppercase;letter-spacing:.04em;font-size:7.8pt;border-bottom:none;border-left:2.4pt solid var(--accent);padding-top:1.6mm;padding-bottom:1.6mm}
.cap td .k{display:inline-block;min-width:6mm}
tbody.capitolo{break-inside:auto}
.spazio td{border:none;height:5mm;padding:0}
.sub td{border-bottom:none;padding-top:.3mm;padding-bottom:.3mm;color:var(--muted);font-size:7.3pt}
.sub td.des{padding-left:5mm;font-style:italic}
.tot td{font-weight:600;background:none;border-top:.8pt solid var(--ink);border-bottom:none;padding-top:1.4mm}
.tot td.etich{text-align:right;color:var(--muted);font-weight:500}
.tot td.etich b{color:var(--ink);font-weight:600}
.tot.chiudi td{border-bottom:none}
.grande td{font-size:9.5pt;font-weight:700;background:var(--accent-soft);border-top:.8pt solid var(--accent)}
.desc{font-size:7.3pt;color:var(--muted);margin-top:.6mm}
.nota{font-size:7.5pt;color:var(--muted);margin:2.5mm 0 0}
.firme{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin:16mm 0 0;break-inside:avoid}
.firme div{border-top:.6pt solid var(--ink);padding-top:1.5mm;font-size:8pt;color:var(--muted)}
.nuovo{break-before:page}
@media screen{body{background:#e9ebee}.pagina{background:#fff;padding:16mm;margin:8mm auto;box-shadow:0 1px 6px rgba(0,0,0,.15)}}`;
}

/** Pagina completa: testata con tipo di documento, titolo dell'intervento e dati; poi il corpo. */
export function documentoA4({tipo, titolo, dati = [], corpo, piede}){
  const d = dati.filter(([, v]) => v != null && String(v).trim() !== "");
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${hx(tipo)} — ${hx(titolo)}</title>
<link rel="stylesheet" href="${FONT_LINK}"><style>${stileA4(piede ?? `${tipo} — ${titolo}`)}</style></head>
<body><main class="pagina"><header class="testata"><p class="tipo">${hx(tipo)}</p><h1>${hx(titolo)}</h1>${d.length ? `<dl class="dati">${d.map(([k, v]) => `<dt>${hx(k)}</dt><dd>${hx(v)}</dd>`).join("")}</dl>` : ""}</header>
${corpo}</main></body></html>`;
}

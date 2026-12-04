/* ============================================================
   Pianta 2D per l'annuncio: locali colorati per tipo, muri pieni, porte e finestre, nomi e superfici.
   Funzione pura (geometria in metri → SVG), usata dall'editor per il PNG e dai test.
   ============================================================ */
import { ROOM_COLORS, roomTypeOf } from "./catasto.js";

/** Versioni della pianta: colori per tipo di locale, toni neutri, bianco e nero. */
export const PIANTA_STILI = {
  colori:{nome:"A colori", muro:"#2b2f36", linea:"#2b2f36", testo:"#1d2330", sub:"#4a5260", fondo:null},
  neutri:{nome:"Toni neutri", muro:"#3a3a3a", linea:"#3a3a3a", testo:"#2a2a2a", sub:"#5a5a5a", fondo:null},
  bn:{nome:"Bianco e nero", muro:"#000000", linea:"#000000", testo:"#000000", sub:"#333333", fondo:null},
};
const NEUTRI = {soggiorno:"#ece6dc", pranzo:"#ece6dc", cucina:"#e4ddd1", camera:"#f1ede6", cameretta:"#f1ede6", bagno:"#e0e3e3", disimpegno:"#f5f3ef", ripostiglio:"#e9e6e1", balcone:"#f0f0f0", altro:"#f3efe8"};
export const TIPI_NOMI = {soggiorno:"Soggiorno", pranzo:"Pranzo", cucina:"Cucina", camera:"Camera", cameretta:"Cameretta", bagno:"Bagno", disimpegno:"Disimpegno", ripostiglio:"Ripostiglio", balcone:"Balcone / terrazzo", altro:"Altro"};

const pcEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));
const pcF2 = v => new Intl.NumberFormat("it-IT", {minimumFractionDigits:2, maximumFractionDigits:2}).format(v);
export function coloreLocale(tipo, stile){ return stile === "bn" ? "#ffffff" : stile === "neutri" ? (NEUTRI[tipo] || NEUTRI.altro) : (ROOM_COLORS[tipo] || ROOM_COLORS.altro); }

/**
 * @param d {rooms:[{pts, name, area, at}], muri:[[p,p,p,p]], finestre:[[[p,q],...]], porte:[{hinge, open, end, r}], stipiti:[[p,q]]}
 * @param o {stile, pxm (pixel per metro), titolo, legenda, margine (m)}
 * Restituisce {svg, w, h}. L'asse y della pianta va verso il basso, come nell'editor.
 */
export function piantaSVG(d, o = {}){
  const stile = PIANTA_STILI[o.stile] ? o.stile : "colori", S = PIANTA_STILI[stile], k = o.pxm || 80, m = o.margine ?? .8;
  const pts = [...d.rooms.flatMap(r => r.pts), ...d.muri.flat()]; if (!pts.length) return {svg:"", w:0, h:0};
  const x0 = Math.min(...pts.map(p => p[0])) - m, y0 = Math.min(...pts.map(p => p[1])) - m, x1 = Math.max(...pts.map(p => p[0])) + m, y1 = Math.max(...pts.map(p => p[1])) + m;
  const X = p => ((p[0] - x0) * k).toFixed(1), Y = p => ((p[1] - y0) * k).toFixed(1), P = p => `${X(p)},${Y(p)}`;
  const tipi = d.rooms.map(r => r.tipo || roomTypeOf(r.name)), usati = [...new Set(tipi)];
  const legH = o.legenda !== false && stile !== "bn" ? 22 + Math.ceil(usati.length / 4) * 22 : 0, titH = o.titolo ? 46 : 0, totH = 30;
  const W = Math.round((x1 - x0) * k), Hp = Math.round((y1 - y0) * k), H = titH + Hp + totH + legH;
  const fs = Math.max(11, Math.min(18, k * .17)), font = `font-family="Archivo, 'Helvetica Neue', Arial, sans-serif"`;
  const locali = d.rooms.map((r, i) => `<polygon points="${r.pts.map(P).join(" ")}" fill="${coloreLocale(tipi[i], stile)}"/>`).join("");
  const muri = `<path d="${d.muri.map(q => "M" + q.map(P).join("L") + "Z").join("")}" fill="${S.muro}" stroke="${S.muro}" stroke-width="0.6" stroke-linejoin="round"/>`;
  const lw = Math.max(.8, k * .012).toFixed(2);
  const fin = (d.finestre || []).map(ls => ls.map(([a, b]) => `<line x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}"/>`).join("")).join("");
  const stip = (d.stipiti || []).map(([a, b]) => `<line x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}"/>`).join("");
  const porte = (d.porte || []).map(p => { const r = p.r * k, a1 = Math.atan2(p.open[1] - p.hinge[1], p.open[0] - p.hinge[0]), a2 = Math.atan2(p.end[1] - p.hinge[1], p.end[0] - p.hinge[0]); let dd = a2 - a1; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
    return `<line x1="${X(p.hinge)}" y1="${Y(p.hinge)}" x2="${X(p.open)}" y2="${Y(p.open)}"/><path d="M${P(p.open)}A${r.toFixed(1)},${r.toFixed(1)} 0 0 ${dd > 0 ? 1 : 0} ${P(p.end)}" stroke-dasharray="${(k * .05).toFixed(1)},${(k * .04).toFixed(1)}" fill="none"/>`; }).join("");
  const etichette = d.rooms.map(r => { const xs = r.pts.map(p => p[0]), lw0 = (Math.max(...xs) - Math.min(...xs)) * k, nome = (r.name || TIPI_NOMI[roomTypeOf(r.name)] || "Locale").toUpperCase(), ar = r.area ? `${pcF2(r.area)} m²` : "";
    const s = Math.min(fs, lw0 * .9 / Math.max(4, nome.length * .62)), at = r.at || [xs.reduce((a, b) => a + b, 0) / xs.length, r.pts.reduce((a, p) => a + p[1], 0) / r.pts.length];
    if (s < 6) return "";
    return `<text x="${X(at)}" y="${(+Y(at) - s * .15).toFixed(1)}" font-size="${s.toFixed(1)}" font-weight="600" letter-spacing="0.06em" fill="${S.testo}" text-anchor="middle">${pcEsc(nome)}</text>${ar ? `<text x="${X(at)}" y="${(+Y(at) + s * 1.05).toFixed(1)}" font-size="${(s * .86).toFixed(1)}" fill="${S.sub}" text-anchor="middle">${pcEsc(ar)}</text>` : ""}`; }).join("");
  const tot = d.rooms.reduce((s, r) => s + (r.area || 0), 0);
  const legenda = legH ? usati.map((t, i) => { const cx = 20 + (i % 4) * Math.max(140, (W - 40) / 4), cy = titH + Hp + totH + 10 + Math.floor(i / 4) * 22;
    return `<rect x="${cx}" y="${cy}" width="14" height="14" rx="2" fill="${coloreLocale(t, stile)}" stroke="${S.linea}" stroke-width="0.6"/><text x="${cx + 20}" y="${cy + 11.5}" font-size="12" fill="${S.testo}">${pcEsc(TIPI_NOMI[t] || t)}</text>`; }).join("") : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${font}>
<rect width="100%" height="100%" fill="#ffffff"/>
${o.titolo ? `<text x="20" y="30" font-size="20" font-weight="700" fill="${S.testo}">${pcEsc(o.titolo)}</text>` : ""}
<g transform="translate(0 ${titH})">${locali}${muri}<g stroke="${S.linea}" stroke-width="${lw}" fill="none">${stip}${fin}${porte}</g>${etichette}</g>
${tot ? `<text x="20" y="${titH + Hp + 20}" font-size="13" fill="${S.sub}">Superficie netta dei locali: <tspan font-weight="700" fill="${S.testo}">${pcF2(tot)} m²</tspan> · pianta illustrativa, misure da verificare</text>` : ""}
${legenda}</svg>`;
  return {svg, w:W, h:H};
}

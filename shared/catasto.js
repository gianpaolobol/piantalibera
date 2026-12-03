/* ============================================================
   Planimetria catastale (PDF o immagine) → linee in metri
   Funzioni pure, senza DOM: le usa l'editor (editor-src/078-catasto.js)
   e le provano i test (tests/catasto.test.mjs).
   Il risultato va al motore «pianta → 3D» (editor-src/075-auto3d.js),
   che riconosce muri, aperture e locali come per un DWG.
   Tutto avviene nel dispositivo: la scheda non viene inviata a nessuno.
   ============================================================ */

/** Scale ammesse per le planimetrie catastali (D.M. 701/1994 e prassi DOCFA). */
export const CAT_SCALES = [50, 100, 200, 500];
/** Fogli della scheda catastale in metri (lato lungo, lato corto). */
export const CAT_SHEETS = { A4: [0.297, 0.21], A3: [0.42, 0.297] };

/** «Scala 1:200», «SCALA 1 : 100», «scala di 1:500», «1/200» → 200; null se non c'è o non è una scala catastale. */
export function scaleFromText(text){
  const s = String(text || "").replace(/\s+/g, " ");
  const m = s.match(/scala\s*(?:di\s*)?1\s*[:/]\s*(\d{2,4})/i) || s.match(/\b1\s*:\s*(\d{2,4})\b/);
  if (!m) return null;
  const d = +m[1];
  return CAT_SCALES.includes(d) ? d : null;
}

/** Metri per pixel di una pagina PDF disegnata da pdf.js con fattore «renderScale» (1 punto PDF = 1/72 di pollice). */
export function mppFromPdf(denominator, renderScale){ return (0.0254 / 72) / renderScale * denominator; }

/** Metri per pixel di un'immagine della scheda intera: dal formato del foglio (A4/A3) e dalla scala. */
export function mppFromSheet(wPx, hPx, denominator, sheet = "A4"){
  const [lng, sht] = CAT_SHEETS[sheet] || CAT_SHEETS.A4;
  const kL = lng / Math.max(wPx, hPx), kS = sht / Math.min(wPx, hPx);
  // con un ritaglio il rapporto dei lati non torna: allora vale il lato lungo
  const ok = Math.abs(kL - kS) / kL < 0.06;
  return { mpp: (ok ? (kL + kS) / 2 : kL) * denominator, sheetFits: ok };
}

/** Formato del foglio dal rapporto dei lati e dalla dimensione in punti PDF (1/72"); null se non sembra una scheda. */
export function sheetFromPoints(wPt, hPt){
  const L = Math.max(wPt, hPt) * 0.0254 / 72;
  for (const [k, [lng]] of Object.entries(CAT_SHEETS)) if (Math.abs(L - lng) / lng < 0.04) return k;
  return null;
}

/* ---------- dati personali della scheda ----------
   Intestazione, intestatario, codice fiscale, dati catastali, protocollo e firma del tecnico
   vengono coperti prima di tenere qualsiasi immagine. I nomi dei locali restano. */
const PRIVATE = [
  /intestat/i, /ditta\b/i, /codice\s*fiscale/i, /\bc\.?\s*f\.?\b/i, /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/,
  /\bp\.?\s*iva\b/i, /partita\s*iva/i, /\b\d{11}\b/, /protocoll/i, /\bprot\.?\b/i, /\bn\.?\s*prot/i,
  /dichiarazion/i, /compilat/i, /iscritt/i, /\balbo\b/i, /\bgeom\.?\b/i, /\bing\.?\b/i, /\barch\.?\b/i, /tecnico/i, /firma/i,
  /\bcomune\b/i, /\bprov(?:incia|\.)\b/i, /\bfoglio\b/i, /particell/i, /\bmappale\b/i, /subaltern/i, /\bsub\.?\b/i, /\bfg\.?\b/i,
  /\bvia\b/i, /\bviale\b/i, /\bpiazza\b/i, /\bcorso\b/i, /\bvicolo\b/i, /\bstrada\b/i, /\bloc(?:alit[aà]|\.)\b/i, /\bcivico\b/i, /\bn\.\s*\d/i,
  /agenzia/i, /entrate/i, /territorio/i, /catast/i, /\bn\.?c\.?e\.?u\.?\b/i, /\bscheda\b/i, /\bu\.?\s*i\.?\s*u\.?\b/i, /planimetria\s+di/i,
  /visura/i, /richiedent/i, /\bdata\b/i, /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/, /ultima\s+planimetria/i, /\btipo\s+mappale/i, /\bt\.?\s*m\.?\b/i,
];
/** Nomi dei locali e diciture del disegno: restano visibili e servono al riconoscimento. */
const ROOM_WORDS = /^(?:p\.?\s*t\.?|piano|h\s*=?|\d+(?:[.,]\d+)?\s*m?|ingr(?:esso|\.)?|sogg(?:iorno|\.)?|pranzo|cucina|cuc\.?|k|angolo\s+cottura|a\.?\s*c\.?|letto|camera|cam\.?|bagno|wc|w\.?c\.?|bag\.?|disimpegno|dis\.?|disimp\.?|corridoio|corr\.?|rip(?:ostiglio|\.)?|ripost\.?|balcone|balc\.?|terrazz[oa]|terr\.?|loggia|studio|cantina|cant\.?|garage|autorimessa|box|soffitta|sottotetto|lavanderia|lav\.?|cabina\s+armadio|guardaroba|vano\s+scala|scala|veranda|portico|cortile|corte|giardino|nord|sud|est|ovest|n)$/i;
export function isPrivateText(t){
  const s = String(t || "").trim(); if (!s) return false;
  if (ROOM_WORDS.test(s)) return false;
  if (scaleFromText(s) && s.length < 20) return false;     // «Scala 1:200» non è un dato personale
  return PRIVATE.some(r => r.test(s));
}

/** Copre di bianco i riquadri indicati (in pixel) su un'immagine RGBA, con un margine. */
export function maskBoxes(rgba, w, h, boxes, pad = 3){
  let n = 0;
  for (const b of boxes){
    const x0 = Math.max(0, Math.floor(b[0] - pad)), y0 = Math.max(0, Math.floor(b[1] - pad));
    const x1 = Math.min(w, Math.ceil(b[2] + pad)), y1 = Math.min(h, Math.ceil(b[3] + pad));
    for (let y = y0; y < y1; y++) rgba.fill(255, (y * w + x0) * 4, (y * w + x1) * 4);
    if (x1 > x0 && y1 > y0) n++;
  }
  return n;
}

/* ---------- da pixel a linee ---------- */

/** Soglia di Otsu sui grigi; restituisce 1 = inchiostro, 0 = carta. */
export function binarize(rgba, w, h){
  const n = w * h, g = new Uint8Array(n), hist = new Float64Array(256);
  for (let i = 0, j = 0; i < n; i++, j += 4){ const a = rgba[j + 3] / 255, v = Math.round((rgba[j] * .299 + rgba[j + 1] * .587 + rgba[j + 2] * .114) * a + 255 * (1 - a)); g[i] = v; hist[v]++; }
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++){ wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best){ best = v; thr = t; } }
  thr = Math.min(Math.max(thr, 90), 200);   // fogli quasi bianchi: la soglia non scende sotto il grigio delle linee
  const out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = g[i] < thr ? 1 : 0;
  return out;
}

/** Pulizia dei puntini della scansione: un punto d'inchiostro isolato sparisce, un buco isolato si chiude (intorno 3×3). */
export function despeckle(bin, w, h){
  const out = new Uint8Array(bin);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++){
    const i = y * w + x; let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += bin[i + dy * w + dx];
    if (bin[i] && n <= 1) out[i] = 0; else if (!bin[i] && n >= 7) out[i] = 1;
  }
  return out;
}

/** Bordi orizzontali e verticali tra inchiostro e carta, uniti in segmenti (pixel, y verso il basso).
 *  Un tratto sottile (contorno disegnato) dà due bordi vicini: si fondono nella sua linea d'asse.
 *  Un muro pieno dà le sue due facce. Così il motore trova sempre «due linee per muro». */
export function edgeSegments(bin, w, h, opt = {}){
  const minLen = Math.max(4, Math.round(opt.minLen ?? 12)), gap = opt.gap ?? 2, thin = opt.thin ?? 3, join = opt.join ?? gap + 1, ptol = opt.ptol ?? 2, minRun = Math.max(3, Math.round(minLen / 4));
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h) ? bin[y * w + x] : 0;
  const H = [], V = [];
  // bordi orizzontali: tra la riga y-1 e la riga y (posizione y)
  for (let y = 0; y <= h; y++){
    let x0 = -1, miss = 0;
    for (let x = 0; x <= w; x++){
      const e = x < w && at(x, y) !== at(x, y - 1);
      if (e){ if (x0 < 0) x0 = x; miss = 0; }
      else if (x0 >= 0 && ++miss > gap){ const x1 = x - miss + 1; if (x1 - x0 >= minRun) H.push({p:y, a:x0, b:x1}); x0 = -1; miss = 0; }
    }
  }
  for (let x = 0; x <= w; x++){
    let y0 = -1, miss = 0;
    for (let y = 0; y <= h; y++){
      const e = y < h && at(x, y) !== at(x - 1, y);
      if (e){ if (y0 < 0) y0 = y; miss = 0; }
      else if (y0 >= 0 && ++miss > gap){ const y1 = y - miss + 1; if (y1 - y0 >= minRun) V.push({p:x, a:y0, b:y1}); y0 = -1; miss = 0; }
    }
  }
  const merge = list => {
    // 1) bordi della stessa linea scalettata (scansione appena storta): stessa posizione ±1, estremi che si toccano
    list.sort((u, v) => u.p - v.p || u.a - v.a);
    // 2) i due bordi di un tratto sottile → un'unica linea d'asse
    const used = new Uint8Array(list.length), out = [];
    for (let i = 0; i < list.length; i++){
      if (used[i]) continue; const s = list[i]; let p = s.p, a = s.a, b = s.b, k = 1;
      for (let j = i + 1; j < list.length && list[j].p - s.p <= thin; j++){
        if (used[j]) continue; const t = list[j], ov = Math.min(b, t.b) - Math.max(a, t.a);
        if (ov > 0.6 * Math.min(b - a, t.b - t.a)){ used[j] = 1; p += t.p; k++; a = Math.min(a, t.a); b = Math.max(b, t.b); }
      }
      out.push({p:p / k, a, b});
    }
    // 3) pezzi allineati (stessa posizione ±2 px: i dentini di una scansione raddrizzata) separati da un vuoto
    //    più corto di «join» (20 cm: nessuna porta è così stretta) → un solo segmento, posizione media pesata
    out.sort((u, v) => u.p - v.p);
    const groups = [];
    for (const s of out){ const g = groups[groups.length - 1]; if (g && s.p - g.p0 <= ptol) g.list.push(s); else groups.push({p0:s.p, list:[s]}); }
    const res = [];
    for (const g of groups){
      g.list.sort((u, v) => u.a - v.a); let cur = null;
      // un pezzo corto si attacca solo a uno lungo: le lettere di una parola restano separate (e poi scartate)
      const close = () => { if (cur){ if (cur.b - cur.a >= minLen) res.push({p:cur.pw / cur.L, a:cur.a, b:cur.b}); cur = null; } };
      for (const s of g.list){
        const L = s.b - s.a;
        if (cur && s.a - cur.b <= join && (cur.b - cur.a >= minLen || L >= minLen)){ cur.b = Math.max(cur.b, s.b); cur.pw += s.p * L; cur.L += L; }
        else { close(); cur = {a:s.a, b:s.b, pw:s.p * L, L}; }
      }
      close();
    }
    return res;
  };
  return { h: merge(H), v: merge(V) };
}

/** Dai pixel ai metri (y verso l'alto, come un DXF), con il layer «CATASTO». */
export function edgesToMeters(edges, mpp, hPx, layer = "CATASTO"){
  const r = v => +(v * mpp).toFixed(4), ry = v => +((hPx - v) * mpp).toFixed(4), out = [];
  for (const s of edges.h) out.push([r(s.a), ry(s.p), r(s.b), ry(s.p), layer]);
  for (const s of edges.v) out.push([r(s.p), ry(s.a), r(s.p), ry(s.b), layer]);
  return out;
}

/** Inclinazione della scansione (gradi, ±4°): l'angolo che rende più «a gradino» il profilo delle righe d'inchiostro
 *  (le linee dei muri si allineano tutte nella stessa riga). Da grossolano a fine, su un campione di punti. */
export function estimateSkew(bin, w, h, maxDeg = 4){
  const pts = []; const n = w * h, step = Math.max(1, Math.floor(n / 4e6));
  for (let i = 0; i < n; i += step) if (bin[i]) pts.push(i % w, (i / w) | 0);
  if (pts.length < 200) return 0;
  const M = 60000, k = Math.max(1, Math.floor(pts.length / 2 / M)), P = [];
  for (let i = 0; i < pts.length; i += 2 * k) P.push(pts[i], pts[i + 1]);
  const score = deg => { const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), off = w * Math.abs(s) + 2, H = new Float64Array(Math.ceil(h * c + w * Math.abs(s)) + 4);
    for (let i = 0; i < P.length; i += 2){ const y = -s * P[i] + c * P[i + 1] + off; H[y | 0]++; }
    let q = 0; for (const v of H) q += v * v; return q; };
  let best = 0, bs = score(0);
  for (let d = -maxDeg; d <= maxDeg + 1e-9; d += .25){ const v = score(d); if (v > bs){ bs = v; best = d; } }
  for (let d = best - .25; d <= best + .25 + 1e-9; d += .01){ const v = score(d); if (v > bs){ bs = v; best = d; } }
  return Math.abs(best) < .03 ? 0 : +best.toFixed(2);
}
/** Ruota l'immagine RGBA di «deg» gradi attorno al centro (interpolazione bilineare, fondo bianco). */
export function rotateRGBA(rgba, w, h, deg){
  if (!deg) return rgba;
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), cx = w / 2, cy = h / 2, out = new Uint8ClampedArray(rgba.length).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
    const dx = x - cx, dy = y - cy, fx = c * dx - s * dy + cx, fy = s * dx + c * dy + cy, x0 = Math.floor(fx), y0 = Math.floor(fy);
    if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue;
    const ax = fx - x0, ay = fy - y0, i = (y * w + x) * 4, j = (y0 * w + x0) * 4, r = w * 4;
    for (let k = 0; k < 3; k++) out[i + k] = (rgba[j + k] * (1 - ax) + rgba[j + 4 + k] * ax) * (1 - ay) + (rgba[j + r + k] * (1 - ax) + rgba[j + r + 4 + k] * ax) * ay;
    out[i + 3] = 255;
  }
  return out;
}

/** Tutta la lettura: immagine RGBA della scheda (già oscurata) → segmenti in metri.
 *  La scansione storta si raddrizza da sola (opt.deskew === false per non farlo).
 *  minLen 25 cm toglie lettere e numeri; thin 4,5 cm distingue le linee del disegno dai muri pieni. */
export function rasterToSegments(rgba, w, h, mpp, opt = {}){
  let bin = despeckle(binarize(rgba, w, h), w, h), skew = 0;
  if (opt.deskew !== false){ skew = estimateSkew(bin, w, h); if (skew) bin = despeckle(binarize(rotateRGBA(rgba, w, h, skew), w, h), w, h); }
  const minLen = Math.max(6, (opt.minLenM ?? 0.25) / mpp), thin = Math.max(1, (opt.thinM ?? 0.045) / mpp), gap = Math.max(1, Math.round((opt.gapM ?? 0.03) / mpp));
  const join = Math.max(gap + 1, Math.round((opt.joinM ?? (skew ? 0.3 : 0.2)) / mpp));
  const e = edgeSegments(bin, w, h, { minLen, thin, gap, join, ptol: skew ? 3 : 2 });
  return { segs: edgesToMeters(e, mpp, h), ink: bin.reduce((a, v) => a + v, 0) / (w * h), skew };
}

/* ---------- tipo dei locali ----------
   Nelle schede raster i nomi non si leggono senza OCR: si propone il tipo da superficie e forma,
   sempre «da confermare». I nomi letti (PDF vettoriale o DXF) vincono sempre. */
const TYPE_NAMES = { soggiorno:"Soggiorno", cucina:"Cucina", camera:"Camera", cameretta:"Cameretta", bagno:"Bagno", disimpegno:"Disimpegno", ripostiglio:"Ripostiglio", balcone:"Balcone" };
export function guessRoomTypes(rooms){
  const info = rooms.map((r, i) => {
    const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]);
    const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
    const area = r.area ?? Math.abs(r.pts.reduce((s, p, k) => { const q = r.pts[(k + 1) % r.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    return { i, area, ratio: Math.max(bw, bh) / Math.max(.01, Math.min(bw, bh)), short: Math.min(bw, bh), named: !!(r.name && !/^locale\s*\d*$/i.test(r.name)) };
  });
  const out = rooms.map(r => ({ name: r.name, guessed: false }));
  const free = info.filter(x => !x.named).sort((a, b) => b.area - a.area);
  let hasLiving = info.some(x => x.named && /sogg|living|salon/i.test(rooms[x.i].name)), bath = 0, beds = 0;
  for (const x of free){
    let t;
    if (x.short < 1.3 && x.ratio > 2.2) t = x.area < 3 ? "ripostiglio" : "disimpegno";
    else if (x.area < 2.5) t = "ripostiglio";
    else if (x.area < 7 && x.short >= 1.3) t = bath++ < 2 ? "bagno" : "ripostiglio";
    else if (!hasLiving && x.area >= 14){ t = "soggiorno"; hasLiving = true; }
    else if (x.area >= 11) t = "camera";
    else if (x.area >= 7) t = beds++ ? "cameretta" : "cucina";
    else t = "ripostiglio";
    out[x.i] = { name: TYPE_NAMES[t], type: t, guessed: true };
  }
  return out;
}

/** Colori della pianta 2D per tipo di locale (tenui, leggibili anche in bianco e nero). */
export const ROOM_COLORS = { soggiorno:"#f4d9a7", pranzo:"#f4d9a7", cucina:"#f6c6a0", camera:"#c9dcef", cameretta:"#d6e6c3", bagno:"#bfe3e0", disimpegno:"#e6e1d6", ripostiglio:"#dcd6e8", balcone:"#e3e3e3", altro:"#efe9dc" };
export function roomTypeOf(name){
  const s = String(name || "").toLowerCase();
  if (/sogg|living|salon|pranzo/.test(s)) return "soggiorno";
  if (/cuc|cottura|kitchen/.test(s)) return "cucina";
  if (/camer(etta|ina)/.test(s)) return "cameretta";
  if (/camer|letto|bed/.test(s)) return "camera";
  if (/bagn|wc|w\.c|servizi/.test(s)) return "bagno";
  if (/disimp|corrid|ingress|ingr|dis\./.test(s)) return "disimpegno";
  if (/rip|armadi|guardar|lavand|cantin/.test(s)) return "ripostiglio";
  if (/balc|terrazz|loggi|veranda/.test(s)) return "balcone";
  return "altro";
}

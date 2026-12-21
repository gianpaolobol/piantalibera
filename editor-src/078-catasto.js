/* ============================================================
   Planimetria catastale → modello 3D — pannello nella scheda Importa
   Lettura nel dispositivo (shared/catasto.js), poi lo stesso riconoscimento
   e la stessa revisione dei dubbi di «Da pianta e prospetti al 3D» (075/076).
   Rispetto ai servizi per agenzie (es. Aweshome): scala letta dalla scheda,
   dati personali coperti da soli, scansione raddrizzata, più piani, nessun invio.
   ============================================================ */
const CATS = {file:null, pages:0, page:1, scale:"auto", sheet:"A4", info:null, busy:false};

function catPanelHTML(){
  const I = CATS.info, isImg = CATS.file && !/\.pdf$/i.test(CATS.file.name);
  const opt = (v, n, cur) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${n}</option>`;
  return `<div class="exp" id="catBox"><header><h4>Planimetria catastale → 3D</h4><span class="tag">PDF · PNG · JPG</span></header>
    <p class="note">Carica la scheda catastale o la visura planimetrica. Leggo la scala da sola, copro intestatario e dati catastali, raddrizzo la scansione e riconosco muri, porte, finestre e locali; poi controlli i dubbi e crei il modello. <b>Tutto resta nel tuo dispositivo</b>: nel progetto non salvo l'immagine della scheda, solo le linee del disegno.</p>
    <div class="row"><div class="f"><label class="lbl" for="catScale">Scala</label><select id="catScale" class="inp">${opt("auto", "Automatica", CATS.scale)}${CAT_SCALES.map(d => opt(d, "1:" + d, CATS.scale)).join("")}</select></div>
      <div class="f"><label class="lbl" for="catSheet">Foglio (per le immagini)</label><select id="catSheet" class="inp">${opt("A4", "A4", CATS.sheet)}${opt("A3", "A3", CATS.sheet)}</select></div></div>
    ${CATS.pages > 1 ? `<div class="row"><div class="f"><label class="lbl" for="catPage">Pagina (un piano per pagina)</label><select id="catPage" class="inp">${Array.from({length:CATS.pages}, (_, i) => opt(i + 1, `Pagina ${i + 1} di ${CATS.pages}`, CATS.page)).join("")}</select></div><div></div></div>` : ""}
    <div class="btns"><button class="btn primary" id="catFile" ${CATS.busy ? "disabled" : ""}>Scegli la planimetria</button><button class="btn" id="catAgenzia" title="Per le agenzie: scheda → modello arredato → immagini e pacchetto, senza modellare">Modalità agenzia: tutto in automatico</button>${CATS.file ? `<button class="btn" id="catAgain" ${CATS.busy ? "disabled" : ""}>Rileggi</button>` : ""}</div>
    ${I ? `<div class="a3rep"><b>${esc(I.title)}</b><ul>${I.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
    ${isImg ? `<p class="note">Da un'immagine la scala dipende dal formato del foglio: se l'hai ritagliata, controlla una misura nota dopo aver creato il modello.</p>` : ""}
    <p class="note">Più piani: crea il modello di questa pagina, aggiungi un piano dalla barra dei piani, poi scegli la pagina successiva. Le misure vengono dalla scheda: per un uso tecnico vanno verificate con un rilievo.</p>
  </div>`;
}

/** Pagina del PDF → immagine RGBA (~300 dpi), testi con riquadri in pixel, scala e formato del foglio. */
async function catReadPdfPage(file, pageNo){
  await loadScript("https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.min.js");
  const lib = window.pdfjsLib, WS = new URL("https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.worker.min.js", location.href).href;
  lib.GlobalWorkerOptions.workerSrc = WS;
  try { if (!lib.GlobalWorkerOptions.workerPort) lib.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(new Blob([`importScripts("${WS}");`], {type:"text/javascript"}))); } catch(_){}
  const doc = await lib.getDocument({data:new Uint8Array(await readAs(file, "readAsArrayBuffer"))}).promise;
  const page = await doc.getPage(Math.min(pageNo, doc.numPages)), vp1 = page.getViewport({scale:1});
  const rs = Math.min(300 / 72, 5000 / Math.max(vp1.width, vp1.height)), vp = page.getViewport({scale:rs});
  const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
  const g = cv.getContext("2d", {willReadFrequently:true}); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  await page.render({canvasContext:g, viewport:vp}).promise;
  const tc = await page.getTextContent(), texts = [];
  for (const it of tc.items){
    const s = (it.str || "").trim(); if (!s) continue;
    const t = lib.Util.transform(vp.transform, it.transform), hgt = Math.hypot(t[2], t[3]) || 10, wid = (it.width || s.length * hgt * .5) * rs;
    texts.push({text:s, box:[t[4], t[5] - hgt, t[4] + wid, t[5] + hgt * .25]});
  }
  return {cv, g, texts, pages:doc.numPages, renderScale:rs, sheet:sheetFromPoints(vp1.width, vp1.height)};
}
async function catReadImage(file){
  const im = new Image(); im.src = await readAs(file, "readAsDataURL"); await im.decode();
  const k = Math.min(1, 5000 / Math.max(im.naturalWidth, im.naturalHeight));
  const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
  const g = cv.getContext("2d", {willReadFrequently:true}); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
  return {cv, g, texts:[], pages:1};
}

async function catLoad(){
  const f = CATS.file; if (!f || CATS.busy) return;
  CATS.busy = true; CATS.info = null; renderImport();
  const lines = [];
  try {
    busy("Leggo la planimetria catastale…");
    const pdf = /\.pdf$/i.test(f.name), src = pdf ? await catReadPdfPage(f, CATS.page) : await catReadImage(f);
    CATS.pages = src.pages;
    const {cv, g} = src, w = cv.width, h = cv.height;
    // 1) dati personali coperti prima di tutto (la scheda non lascia mai il dispositivo, e nel progetto non entra)
    const priv = src.texts.filter(t => isPrivateText(t.text));
    const img = g.getImageData(0, 0, w, h); maskBoxes(img.data, w, h, priv.map(t => t.box));
    if (pdf) lines.push(src.texts.length ? `Dati personali coperti: ${priv.length} scritt${priv.length === 1 ? "a" : "e"} (intestazione, intestatario, dati catastali, firma).` : "Scheda scansionata senza testo: le scritte non diventano muri e l'immagine non viene salvata.");
    // 2) scala: dalla scheda, altrimenti quella scelta (1:200 è la più comune)
    const readScale = src.texts.map(t => scaleFromText(t.text)).find(Boolean) || null;
    const denom = CATS.scale === "auto" ? (readScale || 200) : +CATS.scale;
    let mpp;
    if (pdf){ mpp = mppFromPdf(denom, src.renderScale); }
    else { const r = mppFromSheet(w, h, denom, CATS.sheet); mpp = r.mpp; if (!r.sheetFits) lines.push(`L'immagine non ha le proporzioni di un foglio ${CATS.sheet}: scala stimata dal lato lungo, verificala.`); }
    lines.push(CATS.scale === "auto" ? (readScale ? `Scala 1:${denom} letta dalla scheda.` : "Scala non scritta nella scheda: uso 1:200 (cambiala qui sopra se serve).") : `Scala 1:${denom} scelta da te.`);
    if (pdf && src.sheet) lines.push(`Foglio ${src.sheet}${src.pages > 1 ? `, pagina ${CATS.page} di ${src.pages}` : ""}.`);
    // 3) dai pixel alle linee (in metri), con raddrizzamento automatico
    busy("Raddrizzo la scansione e cerco le linee dei muri…"); await new Promise(r => setTimeout(r, 30));
    const out = rasterToSegments(img.data, w, h, mpp);
    if (out.skew) lines.push(`Scansione raddrizzata di ${fmt(out.skew, 2)}°.`);
    if (Math.abs(out.skew) > 1.5) lines.push("Scansione molto storta: controlla con cura le aperture nella revisione.");
    if (!out.segs.length) throw new Error("non trovo linee di muri: prova un'altra scala o una scansione più nitida");
    // cornice del foglio e righe dell'intestazione: linee più lunghe di 0,7 volte il lato corto del foglio (nessun muro di una scheda lo è)
    const longMax = .7 * Math.min(w, h) * mpp, segs = out.segs.filter(s => Math.hypot(s[2] - s[0], s[3] - s[1]) < longMax);
    // nomi dei locali scritti nel PDF (se c'è il testo): servono al riconoscimento come in un DWG
    const texts = src.texts.filter(t => !isPrivateText(t.text)).map(t => ({text:t.text, x:+(((t.box[0] + t.box[2]) / 2) * mpp).toFixed(3), y:+((h - (t.box[1] + t.box[3]) / 2) * mpp).toFixed(3)}));
    // 4) al motore «pianta → 3D», come un file DXF in metri
    Object.assign(A3S, {files:[{name:f.name + (CATS.pages > 1 ? ` · p.${CATS.page}` : ""), flat:{segs, arcs:[], texts, unit:1}, unit:1}], clusters:[], layersOff:new Set(), report:null, preview:null, dec:new Map()});
    A3S.catasto = {file:A3S.files[0].name, lines, denom, skew:out.skew};
    a3Cluster();
    // la scheda è una pianta: se il riconoscimento del tipo non la trova, vale il disegno più ricco (non la cornice del foglio)
    if (!A3S.clusters.some(c => c.role === "pianta")){
      const sheetW = w * mpp, sheetH = h * mpp;
      const cand = A3S.clusters.filter(c => !(c.w > sheetW * .9 && c.h > sheetH * .9)).sort((a, b) => b.n - a.n);
      if (cand[0]){ cand[0].role = "pianta"; cand[0].reason = "disegno principale della scheda"; }
    }
    for (const c of A3S.clusters) if (c.role !== "pianta") c.role = "ignora";
    const nPlans = A3S.clusters.filter(c => c.n >= 12).length;
    if (nPlans > 1) lines.push(`Nella scheda ci sono ${nPlans} disegni: se sono piani diversi, scegli qui sotto quale usare ora.`);
    CATS.info = {title:`${f.name}: ${segs.length} linee del disegno`, lines};
    S.tab = "import"; renderTabs();
    a3Recognize();
  } catch(e){ console.error(e); CATS.info = {title:"Lettura non riuscita", lines:[String(e.message || e)]}; toast("Planimetria: " + (e.message || e), true); }
  finally { CATS.busy = false; busy(""); renderImport(); $("#a3Box")?.scrollIntoView({block:"start"}); }
}

/** Dopo il riconoscimento di una scheda catastale: tipo dei locali senza nome (proposto, da confermare) e note per il resoconto. */
function catPostRecognize(m){
  if (!A3S.catasto || A3S.files.length !== 1 || A3S.files[0].name !== A3S.catasto.file) return;
  const g = guessRoomTypes(m.rooms);
  m.rooms.forEach((r, i) => { if (g[i].guessed){ r.name = g[i].name; if (!r.conf || r.conf.ok !== false) r.conf = {ok:false, why:`tipo proposto da superficie e forma (${fmt(r.area ?? 0, 1)} m²): rinominalo se serve`}; } });
  m.notes = [...(m.notes || []), ...A3S.catasto.lines];
}

PI.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  if (b.id === "catFile") $("#fCat").click();
  if (b.id === "catAgain") catLoad();
  if (b.id === "catAgenzia") agRender();
});
PI.addEventListener("change", e => { const t = e.target;
  if (t.id === "catScale"){ CATS.scale = t.value; if (CATS.file) catLoad(); }
  if (t.id === "catSheet"){ CATS.sheet = t.value; if (CATS.file && !/\.pdf$/i.test(CATS.file.name)) catLoad(); }
  if (t.id === "catPage"){ CATS.page = +t.value; catLoad(); }
});
$("#fCat").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  Object.assign(CATS, {file:f, page:1, pages:0, info:null}); catLoad(); });

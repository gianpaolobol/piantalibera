/* ============================================================
   Computo metrico estimativo — pannello nella scheda Elenco (dopo «Computo delle quantità»)
   Motore: shared/prezzario.js (prezzari, ricerca, proposte) e shared/cme.js (voci, misure, quadro, export).
   Rispetto agli assistenti di computo (es. Computy): le quantità vengono dal modello e restano collegate,
   il prezzario ufficiale si legge nel dispositivo, export anche PriMus (.xpwe).
   ============================================================ */
const CMS = {pz:null, ix:null, saved:[], q:"", hits:null, qty:null, props:null, open:new Set(), np:null, msg:""};
const cmeP = () => (P.cme = P.cme || cmeNew());
const cmeModel = () => new Map(computo().map(r => [r.key, r]));

/* --- prezzari salvati nel dispositivo (IndexedDB a parte, per non toccare l'archivio dei progetti) --- */
let cmeDbP = null;
function cmeDb(){ return cmeDbP || (cmeDbP = new Promise((res, rej) => { const r = indexedDB.open("pianta-libera-prezzari", 1); r.onupgradeneeded = () => r.result.createObjectStore("prezzari", {keyPath:"id"}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); }
async function cmeDbDo(mode, fn){ const db = await cmeDb(); return new Promise((res, rej) => { const tx = db.transaction("prezzari", mode), rq = fn(tx.objectStore("prezzari")); tx.oncomplete = () => res(rq?.result); tx.onerror = () => rej(tx.error); }); }
async function cmeListSaved(){ try { CMS.saved = ((await cmeDbDo("readonly", s => s.getAll())) || []).map(p => ({id:p.id, nome:p.nome, edizione:p.edizione, n:p.voci.length})); } catch(_){ CMS.saved = []; } }
function cmeUse(pz){ CMS.pz = pz; CMS.ix = buildIndex(pz.voci); CMS.hits = null; CMS.props = null; }
async function cmeSelect(id){
  if (id === "demo") cmeUse(PREZZARIO_DEMO);
  else { const p = await cmeDbDo("readonly", s => s.get(id)); if (p) cmeUse(p); }
  try { localStorage.setItem("pl-prezzario", id); } catch(_){}
  renderList();
}
async function cmeLoadFile(f){
  busy("Leggo il prezzario…"); await sleep(30);
  try {
    const pz = readPrezzario(f.name, new Uint8Array(await readAs(f, "readAsArrayBuffer")), b => fflate.unzipSync(b));
    pz.id = (pz.nome + "-" + pz.edizione).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80);
    try { await cmeDbDo("readwrite", s => s.put(pz)); await cmeListSaved(); } catch(_){ toast("Prezzario letto ma non salvato nel dispositivo: andrà ricaricato.", true); }
    cmeUse(pz); try { localStorage.setItem("pl-prezzario", pz.id); } catch(_){}
    CMS.msg = `${pz.nome}: ${pz.voci.length.toLocaleString("it-IT")} voci lette.`;
  } catch(e){ console.error(e); toast("Prezzario: " + (e.message || e), true); }
  finally { busy(""); renderList(); }
}

/* --- interfaccia --- */
function cmeHTML(){
  const c = cmeP(), qm = cmeModel(), Q = quadro(c, qm), pz = CMS.pz;
  const sel = `<select id="cmePz" class="inp" aria-label="Prezzario"><option value="">Scegli il prezzario…</option><option value="demo" ${pz?.demo ? "selected" : ""}>Dimostrativo (codici e prezzi inventati)</option>${CMS.saved.map(s => `<option value="${esc(s.id)}" ${pz?.id === s.id ? "selected" : ""}>${esc(s.nome)} ${esc(s.edizione)} · ${s.n} voci</option>`).join("")}</select>`;
  const hits = CMS.hits ? `<div class="tblwrap"><table class="olist cmeHits"><tbody>${CMS.hits.length ? CMS.hits.map((h, i) => `<tr><td><b>${esc(h.v.codice)}</b><br><span class="note" title="${esc(h.v.des)}">${esc(h.v.breve)}</span></td><td>${esc(h.v.um)}</td><td class="num">${eur(h.v.prezzo)}</td><td><button class="btn" data-cme-add="${i}">Aggiungi</button></td></tr>`).join("") : `<tr><td class="note">Nessuna voce trovata: prova altre parole o un codice.</td></tr>`}</tbody></table></div>${CMS.qty ? `<p class="note">Quantità trovata nel testo: ${fmt(CMS.qty.q)} ${esc(CMS.qty.um)} (diventa la prima riga di misura).</p>` : ""}` : "";
  const props = CMS.props ? cmePropsHTML() : "";
  let cap = "", n = 0;
  const voci = Q.righe.slice().sort((a, b) => a.v.cap.localeCompare(b.v.cap, "it")).map(r => {
    const v = r.v, open = CMS.open.has(v.id), miss = linkMancanti(v, qm).length;
    const head = v.cap !== cap ? `<tr class="cat"><td colspan="4">${esc(cap = v.cap)}</td></tr>` : "";
    return head + `<tr data-vid="${esc(v.id)}"><td><span class="note">${++n}.</span> <b>${esc(v.codice)}</b>${v.np ? ' <span class="tag">NP</span>' : ""}<br><span class="note" title="${esc(v.des)}">${esc(v.breve)}</span>${miss ? `<br><span class="warn">${miss} quantità del modello non c'è più</span>` : ""}<br><button class="btn mini" data-cme-open="${esc(v.id)}" aria-expanded="${open}">${open ? "Chiudi le misure" : `Misure (${v.misure.length + v.link.length})`}</button></td><td class="num">${fmt(r.q)}<br><span class="note">${esc(v.um)}</span></td><td><input class="inp price" data-cme-pr="${esc(v.id)}" value="${fmt(v.prezzo, 2)}" inputmode="decimal" aria-label="Prezzo ${esc(v.codice)}"></td><td class="num">${eur(r.imp)}</td></tr>` + (open ? cmeMisureHTML(v, qm) : "");
  }).join("");
  return `<div class="sec" id="cmeBox"><h3>Computo metrico estimativo</h3>
    <p class="note">Voci dal prezzario ufficiale della Regione, quantità <b>misurate dal modello e collegate</b>: se cambi il progetto, il computo si aggiorna da solo. Il prezzario si legge nel tuo dispositivo e non viene inviato a nessuno.</p>
    <div class="row"><div class="f"><span class="lbl">Prezzario</span>${sel}</div><div class="f"><span class="lbl">&nbsp;</span><button class="btn" id="cmeLoad">Carica il file della Regione</button></div></div>
    <p class="note">Formati: XLSX (es. Emilia-Romagna, Lombardia), ODS e XML (es. Veneto), CSV, elenco prezzi PriMus (.xpwe).${pz?.demo ? ' <b class="warn">Prezzario dimostrativo: codici e prezzi sono inventati, solo per provare.</b>' : ""}${c.prezzario && pz && !pz.demo && (c.prezzario.nome !== pz.nome || c.prezzario.edizione !== pz.edizione) && c.voci.length ? ` Il computo usa «${esc(c.prezzario.nome)} ${esc(c.prezzario.edizione)}».` : ""}</p>
    ${CMS.msg ? `<p class="status">${esc(CMS.msg)}</p>` : ""}
    ${pz ? `<div class="row"><div class="f" style="grid-column:1/-1"><label class="lbl" for="cmeQ">Descrivi il lavoro o scrivi il codice</label><input id="cmeQ" class="inp" value="${esc(CMS.q)}" placeholder="es. rifare il pavimento del bagno in gres, 6 mq" enterkeyhint="search"></div></div>
    <div class="btns"><button class="btn" id="cmeFind">Cerca le voci</button><button class="btn primary" id="cmeProps">Collega il modello</button>${c.voci.length && c.prezzario && (c.prezzario.nome !== pz.nome || c.prezzario.edizione !== pz.edizione) ? `<button class="btn" id="cmeUpd">Aggiorna i prezzi a questo prezzario</button>` : ""}</div>${hits}${props}` : ""}
    ${c.voci.length ? `<div class="tblwrap" tabindex="0" role="region" aria-label="Computo metrico estimativo"><table class="olist comp"><thead><tr><th>Voce</th><th>Quantità</th><th>€/u.m.</th><th>Importo €</th></tr></thead><tbody>${voci}</tbody></table></div>
    <div class="tblwrap"><table class="olist comp cmeQuadro"><tbody>
      ${Q.capitoli.map(x => `<tr><td>${esc(x.cap)}</td><td class="num">${eur(x.imp)}</td></tr>`).join("")}
      <tr class="tot"><td>Totale lavori</td><td class="num">${eur(Q.lavori)}</td></tr>
      <tr><td>di cui costi della manodopera, indicati a parte (art. 41 c. 14 D.Lgs. 36/2023): ${fmt(Q.moPct, 1)} %</td><td class="num">${eur(Q.mo)}</td></tr>
      <tr><td>Oneri della sicurezza (non soggetti a ribasso) <input class="inp mini" id="cmeSic" value="${fmt(c.sic.pct, 2)}" inputmode="decimal" aria-label="Sicurezza in percentuale"> %</td><td class="num">${eur(Q.sic)}</td></tr>
      <tr class="tot"><td>Importo complessivo</td><td class="num">${eur(Q.totale)}</td></tr>
      <tr><td>Ribasso d'asta <input class="inp mini" id="cmeRib" value="${fmt(c.ribasso, 2)}" inputmode="decimal" aria-label="Ribasso in percentuale"> % su <select class="inp" id="cmeRibSu" aria-label="Base del ribasso"><option value="lavori" ${c.ribassoSu !== "netto" ? "selected" : ""}>tutti i lavori, manodopera indicata a parte</option><option value="netto" ${c.ribassoSu === "netto" ? "selected" : ""}>lavori meno manodopera</option></select></td><td class="num">− ${eur(Q.ribasso)}</td></tr>
      <tr><td>Importo dopo il ribasso</td><td class="num">${eur(Q.aggiudicato)}</td></tr></tbody></table></div>
    <details class="cmeDoc"${c.doc?.committente || c.doc?.luogo || c.doc?.progettista ? "" : ""}><summary>Intestazione del documento</summary>
      <p class="note">Il titolo dell'intervento è il nome del progetto: «${esc(P.name || "Progetto senza nome")}».</p>
      <div class="row">${F("cmeCommittente", "Committente", c.doc?.committente || "", 'maxlength="120"')}${F("cmeLuogo", "Luogo dell'intervento", c.doc?.luogo || "", 'maxlength="120"')}</div>
      <div class="row">${F("cmeProgettista", "Progettista", c.doc?.progettista || "", 'maxlength="120"')}<div></div></div></details>
    <div class="btns"><button class="btn primary" id="cmePrint">Stampa o salva PDF (A4)</button><button class="btn" id="cmeXlsx">Excel</button><button class="btn" id="cmeXpwe">PriMus (.xpwe)</button><button class="btn" id="cmeCsv">CSV</button><button class="btn" id="cmeHtml">Documento HTML</button><button class="btn" id="cmeNp">Nuovo prezzo con analisi</button></div>` : (pz ? `<div class="btns"><button class="btn" id="cmeNp">Nuovo prezzo con analisi</button></div>` : "")}
    ${CMS.np ? cmeNpHTML() : ""}
    <p class="note">Quantità e importi sono calcolati dal programma, non dall'intelligenza artificiale. Le voci proposte vanno controllate: la scelta resta tua.</p></div>`;
}
function cmeMisureHTML(v, qm){
  const rows = v.misure.map((m, i) => `<tr class="sub"><td colspan="3"><div class="cmeMis"><input class="inp" data-cme-m="${i}" data-f="des" value="${esc(m.des)}" placeholder="descrizione" aria-label="Descrizione misura">${["n", "a", "b", "h"].map(f => `<input class="inp mini" data-cme-m="${i}" data-f="${f}" value="${m[f] == null ? "" : fmt(m[f], 3)}" inputmode="decimal" aria-label="${({n:"Parti uguali", a:"Lunghezza", b:"Larghezza", h:"Altezza o peso"})[f]}" placeholder="${({n:"par.ug.", a:"lung.", b:"larg.", h:"H/peso"})[f]}">`).join("")}<button class="btn mini" data-cme-mdel="${i}" aria-label="Togli la riga">×</button></div></td><td class="num">${fmt(misuraQ(m))}</td></tr>`).join("");
  const links = v.link.map((l, i) => { const x = qm.get(l.key); return `<tr class="sub"><td colspan="3">${x ? `dal modello: ${esc(x.voce)} <span class="note">(${fmt(x.q)} ${esc(x.um)})</span>` : `<span class="warn">quantità non più nel modello</span>`} × <input class="inp mini" data-cme-c="${i}" value="${fmt(l.coeff, 4)}" inputmode="decimal" aria-label="Coefficiente"> <button class="btn mini" data-cme-ldel="${i}" aria-label="Togli il collegamento">×</button></td><td class="num">${x ? fmt(x.q * l.coeff) : "0"}</td></tr>`; }).join("");
  return `${rows}${links}<tr class="sub"><td colspan="4"><div class="btns"><button class="btn" data-cme-madd="${esc(v.id)}">Aggiungi riga di misura</button><button class="btn" data-cme-vdel="${esc(v.id)}">Elimina la voce</button></div>${v.np && v.analisi ? `<p class="note">Analisi: ${(() => { const a = analisiPrezzo(v.analisi); return `materiali ${eur(a.mat)} · manodopera ${eur(a.mo)} · noli ${eur(a.nolo)} · trasporti ${eur(a.tra)} · spese generali ${fmt(v.analisi.sg)} % ${eur(a.sg)} · utile ${fmt(v.analisi.ut)} % ${eur(a.ut)} = ${eur(a.prezzo)} €/${esc(v.um)}`; })()}</p>` : `<p class="note" title="${esc(v.des)}">${esc(v.des)}</p>`}</td></tr>`;
}
/** Collegamento al modello: per le finestre (n.) a prezzo m² il coefficiente è la superficie del vano. */
/** Peso medio di una ringhiera in ferro semplice (piatti e tondi), kg per metro: il coefficiente resta modificabile nel collegamento. */
const RINGHIERA_KG_M = 25;
const cmeCoeffUm = (row, voce) => row.key === "ringhiera" ? "kg/m" : voce.um;
function cmeCoeff(row, voce){
  if (row.um === voce.um) return 1;
  const m = String(row.key).match(/^ap:\w+:[^:]*:(\d+):(\d+)$/);
  if (row.um === "n." && voce.um === "m²" && m) return +(m[1] * m[2] / 1e4).toFixed(4);
  if (row.key === "ringhiera" && voce.um === "kg") return RINGHIERA_KG_M;   // ringhiere a peso: kg per metro, da verificare sul disegno
  return null;   // unità diverse: niente collegamento automatico
}
/** Lavorazioni in più sulla stessa quantità: una parete intonacata va anche tinteggiata (stessa superficie, seconda voce). */
const cmeExtra = r => /^fin:intonaco/.test(r.key) ? [{...r, key:"fin:bianco", voce:"Finitura bianco", label:`Tinteggiatura su ${r.voce.toLowerCase().replace(/^finitura /, "")}`, linkKey:r.key}]
  : /^fin_e:intonaco/.test(r.key) ? [{...r, key:"fin_e:tinta", voce:"Finitura esterna tinteggiata", label:`Tinteggiatura esterna su ${r.voce.toLowerCase().replace(/^finitura esterna /, "")}`, linkKey:r.key}] : [];
function cmeCompute(){
  const rows = computo().filter(r => queryForRow(r)).flatMap(r => [r, ...cmeExtra(r)]), c = cmeP();
  const linkedTo = new Map(); for (const v of c.voci) for (const l of v.link) linkedTo.set(l.key, [...(linkedTo.get(l.key) || []), v.codice]);
  CMS.props = rows.map(r => { const lk = r.linkKey || r.key, ps = proposte(CMS.ix, r, 3).filter(p => cmeCoeff(r, p.v) != null);
    // già collegata: una delle voci proposte è già sulla stessa quantità; per le righe semplici basta un collegamento qualsiasi
    const codes = linkedTo.get(lk) || [], hasExtra = cmeExtra(r).length > 0 || !!r.linkKey;
    const linked = codes.some(cod => ps.some(p => p.v.codice === cod)) || (!hasExtra && codes.length > 0);
    return {r, lk, ps, pick:linked || !ps.length ? -1 : 0, linked}; });
}
function cmePropsHTML(){
  return `<div class="tblwrap"><table class="olist cmeProps"><thead><tr><th></th><th>Dal modello</th><th>Voce proposta</th></tr></thead><tbody>${CMS.props.map((p, i) => `<tr><td><input type="checkbox" data-cme-pk="${i}" ${p.pick >= 0 ? "checked" : ""} ${p.ps.length ? "" : "disabled"} aria-label="Collega ${esc(p.r.label || p.r.voce)}"></td><td>${esc(p.r.label || p.r.voce)}<br><span class="note">${fmt(p.r.q, p.r.um === "n." ? 0 : 2)} ${esc(p.r.um)}${p.linked ? " · già collegata" : ""}</span></td><td>${p.ps.length ? `<select class="inp" data-cme-ps="${i}" aria-label="Voce per ${esc(p.r.voce)}">${p.ps.map((x, k) => `<option value="${k}" ${Math.max(0, p.pick) === k ? "selected" : ""}>${esc(x.v.codice)} · ${esc(x.v.breve.slice(0, 70))} · ${eur(x.v.prezzo)} €/${esc(x.v.um)}${cmeCoeff(p.r, x.v) !== 1 ? ` (× ${fmt(cmeCoeff(p.r, x.v), 2)} ${esc(cmeCoeffUm(p.r, x.v))})` : ""}</option>`).join("")}</select>` : `<span class="note">nessuna voce compatibile: cerca a mano</span>`}</td></tr>`).join("")}</tbody></table></div>
    <div class="btns"><button class="btn primary" id="cmeLink">Collega le voci scelte</button><button class="btn" id="cmePropsClose">Chiudi</button></div>`;
}
function cmeNpHTML(){
  const a = CMS.np, ap = analisiPrezzo(a), T = {mat:"Materiale", mo:"Manodopera", nolo:"Nolo", tra:"Trasporto"};
  return `<div class="exp" id="cmeNpBox"><header><h4>Nuovo prezzo con analisi</h4><span class="tag">All. I.14</span></header>
    <div class="row">${F("cmeNpDes", "Descrizione della lavorazione", a.des, 'maxlength="400"')}${F("cmeNpUm", "u.m.", a.um, 'maxlength="12"')}</div>
    <div class="tblwrap"><table class="olist"><thead><tr><th>Tipo</th><th>Descrizione</th><th>u.m.</th><th>Quantità</th><th>€/u.m.</th><th>Importo</th></tr></thead><tbody>${a.righe.map((x, i) => `<tr><td><select class="inp" data-np="${i}" data-f="tipo">${Object.entries(T).map(([k, n]) => `<option value="${k}" ${x.tipo === k ? "selected" : ""}>${n}</option>`).join("")}</select></td><td><input class="inp" data-np="${i}" data-f="des" value="${esc(x.des)}"></td><td><input class="inp mini" data-np="${i}" data-f="um" value="${esc(x.um)}"></td><td><input class="inp mini" data-np="${i}" data-f="q" value="${fmt(x.q, 3)}" inputmode="decimal"></td><td><input class="inp mini" data-np="${i}" data-f="pu" value="${fmt(x.pu, 2)}" inputmode="decimal"></td><td class="num">${eur((x.q || 0) * (x.pu || 0))}</td></tr>`).join("")}</tbody></table></div>
    <div class="row">${F("cmeNpSg", "Spese generali %", fmt(a.sg), 'inputmode="decimal"')}${F("cmeNpUt", "Utile d'impresa %", fmt(a.ut), 'inputmode="decimal"')}</div>
    <p class="note">Costo ${eur(ap.costo)} + spese generali ${eur(ap.sg)} + utile ${eur(ap.ut)} = <b>${eur(ap.prezzo)} €</b> · manodopera ${fmt(ap.moPct, 1)} %</p>
    <div class="btns"><button class="btn" id="cmeNpRow">Aggiungi componente</button><button class="btn primary" id="cmeNpOk" ${a.des.trim() && ap.prezzo > 0 ? "" : "disabled"}>Crea il nuovo prezzo</button><button class="btn" id="cmeNpNo">Annulla</button></div></div>`;
}

/** Stampa del computo in A4 (anche «Salva come PDF» del sistema): documento in un riquadro nascosto, caratteri caricati prima. */
async function cmePrint(){
  const html = computoDocumento(cmeP(), cmeModel(), {titolo:P.name || "Progetto senza nome", voceModello:x => x.voce});
  document.getElementById("cmePrintFrame")?.remove();
  const f = document.createElement("iframe"); f.id = "cmePrintFrame"; f.title = "Computo da stampare";
  Object.assign(f.style, {position:"fixed", right:"0", bottom:"0", width:"0", height:"0", border:"0", visibility:"hidden"});
  document.body.appendChild(f);
  await new Promise(res => { f.onload = res; f.srcdoc = html; });
  try { await Promise.race([f.contentDocument.fonts.ready, sleep(2500)]); } catch(_){}
  try { f.contentWindow.focus(); f.contentWindow.print(); }
  catch(e){ toast("La stampa non è disponibile qui: scarica il documento HTML e stampalo dal browser.", true); }
}

/* --- eventi --- */
function cmeSearch(){ const q = $("#cmeQ")?.value || ""; CMS.q = q; const a = assistente(CMS.ix, q, {limit:10}); CMS.hits = a.hits; CMS.qty = a.quantita; renderList(); $("#cmeQ")?.focus(); }
function cmeMeta(){ const c = cmeP(); if (CMS.pz && (!c.prezzario || !c.voci.length)) c.prezzario = {nome:CMS.pz.nome, edizione:CMS.pz.edizione, demo:!!CMS.pz.demo}; }
const cmeVoce = id => cmeP().voci.find(v => v.id === id);
$("#panel-list").addEventListener("keydown", e => { if (e.target.id === "cmeQ" && e.key === "Enter"){ e.preventDefault(); cmeSearch(); } });
$("#panel-list").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b || !b.closest("#cmeBox")) return;
  const c = cmeP(), d = b.dataset;
  if (b.id === "cmeLoad") return $("#fPrez").click();
  if (b.id === "cmeFind") return cmeSearch();
  if (b.id === "cmeProps"){ cmeCompute(); return renderList(); }
  if (b.id === "cmePropsClose"){ CMS.props = null; return renderList(); }
  if (b.id === "cmeLink"){
    const scelte = [];
    for (const p of CMS.props) if (p.pick >= 0 && p.ps[p.pick]){ const voce = p.ps[p.pick].v; scelte.push({row:{...p.r, key:p.lk}, voce, coeff:cmeCoeff(p.r, voce)}); }
    cmeMeta(); const r = collegaModello(c, scelte);
    for (const s of scelte){ const v = c.voci.find(x => x.codice === s.voce.codice && !x.np), l = v?.link.find(x => x.key === s.row.key); if (l) l.coeff = s.coeff; }
    CMS.props = null; CMS.msg = `Collegate ${r.link} quantità del modello (${r.nuove} voci nuove).`; return commit();
  }
  if (d.cmeAdd != null){ const h = CMS.hits?.[+d.cmeAdd]; if (!h) return; cmeMeta(); const v = voceDaPrezzario(c, h.v);
    if (CMS.qty && CMS.qty.um === v.um) v.misure.push({des:"dalla descrizione", n:null, a:CMS.qty.q, b:null, h:null});
    CMS.open.add(v.id); CMS.msg = `Aggiunta ${v.codice}.`; return commit(); }
  if (d.cmeOpen){ CMS.open.has(d.cmeOpen) ? CMS.open.delete(d.cmeOpen) : CMS.open.add(d.cmeOpen); return renderList(); }
  const host = (() => { let t = b.closest("tr"); while (t && !t.dataset.vid) t = t.previousElementSibling; return t ? cmeVoce(t.dataset.vid) : null; })();
  if (d.cmeMadd){ cmeVoce(d.cmeMadd)?.misure.push({des:"", n:null, a:null, b:null, h:null}); return commit(); }
  if (d.cmeVdel){ c.voci = c.voci.filter(v => v.id !== d.cmeVdel); CMS.open.delete(d.cmeVdel); return commit(); }
  if (d.cmeMdel != null && host){ host.misure.splice(+d.cmeMdel, 1); return commit(); }
  if (d.cmeLdel != null && host){ host.link.splice(+d.cmeLdel, 1); return commit(); }
  if (b.id === "cmeUpd"){ if (!confirm(`Aggiornare prezzi e descrizioni delle voci a «${CMS.pz.nome} ${CMS.pz.edizione}»? I nuovi prezzi (NP) restano come sono.`)) return;
    const diff = aggiornaEdizione(c, CMS.pz); CMS.msg = diff.length ? `Aggiornate: ${diff.filter(x => x.dopo != null).length} voci cambiate${diff.some(x => x.stato === "assente") ? `, ${diff.filter(x => x.stato === "assente").length} non presenti nel nuovo prezzario (prezzo lasciato com'era): ${diff.filter(x => x.stato === "assente").map(x => x.codice).join(", ")}` : ""}.` : "Nessun prezzo cambiato."; return commit(); }
  if (b.id === "cmeNp"){ CMS.np = {des:"", um:"m²", sg:15, ut:10, righe:[{tipo:"mat", des:"", um:"", q:1, pu:0}, {tipo:"mo", des:"Operaio qualificato", um:"h", q:0, pu:0}]}; return renderList(); }
  if (b.id === "cmeNpRow"){ CMS.np.righe.push({tipo:"mat", des:"", um:"", q:1, pu:0}); return renderList(); }
  if (b.id === "cmeNpNo"){ CMS.np = null; return renderList(); }
  if (b.id === "cmeNpOk"){ const v = nuovoPrezzo(c, CMS.np); CMS.np = null; CMS.open.add(v.id); CMS.msg = `Creato ${v.codice}: ${eur(v.prezzo)} €/${v.um}.`; return commit(); }
  if (b.id === "cmePrint") return cmePrint();
  if (["cmeXlsx", "cmeXpwe", "cmeCsv", "cmeHtml"].includes(b.id)){
    const qm = cmeModel(), lab = x => x.voce, base = slug() + "-computo-estimativo", opt = {titolo:P.name || "Progetto senza nome", voceModello:lab};
    if (b.id === "cmeXpwe") return saveFile(base + ".xpwe", toXPWE(c, qm, opt));
    if (b.id === "cmeHtml") return saveFile(base + ".html", new Blob([computoDocumento(c, qm, opt)], {type:"text/html"}));
    if (b.id === "cmeCsv") return saveFile(base + ".csv", toCSV(tabella(c, qm, lab)));
    return saveFile(base + ".xlsx", new Blob([computoXLSX(c, qm, opt, fflate.zipSync, fflate.strToU8)], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  }
});
$("#panel-list").addEventListener("change", e => {
  const t = e.target; if (!t.closest("#cmeBox")) return;
  const c = cmeP(), d = t.dataset, v = num(t.value);
  if (t.id === "cmePz") return cmeSelect(t.value);
  if (t.id === "cmeQ"){ CMS.q = t.value; return; }
  if (["cmeCommittente", "cmeLuogo", "cmeProgettista"].includes(t.id)){ c.doc = c.doc || {}; c.doc[{cmeCommittente:"committente", cmeLuogo:"luogo", cmeProgettista:"progettista"}[t.id]] = t.value.slice(0, 120); return commit(); }
  if (t.id === "cmeSic"){ c.sic.pct = clamp(v ?? 0, 0, 20); return commit(); }
  if (t.id === "cmeRib"){ c.ribasso = clamp(v ?? 0, 0, 80); return commit(); }
  if (t.id === "cmeRibSu"){ c.ribassoSu = t.value === "netto" ? "netto" : "lavori"; return commit(); }
  if (d.cmePr){ const x = cmeVoce(d.cmePr); if (x && v != null && v >= 0){ x.prezzo = Math.round(v * 100) / 100; return commit(); } return renderList(); }
  if (d.cmePk != null){ const p = CMS.props[+d.cmePk]; p.pick = t.checked ? Math.max(0, +($(`[data-cme-ps="${d.cmePk}"]`)?.value || 0)) : -1; return; }
  if (d.cmePs != null){ const p = CMS.props[+d.cmePs]; p.pick = +t.value; const ck = $(`[data-cme-pk="${d.cmePs}"]`); if (ck) ck.checked = true; return renderList(); }
  let tr = t.closest("tr"); while (tr && !tr.dataset.vid) tr = tr.previousElementSibling; const host = tr ? cmeVoce(tr.dataset.vid) : null;
  if (d.cmeM != null && host){ const m = host.misure[+d.cmeM]; if (!m) return; if (d.f === "des") m.des = t.value.slice(0, 200); else m[d.f] = t.value.trim() === "" ? null : v; return commit(); }
  if (d.cmeC != null && host){ const l = host.link[+d.cmeC]; if (l && v != null) l.coeff = v; return commit(); }
  if (d.np != null){ const r = CMS.np.righe[+d.np]; if (d.f === "q" || d.f === "pu") r[d.f] = v ?? 0; else r[d.f] = t.value; return renderList(); }
  if (t.id === "cmeNpDes"){ CMS.np.des = t.value; return renderList(); }
  if (t.id === "cmeNpUm"){ CMS.np.um = t.value; return; }
  if (t.id === "cmeNpSg"){ CMS.np.sg = clamp(v ?? 15, 0, 30); return renderList(); }
  if (t.id === "cmeNpUt"){ CMS.np.ut = clamp(v ?? 10, 0, 30); return renderList(); }
});
$("#fPrez").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) cmeLoadFile(f); });
// all'avvio: l'ultimo prezzario scelto
(async () => { await cmeListSaved(); let id = null; try { id = localStorage.getItem("pl-prezzario"); } catch(_){} if (id) await cmeSelect(id).catch(() => {}); else if (CMS.saved.length) renderList(); })();

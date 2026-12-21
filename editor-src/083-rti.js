/* ============================================================
   Relazione tecnica integrata (bozza) dal fascicolo: schema del Consiglio Notarile di Bologna (shared/rti.js).
   Dati in P.rti (non nel link per il cliente); i dati del tecnico restano nel dispositivo (localStorage).
   Stato legittimo: un piano di questo progetto (es. gli elaborati del titolo importati da DXF) o un progetto .json.
   Uscite: Word (.docx), PDF, DXF con i layer separati.
   ============================================================ */
const RTI_ST = {legittimo:null, nomeLeg:"", conf:null};
const rti = () => (P.rti = P.rti || {immobile:{}, catasto:{}, committente:{}, enti:{}, verifiche:{}, interventi:""});
const rtiTec = () => { try { return JSON.parse(localStorage.getItem("pl-tecnico") || "{}"); } catch(_){ return {}; } };
function rtiPulisci(r){ if (!r || typeof r !== "object") return undefined; const o = {}, S = (v, n = 300) => String(v ?? "").slice(0, n);
  for (const k of ["sopralluogo", "accessoData", "elaboratiData", "elaboratiTitolo", "luogo", "data", "descrizione", "note", "inCorso", "agibAllegato", "legLevel"]) if (r[k] != null) o[k] = S(r[k], k === "descrizione" || k === "note" ? 4000 : 300);
  for (const g of ["immobile", "catasto", "committente", "enti"]) o[g] = Object.fromEntries(Object.entries(r[g] || {}).filter(([, v]) => typeof v === "string" || typeof v === "boolean" || v === null).map(([k, v]) => [S(k, 40), typeof v === "string" ? S(v, 400) : v]));
  o.verifiche = Object.fromEntries(Object.entries(r.verifiche || {}).filter(([k]) => RTI_VERIFICHE.some(([x]) => x === k)).map(([k, v]) => [k, typeof v === "string" ? S(v, 300) : !!v]));
  // data degli interventi: solo se scelta esplicitamente (il vecchio entro2024 era una presunzione e non si migra)
  o.interventi = r.interventi === "entro" || r.interventi === "dopo" ? r.interventi : "";
  const su = +r.suAssentita; if (su > 0 && su <= 100000) o.suAssentita = su;
  if (r.allinea && typeof r.allinea === "object"){ const a = {}; for (const k of ["rot", "dx", "dy"]){ const v = +r.allinea[k]; if (isFinite(v) && Math.abs(v) <= 1e5) a[k] = v; } if (Object.keys(a).length) o.allinea = a; }
  if (r.corrispondente === true || r.corrispondente === false) o.corrispondente = r.corrispondente; return o; }
const rtiEntro = () => ({entro:true, dopo:false})[rti().interventi] ?? null;
/** Dati per rtiDocumento: progetto, fascicolo, tecnico, confronto. */
function rtiDati(){
  const r = rti(), f = P.fascicolo || fascNuovo(), im = {...r.immobile}, fi = f.immobile;
  for (const [k, v] of [["via", fi.indirizzo], ["comune", fi.comune], ["foglio", fi.foglio], ["particella", fi.particella], ["sub", fi.sub]]) if (!im[k] && v) im[k] = v;
  return {...r, immobile:im, fascicolo:f, tecnico:rtiTec(), confronto:RTI_ST.conf, data:r.data || new Date().toISOString().slice(0, 10), corrispondente:r.corrispondente};
}
function rtiLegittimo(){
  const r = rti(); if (r.legLevel && P.levels.some(l => l.id === r.legLevel)) return {stato:rtiStato(P, r.legLevel), nome:"piano «" + level(r.legLevel).name + "»"};
  return RTI_ST.legittimo ? {stato:RTI_ST.legittimo, nome:RTI_ST.nomeLeg} : null;
}
function rtiHTML(){
  const r = rti(), t = rtiTec(), d = rtiDati(), im = d.immobile, ca = r.catasto, c = r.committente;
  const inp = (g, k, lab, v, o = {}) => `<div class="f"><label class="lbl" for="rt_${g}_${k}">${lab}</label><input class="inp" id="rt_${g}_${k}" data-rt="${g}.${k}" value="${esc(v ?? "")}"${o.type ? ` type="${o.type}"` : ""} maxlength="${o.max || 120}"></div>`;
  const tri = (g, k, lab, v, si, no) => `<div class="f"><label class="lbl" for="rt_${g}_${k}">${lab}</label><select class="inp" id="rt_${g}_${k}" data-rt="${g}.${k}" data-tri="1"><option value=""${v == null ? " selected" : ""}>da definire</option><option value="1"${v === true ? " selected" : ""}>${si}</option><option value="0"${v === false ? " selected" : ""}>${no}</option></select></div>`;
  const leg = rtiLegittimo(), conf = RTI_ST.conf;
  return `<h5 class="exp-sec">Relazione tecnica integrata</h5>
  <div class="exp" id="rtiBox"><header><h4>RTI per la compravendita</h4><span class="tag">schema notariato di Bologna</span></header>
    <p class="note">Bozza sullo schema condiviso da Consiglio Notarile di Bologna, Ordini e Collegio (protocollo del 12/7/2017), compilata con i dati del fascicolo: titoli, agibilità, impianti, APE e confronto tra stato legittimo e rilievo. La verifica e la firma restano del tecnico.</p>
    <details id="rtiTecBox"><summary>Tecnico incaricato${t.nome ? " · " + esc(t.nome) : ""}</summary><p class="note">Resta solo in questo dispositivo, per tutte le relazioni.</p>
      <div class="row">${inp("tec", "titolo", "Titolo", t.titolo, {max:20})}${inp("tec", "nome", "Nome e cognome", t.nome)}</div>
      <div class="row">${inp("tec", "natoA", "Nato a", t.natoA)}${inp("tec", "natoIl", "Il", t.natoIl, {type:"date"})}</div>
      <div class="row">${inp("tec", "domicilio", "Domicilio professionale", t.domicilio)}${inp("tec", "tel", "Telefono", t.tel, {max:40})}${inp("tec", "pec", "PEC", t.pec)}</div>
      <div class="row">${inp("tec", "albo", "Albo dei", t.albo)}${inp("tec", "provAlbo", "Provincia", t.provAlbo, {max:40})}${inp("tec", "numero", "N. iscrizione", t.numero, {max:20})}</div></details>
    <details><summary>Committente e immobile</summary>
      <div class="row">${inp("committente", "nome", "Committente", c.nome)}${inp("committente", "qualita", "In qualità di", c.qualita || "Proprietario", {max:60})}</div>
      <div class="row">${inp("committente", "natoA", "Nato a", c.natoA)}${inp("committente", "natoIl", "Il", c.natoIl, {type:"date"})}${inp("committente", "cf", "C.F. / P.IVA", c.cf, {max:20})}</div>
      ${inp("committente", "residenza", "Residente in", c.residenza)}
      <div class="f"><label class="lbl" for="rt_committente_testo">Più committenti: testo completo (sostituisce i campi sopra)</label><textarea class="inp" id="rt_committente_testo" data-rt="committente.testo" rows="2" maxlength="400" placeholder="es. Sig.ra … (C.F. …) e Sig. … (C.F. …), residenti in …, in qualità di proprietari per 1/2 ciascuno">${esc(c.testo || "")}</textarea></div>
      <div class="row">${inp("immobile", "localita", "Località", im.localita)}${inp("immobile", "comune", "Comune", im.comune)}${inp("immobile", "provincia", "Provincia", im.provincia, {max:20})}</div>
      <div class="row">${inp("immobile", "via", "Via", im.via)}${inp("immobile", "civico", "Civico", im.civico, {max:10})}${inp("immobile", "confini", "Confinante con", im.confini)}</div>
      <div class="row">${inp("immobile", "sezione", "Sezione", im.sezione, {max:10})}${inp("immobile", "foglio", "Foglio", im.foglio, {max:10})}${inp("immobile", "particella", "Particella", im.particella, {max:10})}${inp("immobile", "sub", "Sub.", im.sub, {max:10})}</div></details>
    <details><summary>A. Conformità catastale</summary>
      <div class="row">${inp("catasto", "categoria", "Categoria", ca.categoria, {max:10})}${inp("catasto", "classe", "Classe", ca.classe, {max:10})}${inp("catasto", "consistenza", "Consistenza", ca.consistenza, {max:30})}</div>
      <div class="row">${inp("catasto", "depositata", "Planimetria depositata il", ca.depositata, {type:"date"})}${inp("catasto", "protocollo", "Protocollo", ca.protocollo, {max:40})}${inp("catasto", "estratta", "Estratta il", ca.estratta, {type:"date"})}</div>
      <div class="row">${inp("r", "sopralluogo", "Sopralluogo del", r.sopralluogo, {type:"date"})}${tri("catasto", "conforme", "Dati e planimetria", ca.conforme, "sono conformi", "non sono conformi")}</div>
      <div class="f"><label class="lbl" for="rt_catasto_note">Note e osservazioni (ragioni della non conformità)</label><textarea class="inp" id="rt_catasto_note" data-rt="catasto.note" rows="2" maxlength="4000">${esc(ca.note || "")}</textarea></div>
      <div class="f"><label class="lbl" for="rt_r_descrizione">Descrizione dell'immobile</label><textarea class="inp" id="rt_r_descrizione" data-rt="r.descrizione" rows="2" maxlength="4000">${esc(r.descrizione || "")}</textarea></div></details>
    <details${conf || leg ? " open" : ""}><summary>B. Titoli e confronto con il rilievo</summary>
      <p class="note">I titoli edilizi, l'agibilità, gli impianti e l'APE arrivano dai documenti del fascicolo (${(P.fascicolo?.documenti || []).length}). Lo stato legittimo è il disegno degli elaborati dell'ultimo titolo: importa le tavole (DXF, DWG o PDF) in un piano a parte di questo progetto, oppure apri il progetto in cui le hai ridisegnate.</p>
      <div class="row"><div class="f"><label class="lbl" for="rtLegLev">Stato legittimo</label><select class="inp" id="rtLegLev"><option value="">${RTI_ST.legittimo ? esc(RTI_ST.nomeLeg) : "— scegli —"}</option>${P.levels.filter(l => l.id !== S.level).map(l => `<option value="${l.id}"${r.legLevel === l.id ? " selected" : ""}>piano «${esc(l.name)}»</option>`).join("")}</select></div>
        <div class="f"><span class="lbl">Rilievo</span><div class="note">piano corrente «${esc(level().name)}»</div></div></div>
      <div class="row">${inp("enti", "comune", "Accesso agli atti: Comune di", r.enti.comune || im.comune)}${inp("r", "accessoData", "Accesso eseguito il", r.accessoData, {type:"date"})}${inp("r", "elaboratiData", "Elaborati estratti il", r.elaboratiData, {type:"date"})}</div>
      <div class="row"><div class="f"><label class="lbl" for="rtInterventi">Differenze realizzate</label><select class="inp" id="rtInterventi"><option value=""${!r.interventi ? " selected" : ""}>data non nota</option><option value="entro"${r.interventi === "entro" ? " selected" : ""}>entro il 24/05/2024 (comma 1-bis)</option><option value="dopo"${r.interventi === "dopo" ? " selected" : ""}>dopo il 24/05/2024 (2%)</option></select></div>
        <div class="f"><label class="lbl" for="rtSu">Superficie utile assentita dal titolo (m²)</label><input class="inp" id="rtSu" type="number" min="0" step="0.01" value="${r.suAssentita ?? ""}" placeholder="dal titolo che ha abilitato la realizzazione"></div></div>
      <p class="note">Comma 1-ter: conta la sola superficie assentita dal titolo che ha abilitato la realizzazione, senza frazionamenti successivi; non quella rilevata né la somma dei locali disegnati. Senza data o superficie la soglia resta indeterminata.</p>
      <details><summary>Allineamento a mano (facoltativo)</summary><p class="note">Rotazione in gradi attorno all'origine dello stato legittimo e spostamento in metri; vuoto = automatico.</p>
        <div class="row">${["rot", "dx", "dy"].map(k => `<div class="f"><label class="lbl" for="rtAl_${k}">${{rot:"Rotazione (°)", dx:"Spostamento X (m)", dy:"Spostamento Y (m)"}[k]}</label><input class="inp" id="rtAl_${k}" data-rtal="${k}" type="number" step="any" value="${r.allinea?.[k] ?? ""}"></div>`).join("")}</div></details>
      <div class="btns"><button class="btn" id="rtLegFile">Apri lo stato legittimo da un progetto (.json)</button><button class="btn primary" id="rtConfronta"${leg ? "" : " disabled"}>Confronta con il rilievo</button></div>
      ${conf ? `<p class="note">Esito: <b>${conf.esito}</b> · soglia numerica ${conf.soglia.perc != null ? conf.soglia.perc + "%" : `non determinata (${conf.soglia.min}–${conf.soglia.max}%)`} · ${conf.difformita.filter(x => x.tolleranza === false).length} oltre soglia, ${conf.difformita.filter(x => x.tolleranza === null).length} da valutare. Il confronto non attesta la corrispondenza: la sceglie il tecnico qui sotto.</p>
        ${conf.avvisi.length ? `<ul class="fzStato">${conf.avvisi.map(a => `<li class="warn">${esc(a)}</li>`).join("")}</ul>` : ""}
        <ol class="fzVoci">${conf.difformita.map((x, i) => `<li>${esc(rtiEtichetta(x, i))}</li>`).join("") || "<li>Nessuna differenza</li>"}</ol>` : ""}
      ${tri("r", "corrispondente", "D. Corrispondenza agli elaborati (vuoto = non attestata)", r.corrispondente, "è corrispondente", "non è corrispondente")}
      <div class="f"><label class="lbl" for="rt_r_note">C. Altre note e osservazioni</label><textarea class="inp" id="rt_r_note" data-rt="r.note" rows="2" maxlength="4000">${esc(r.note || "")}</textarea></div></details>
    <details><summary>Nota: verifiche eseguite</summary><p class="note">Spunta le verifiche che hai eseguito; le altre restano escluse dalla relazione.</p>
      ${RTI_VERIFICHE.map(([k, n]) => `<label class="chk"><input type="checkbox" data-rtver="${k}"${r.verifiche[k] ? " checked" : ""}> ${esc(n)}</label>`).join("")}</details>
    <div class="row">${inp("r", "luogo", "Luogo", r.luogo || im.comune, {max:60})}${inp("r", "data", "Data", r.data || new Date().toISOString().slice(0, 10), {type:"date"})}</div>
    <div class="btns"><button class="btn primary" id="rtDocx">Bozza in Word</button><button class="btn" id="rtPdf">Bozza in PDF</button><button class="btn" id="rtDxf"${conf ? "" : " disabled"}>Confronto in DXF (layer)</button></div>
    <p class="note">Il DXF si apre in AutoCAD, che lo salva in DWG; layer separati per stato legittimo, rilievo, locali, difformità (demolito, nuovo, aperture) e cartiglio.</p></div>`;
}
function rtiSet(path, val){ const [g, k] = path.split(".");
  if (g === "tec"){ const t = rtiTec(); t[k] = val; try { localStorage.setItem("pl-tecnico", JSON.stringify(t)); } catch(_){} return; }
  const r = rti(); if (g === "r") r[k] = val; else (r[g] = r[g] || {})[k] = val; commit(); }
$("#panel-export").addEventListener("change", e => { const t = e.target;
  if (t.dataset?.rt){ const v = t.dataset.tri ? (t.value === "" ? null : t.value === "1") : t.value.trim(); rtiSet(t.dataset.rt, v); if (t.dataset.tri && t.dataset.rt === "r.corrispondente") renderExport(); return; }
  if (t.dataset?.rtver){ rti().verifiche[t.dataset.rtver] = t.checked; commit(); return; }
  if (t.id === "rtInterventi"){ rti().interventi = t.value; commit(); if (RTI_ST.conf) rtiConfronta(); else renderExport(); return; }
  if (t.id === "rtSu"){ const v = +t.value; if (v > 0) rti().suAssentita = v; else delete rti().suAssentita; commit(); if (RTI_ST.conf) rtiConfronta(); return; }
  if (t.dataset?.rtal){ const r = rti(), v = t.value === "" ? null : +t.value; r.allinea = r.allinea || {}; if (v == null || !isFinite(v)) delete r.allinea[t.dataset.rtal]; else r.allinea[t.dataset.rtal] = v; if (!Object.keys(r.allinea).length) delete r.allinea; commit(); if (RTI_ST.conf) rtiConfronta(); return; }
  if (t.id === "rtLegLev"){ rti().legLevel = t.value || undefined; RTI_ST.conf = null; commit(); renderExport(); }
});
function rtiConfronta(){ const leg = rtiLegittimo(); if (!leg){ toast("Scegli lo stato legittimo", true); return; }
  const r = rti(); RTI_ST.conf = rtiConfronto(leg.stato, rtiStato(P, S.level), {entro24maggio2024:rtiEntro(), superficieAssentita:r.suAssentita, ...(r.allinea ? {allinea:r.allinea} : {})}); renderExport();
  const c = RTI_ST.conf; toast(c.esito === "indeterminato" ? "Confronto indeterminato: vedi gli avvisi" : `${c.difformita.length} differenze: ${c.difformita.filter(x => x.tolleranza === false).length} oltre soglia, ${c.difformita.filter(x => x.tolleranza === null).length} da valutare`, c.esito === "indeterminato"); }
$("#panel-export").addEventListener("click", async e => { const b = e.target.closest("button"); if (!b || !b.id?.startsWith("rt")) return;
  if (b.id === "rtConfronta") rtiConfronta();
  if (b.id === "rtLegFile"){ const file = await fzScegli(".json,application/json"); if (!file) return;
    try { const d = JSON.parse(await file.text()); if (!d?.walls || !d.levels) throw new Error("non è un progetto di Pianta Libera");
      RTI_ST.legittimo = rtiStato(d, d.levels[0].id); RTI_ST.nomeLeg = "progetto «" + (d.name || file.name) + "»"; rti().legLevel = undefined; RTI_ST.conf = null; renderExport(); toast("Stato legittimo caricato");
    } catch(err){ toast("Stato legittimo: " + (err.message || err), true); } }
  const base = `${slug()}-RTI`, B = () => rtiDocumento(rtiDati());
  if (b.id === "rtDocx"){ const files = rtiDocxFiles(B(), "Relazione tecnica integrata — " + (P.name || ""));
    const z = fflate.zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, fflate.strToU8(v)])));
    await saveFile(base + ".docx", new Blob([z], {type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})); rtiTraccia("Word"); }
  if (b.id === "rtPdf"){ await saveFile(base + ".pdf", new Blob([pagesPDF(rtiPagine(B(), RTI_ST.conf), "Relazione tecnica integrata")], {type:"application/pdf"})); rtiTraccia("PDF"); }
  if (b.id === "rtDxf" && RTI_ST.conf) await saveFile(base + "-confronto.dxf", rtiDXF(RTI_ST.conf, "Confronto stato legittimo / rilievo — " + (P.name || "")));
});
function rtiTraccia(fmt){ fascAuto("pratica", `Bozza di relazione tecnica integrata (${fmt})${RTI_ST.conf ? `: ${RTI_ST.conf.difformita.filter(x => x.tolleranza !== true).length} difformità da valutare` : ""}`, "", "Architetto"); }

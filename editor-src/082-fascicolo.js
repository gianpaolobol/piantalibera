/* ============================================================
   Fascicolo dell'immobile (ecosistema): pannello nella scheda Esporta. Dati in P.fascicolo (shared/fascicolo.js).
   Non entra nel link per il cliente: lo scambio tra professionisti passa per il file (.json) finché non ci sono permessi per ruolo.
   ============================================================ */
const FZ = {apri:false, doc:false, dtipo:"pratica"};
const fasc = () => (P.fascicolo = P.fascicolo || fascNuovo());
/** Voce automatica dagli strumenti di Pianta Libera (planimetria catastale, pacchetto annuncio…). */
function fascAuto(tipo, titolo, testo = "", professione = "Altro"){ const v = fascAggiungi(fasc(), {tipo, titolo, testo, professione, auto:true}); if (v) save(); return v; }

/** Stato (agibilità, APE, impianti) e documenti: pratiche precedenti, RTI, DiCo, DiRi, APE, AQE. */
function fzDocumentiHTML(f){
  const D = f.documenti || [], st = fascStato(f), sel = (id, o, cur) => `<select class="inp" id="${id}">${Object.entries(o).map(([k, n]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  const lab = {presente:"ok", valido:"ok", da_verificare:"warn", in_scadenza:"warn", scaduto:"bad", non_risulta:"bad", assente:"bad"};
  const fld = (k, html, tipi) => `<div class="f" data-fzk="${tipi}"${tipi.split(" ").includes(FZ.dtipo) || tipi === "*" ? "" : " hidden"}>${html}</div>`;
  return `<h4 class="fzSub">Stato dell'immobile</h4>
    <ul class="fzStato"><li class="${lab[st.agibilita.stato]}">${esc(st.agibilita.testo)}</li><li class="${lab[st.ape.stato]}">${esc(st.ape.testo)}</li>
      ${st.impianti.length ? st.impianti.map(i => `<li class="ok">Impianto ${esc(FASC_IMPIANTI[i.impianto].toLowerCase())}: ${i.doc} del ${esc(i.data.split("-").reverse().join("/"))}</li>`).join("") : `<li class="warn">Impianti: nessuna DiCo o DiRi nel fascicolo.</li>`}
      ${st.avvisi.map(a => `<li class="warn">${esc(a)}</li>`).join("")}</ul>
    <p class="note">Promemoria calcolato dai documenti inseriti: va confermato sugli atti, non è un'attestazione.</p>
    <h4 class="fzSub">Documenti <span class="tag">${D.length}</span></h4>
    ${D.length ? `<ol class="fzVoci">${D.map(d => `<li>${esc(fascDocRiga(d))}${d.oggetto ? `<div class="note">${esc(d.oggetto)}</div>` : ""}${d.daVerificare ? `<button class="btn sm" data-fzok="${esc(d.id)}">Verificato</button>` : ""}<button class="btn sm" data-fzdoc="${esc(d.id)}" aria-label="Togli il documento">Togli</button></li>`).join("")}</ol>` : `<p class="note">Nessun documento ancora: inserisci le pratiche precedenti, le conformità degli impianti, APE e AQE, oppure leggi una RTI.</p>`}
    <details${FZ.doc ? " open" : ""} id="fzDocNuovo"><summary>Aggiungi un documento</summary>
      <div class="row"><div class="f"><label class="lbl" for="fzDTipo">Documento</label>${sel("fzDTipo", FASC_DOC, FZ.dtipo)}</div>
        <div class="f"><label class="lbl" for="fzDData">Data</label><input class="inp" type="date" id="fzDData"></div></div>
      <div class="row">${fld("tit", `<label class="lbl" for="fzDPr">Titolo edilizio</label>${sel("fzDPr", Object.fromEntries(Object.entries(FASC_PRATICHE).map(([k, v]) => [k, v.n])), "scia")}`, "pratica")}
        ${fld("ag", `<label class="lbl" for="fzDAg">Tipo</label>${sel("fzDAg", FASC_AGIBILITA, "scea")}`, "agibilita")}
        ${fld("imp", `<label class="lbl" for="fzDImp">Impianto</label>${sel("fzDImp", FASC_IMPIANTI, "elettrico")}`, "dico diri")}
        ${fld("cl", `<label class="lbl" for="fzDCl">Classe</label>${sel("fzDCl", Object.fromEntries(APE_CLASSI.map(c => [c, c])), "D")}`, "ape")}</div>
      <div class="row">${fld("num", `<label class="lbl" for="fzDNum">Numero o protocollo</label><input class="inp" id="fzDNum" maxlength="60" placeholder="es. P.G. 123456/2019">`, "*")}
        ${fld("ente", `<label class="lbl" for="fzDEnte">Ente o impresa</label><input class="inp" id="fzDEnte" maxlength="120" placeholder="es. Comune di Bologna">`, "*")}</div>
      <div class="row">${fld("dimp", `<label class="lbl" for="fzDDImp">Impianto realizzato il</label><input class="inp" type="date" id="fzDDImp">`, "diri")}
        ${fld("sc", `<label class="lbl" for="fzDSc">Scadenza (vuota = 10 anni)</label><input class="inp" type="date" id="fzDSc">`, "ape")}
        ${fld("aut", `<label class="lbl" for="fzDAut">Tecnico o impresa che firma</label><input class="inp" id="fzDAut" maxlength="120">`, "*")}</div>
      <div class="f"><label class="lbl" for="fzDOgg">Oggetto</label><input class="inp" id="fzDOgg" maxlength="300" placeholder="es. diversa distribuzione interna, frazionamento, rifacimento impianto"></div>
      <div class="btns"><button class="btn primary" id="fzDAdd">Aggiungi il documento</button></div></details>
    <div class="btns"><button class="btn" id="fzRti">Leggi una RTI (PDF o testo)</button><button class="btn" id="fzApe">Importa APE da APE Italia</button></div>`;
}
/** Testo di un PDF (tutte le pagine) con pdf.js, nel dispositivo. */
async function fzPdfTesto(file){
  await loadScript("https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.min.js");
  const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = new URL("https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/build/pdf.worker.min.js", location.href).href;
  const doc = await lib.getDocument({data:new Uint8Array(await readAs(file, "readAsArrayBuffer"))}).promise, righe = [];
  for (let i = 1; i <= Math.min(doc.numPages, 60); i++){ const tc = await (await doc.getPage(i)).getTextContent(); let y = null, r = [];
    for (const it of tc.items){ const yy = Math.round(it.transform[5]); if (y !== null && Math.abs(yy - y) > 2){ righe.push(r.join(" ")); r = []; } y = yy; if (it.str.trim()) r.push(it.str.trim()); }
    righe.push(r.join(" ")); }
  return righe.join("\n");
}
const fzScegli = accept => new Promise(res => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.onchange = () => res(i.files[0] || null); i.click(); });

function fascicoloHTML(){
  const f = P.fascicolo || fascNuovo(), im = f.immobile, inp = (id, lab, v, w = "") => `<div class="f"${w}><label class="lbl" for="fz_${id}">${lab}</label><input class="inp" id="fz_${id}" data-fz="${id}" value="${esc(v)}" maxlength="${id === "indirizzo" || id === "comune" ? 160 : 20}"></div>`;
  const opts = (o, cur) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(n)}</option>`).join("");
  return `<h5 class="exp-sec">Fascicolo dell'immobile</h5>
  <div class="exp" id="fzBox"><header><h4>Storico dell'immobile</h4><span class="tag">${f.voci.length} voc${f.voci.length === 1 ? "e" : "i"}</span></header>
    <p class="note">Un archivio che resta con l'immobile: chi ci lavora (tecnico, agenzia, notaio, amministratore, impresa…) aggiunge cosa ha fatto e ritrova il lavoro degli altri. Le voci di Pianta Libera (scheda catastale, pacchetto annuncio) si aggiungono da sole. Non va nel link per il cliente.</p>
    <div class="row">${inp("indirizzo", "Indirizzo", im.indirizzo)}${inp("comune", "Comune", im.comune)}</div>
    <div class="row">${inp("interno", "Interno", im.interno)}${inp("piano", "Piano", im.piano)}</div>
    <div class="row">${inp("foglio", "Foglio", im.foglio)}${inp("particella", "Particella", im.particella)}${inp("sub", "Sub.", im.sub)}</div>
    ${fzDocumentiHTML(f)}
    <h4 class="fzSub">Storico</h4>
    ${f.voci.length ? `<ol class="fzVoci">${f.voci.slice().reverse().map(v => `<li><b>${esc(v.data.split("-").reverse().join("/"))}</b> · ${esc(FASC_TIPI[v.tipo])} · ${esc(v.professione)}${v.autore ? " · " + esc(v.autore) : ""}<br>${esc(v.titolo)}${v.testo ? `<div class="note">${esc(v.testo).replace(/\n/g, "<br>")}</div>` : ""}<button class="btn sm" data-fzdel="${esc(v.id)}" aria-label="Togli la voce ${esc(v.titolo)}">Togli</button></li>`).join("")}</ol>` : `<p class="note">Nessuna voce ancora.</p>`}
    <details${FZ.apri ? " open" : ""} id="fzNuova"><summary>Aggiungi una voce</summary>
      <div class="row"><div class="f"><label class="lbl" for="fzTipo">Tipo</label><select class="inp" id="fzTipo">${opts(FASC_TIPI, "nota")}</select></div>
        <div class="f"><label class="lbl" for="fzProf">Professione</label><select class="inp" id="fzProf">${FASC_PROFESSIONI.map(p => `<option>${esc(p)}</option>`).join("")}</select></div></div>
      <div class="row"><div class="f"><label class="lbl" for="fzData">Data</label><input class="inp" type="date" id="fzData" value="${new Date().toISOString().slice(0, 10)}"></div>
        <div class="f"><label class="lbl" for="fzAut">Autore (facoltativo)</label><input class="inp" id="fzAut" maxlength="80"></div></div>
      <div class="f"><label class="lbl" for="fzTit">Titolo</label><input class="inp" id="fzTit" maxlength="160" placeholder="es. SCIA in sanatoria n. …, APE classe C, rifacimento bagno"></div>
      <div class="f"><label class="lbl" for="fzTxt">Descrizione</label><textarea class="inp" id="fzTxt" maxlength="4000" rows="3"></textarea></div>
      <div class="btns"><button class="btn primary" id="fzAdd">Aggiungi al fascicolo</button></div></details>
    <div class="btns"><button class="btn" id="fzTxtExp"${f.voci.length ? "" : " disabled"}>Scarica il fascicolo (testo)</button><button class="btn" id="fzJson">Passa a un collega (.json)</button><button class="btn" id="fzImp">Importa da un collega</button></div></div>`;
}
$("#panel-export").addEventListener("change", e => { const t = e.target;
  if (t.id === "fzDTipo"){ FZ.dtipo = t.value; $$("#fzDocNuovo [data-fzk]").forEach(el => el.hidden = !(el.dataset.fzk === "*" || el.dataset.fzk.split(" ").includes(t.value))); return; }
  if (t.dataset?.fz){ fasc().immobile[t.dataset.fz] = t.value.trim().slice(0, t.dataset.fz === "indirizzo" || t.dataset.fz === "comune" ? 160 : 20); commit(); } });
$("#panel-export").addEventListener("click", async e => { const b = e.target.closest("button"); if (!b) return;
  if (b.id === "fzAdd"){ const tit = $("#fzTit").value.trim(); if (!tit){ toast("Scrivi un titolo per la voce", true); return; }
    fascAggiungi(fasc(), {tipo:$("#fzTipo").value, professione:$("#fzProf").value, data:$("#fzData").value, autore:$("#fzAut").value, titolo:tit, testo:$("#fzTxt").value}); FZ.apri = false; commit(); renderExport(); toast("Voce aggiunta al fascicolo"); }
  if (b.id === "fzDAdd"){ const t = $("#fzDTipo").value, v = id => $(id)?.value.trim() || "";
    if (!v("#fzDData")){ toast("Indica la data del documento", true); return; }
    const d = fascDocAggiungi(fasc(), {tipo:t, data:v("#fzDData"), titolo:t === "pratica" ? v("#fzDPr") : v("#fzDAg"), impianto:v("#fzDImp"), classe:v("#fzDCl"), numero:v("#fzDNum"), ente:v("#fzDEnte"),
      dataImpianto:v("#fzDDImp"), scadenza:v("#fzDSc"), autore:v("#fzDAut"), oggetto:v("#fzDOgg"), fonte:"dichiarato"});
    if (!d){ toast("Documento già presente", true); return; }
    fascAggiungi(fasc(), {tipo:t === "ape" || t === "aqe" ? "ape" : t === "dico" || t === "diri" ? "impianti" : t === "catasto" ? "catasto" : "pratica", data:d.data, titolo:fascDocRiga(d).split(" · ").slice(1).join(" · "), auto:true});
    FZ.doc = false; commit(); renderExport(); toast("Documento aggiunto al fascicolo"); }
  if (b.dataset.fzdoc){ const f = fasc(); f.documenti = (f.documenti || []).filter(d => d.id !== b.dataset.fzdoc); commit(); renderExport(); }
  if (b.dataset.fzok){ const d = (fasc().documenti || []).find(d => d.id === b.dataset.fzok); if (d){ d.daVerificare = false; commit(); renderExport(); } }
  if (b.id === "fzRti"){ const file = await fzScegli(".pdf,.txt,application/pdf,text/plain"); if (!file) return;
    try { const testo = /\.pdf$/i.test(file.name) || file.type === "application/pdf" ? await fzPdfTesto(file) : await file.text();
      const trovati = fascPraticheDaTesto(testo); let n = 0;
      for (const d of trovati) if (fascDocAggiungi(fasc(), d)) n++;
      if (n) fascAggiungi(fasc(), {tipo:"pratica", titolo:`RTI letta: ${n} titol${n === 1 ? "o" : "i"} edilizi${n === 1 ? "o" : ""} riportat${n === 1 ? "o" : "i"} nel fascicolo`, testo:file.name, auto:true});
      commit(); renderExport(); toast(n ? `${n} document${n === 1 ? "o" : "i"} dalla RTI: controllali e segna «Verificato»` : "Nella RTI non ho trovato titoli edilizi con numero o data", !n);
    } catch(err){ toast("RTI: " + (err.message || err), true); } }
  if (b.id === "fzApe"){ const file = await fzScegli(".json,application/json"); if (!file) return;
    try { const d = fascDocAggiungi(fasc(), fascDaApeItalia(JSON.parse(await file.text()))); if (!d){ toast("APE già presente nel fascicolo", true); return; }
      fascAggiungi(fasc(), {tipo:"ape", data:d.data, titolo:`APE${d.classe ? " classe " + d.classe : ""} da APE Italia`, auto:true, professione:"Certificatore energetico"}); commit(); renderExport(); toast("APE aggiunto al fascicolo");
    } catch(err){ toast("APE Italia: " + (err.message || err), true); } }
  if (b.dataset.fzdel){ const f = fasc(); f.voci = f.voci.filter(v => v.id !== b.dataset.fzdel); commit(); renderExport(); }
  if (b.id === "fzTxtExp") await saveFile(`${slug()}-fascicolo.txt`, new Blob([fascTesto(fasc(), P.name)], {type:"text/plain;charset=utf-8"}));
  if (b.id === "fzJson") await saveFile(`${slug()}-fascicolo.json`, new Blob([JSON.stringify({tipo:"pianta-libera/fascicolo", ...fasc()}, null, 2)], {type:"application/json"}));
  if (b.id === "fzImp"){ const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = async () => { try { const d = fascPulisci(JSON.parse(await inp.files[0].text())); if (!d) throw new Error("file non valido");
      const f = fasc(), ids = new Set(f.voci.map(v => v.id)); let n = 0;
      for (const v of d.voci) if (!ids.has(v.id)){ f.voci.push(v); n++; }
      for (const [k, v] of Object.entries(d.immobile)) if (v && !f.immobile[k]) f.immobile[k] = v;
      f.voci.sort((a, b) => a.data.localeCompare(b.data)); commit(); renderExport(); toast(`${n} voc${n === 1 ? "e" : "i"} aggiunt${n === 1 ? "a" : "e"} dal collega`);
    } catch(err){ toast("Fascicolo: " + (err.message || err), true); } }; inp.click(); }
});

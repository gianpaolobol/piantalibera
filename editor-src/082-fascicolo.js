/* ============================================================
   Fascicolo dell'immobile v0 (ecosistema): pannello nella scheda Esporta. Dati in P.fascicolo (shared/fascicolo.js).
   Non entra nel link per il cliente: lo scambio tra professionisti passa per il file (.json) finché non ci sono permessi per ruolo.
   ============================================================ */
const FZ = {apri:false};
const fasc = () => (P.fascicolo = P.fascicolo || fascNuovo());
/** Voce automatica dagli strumenti di Pianta Libera (planimetria catastale, pacchetto annuncio…). */
function fascAuto(tipo, titolo, testo = "", professione = "Altro"){ const v = fascAggiungi(fasc(), {tipo, titolo, testo, professione, auto:true}); if (v) save(); return v; }

function fascicoloHTML(){
  const f = P.fascicolo || fascNuovo(), im = f.immobile, inp = (id, lab, v, w = "") => `<div class="f"${w}><label class="lbl" for="fz_${id}">${lab}</label><input class="inp" id="fz_${id}" data-fz="${id}" value="${esc(v)}" maxlength="${id === "indirizzo" || id === "comune" ? 160 : 20}"></div>`;
  const opts = (o, cur) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(n)}</option>`).join("");
  return `<h5 class="exp-sec">Fascicolo dell'immobile</h5>
  <div class="exp" id="fzBox"><header><h4>Storico dell'immobile</h4><span class="tag">${f.voci.length} voc${f.voci.length === 1 ? "e" : "i"}</span></header>
    <p class="note">Un archivio che resta con l'immobile: chi ci lavora (tecnico, agenzia, notaio, amministratore, impresa…) aggiunge cosa ha fatto e ritrova il lavoro degli altri. Le voci di Pianta Libera (scheda catastale, pacchetto annuncio) si aggiungono da sole. Non va nel link per il cliente.</p>
    <div class="row">${inp("indirizzo", "Indirizzo", im.indirizzo)}${inp("comune", "Comune", im.comune)}</div>
    <div class="row">${inp("interno", "Interno", im.interno)}${inp("piano", "Piano", im.piano)}</div>
    <div class="row">${inp("foglio", "Foglio", im.foglio)}${inp("particella", "Particella", im.particella)}${inp("sub", "Sub.", im.sub)}</div>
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
  if (t.dataset?.fz){ fasc().immobile[t.dataset.fz] = t.value.trim().slice(0, t.dataset.fz === "indirizzo" || t.dataset.fz === "comune" ? 160 : 20); commit(); } });
$("#panel-export").addEventListener("click", async e => { const b = e.target.closest("button"); if (!b) return;
  if (b.id === "fzAdd"){ const tit = $("#fzTit").value.trim(); if (!tit){ toast("Scrivi un titolo per la voce", true); return; }
    fascAggiungi(fasc(), {tipo:$("#fzTipo").value, professione:$("#fzProf").value, data:$("#fzData").value, autore:$("#fzAut").value, titolo:tit, testo:$("#fzTxt").value}); FZ.apri = false; commit(); renderExport(); toast("Voce aggiunta al fascicolo"); }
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

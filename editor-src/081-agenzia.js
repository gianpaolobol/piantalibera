/* ============================================================
   Modalità agenzia (PL-13): dalla planimetria catastale all'annuncio, senza modellare.
   Scheda (PDF o immagine) → lettura e riconoscimento (078/076) → modello BIM → arredo per stile (080)
   → spaccato, vista dall'alto, pianta → pacchetto. All'agente resta solo da confermare i locali dubbi.
   Si apre con ?agenzia nell'indirizzo o dal pannello della planimetria catastale.
   ============================================================ */
const AG = {stile:"contemporaneo", fase:0, err:"", res:null, busy:false, dubbi:[], file:null};
const AG_FASI = ["Leggo la scheda e copro i dati personali", "Riconosco muri, porte, finestre e locali", "Creo il modello 3D", "Arredo i locali", "Preparo spaccato, vista dall'alto e pianta"];
const AG_TIPI = [["Soggiorno", "soggiorno"], ["Soggiorno e cucina", "soggiorno"], ["Cucina", "cucina"], ["Camera", "camera"], ["Cameretta", "cameretta"], ["Bagno", "bagno"], ["Disimpegno", "disimpegno"], ["Ripostiglio", "ripostiglio"], ["Studio", "altro"], ["Balcone", "balcone"]];

function agHTML(){
  const r = AG.res, fasi = AG_FASI.map((t, i) => `<li class="${AG.busy && i === AG.fase ? "now" : (AG.busy ? i < AG.fase : r) ? "ok" : ""}">${esc(t)}</li>`).join("");
  const stili = Object.entries(STILI_ARREDO).map(([k, s]) => `<label class="agStile${AG.stile === k ? " on" : ""}"><input type="radio" name="agStile" value="${k}"${AG.stile === k ? " checked" : ""}> ${esc(s.nome)}</label>`).join("");
  return `<div class="agCard" role="dialog" aria-modal="true" aria-labelledby="agTit">
    <header><h2 id="agTit">Dalla planimetria catastale all'annuncio</h2><button class="btn" id="agChiudi" title="Apri l'editor completo">Editor completo</button></header>
    ${r ? "" : `<p class="note">Carica la scheda catastale (PDF dell'Agenzia delle Entrate, scansione o foto dritta). Pianta Libera ricostruisce la pianta, la arreda e prepara le immagini per i portali. La scheda resta su questo dispositivo: i dati personali vengono coperti prima di tutto.</p>
    <div class="agStili" role="radiogroup" aria-label="Stile dell'arredo">${stili}</div>
    <div class="btns"><button class="btn primary big" id="agScegli"${AG.busy ? " disabled" : ""}>Carica la planimetria catastale</button></div>`}
    ${AG.busy || AG.err ? `<ol class="agFasi">${fasi}</ol>` : ""}
    ${AG.err ? `<p class="agErr" role="alert">${esc(AG.err)}</p><div class="btns"><button class="btn" id="agScegli">Prova con un'altra scheda</button><button class="btn" id="agChiudi2">Apri nell'editor</button></div>` : ""}
    ${r ? `<p class="agOk" role="status"><b>${esc(r.titolo)}</b> · ${esc(r.sup)}</p>
      ${AG.dubbi.length ? `<div class="agDubbi"><h3>Controlla ${AG.dubbi.length === 1 ? "questo locale" : `questi ${AG.dubbi.length} locali`}</h3><p class="note">Il tipo è stato dedotto da superficie e forma: correggilo se serve, l'arredo si aggiorna.</p>
        ${AG.dubbi.map(d => `<label class="agDubbio"><span>${esc(d.etichetta)}</span><select class="inp" data-agroom="${esc(d.id)}">${AG_TIPI.map(([n]) => `<option${n === d.nome ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`).join("")}
        <div class="btns"><button class="btn" id="agAggiorna"${AG.busy ? " disabled" : ""}>Aggiorna le immagini</button></div></div>` : ""}
      <div class="agImg">${r.img.map(([t, u]) => `<figure><img src="${u}" alt="${esc(t)}"><figcaption>${esc(t)}</figcaption></figure>`).join("")}</div>
      <div class="agStili" role="radiogroup" aria-label="Cambia stile">${stili}</div>
      <div class="btns"><button class="btn primary big" id="agPack"${AG.busy ? " disabled" : ""}>Scarica il pacchetto per l'annuncio (.zip)</button>
        <button class="btn" id="agRestyle"${AG.busy ? " disabled" : ""}>Rifai con lo stile scelto</button><button class="btn" id="agScegli2">Nuova scheda</button><button class="btn" id="agChiudi3">Correggi nell'editor</button></div>
      <p class="note">Immagini illustrative ricostruite dalla planimetria catastale: misure, arredi e finiture sono da verificare. Il link 3D per il cliente si crea dall'editor (Esporta → Condividi).</p>` : ""}
  </div>`;
}
function agRender(){ let el = $("#agenzia"); if (!el){ el = document.createElement("div"); el.id = "agenzia"; document.body.appendChild(el); } el.innerHTML = agHTML(); el.hidden = false; document.body.classList.add("agOn"); }
function agClose(){ const el = $("#agenzia"); if (el) el.hidden = true; document.body.classList.remove("agOn"); refresh(); }
const agStep = async i => { AG.fase = i; agRender(); await sleep(40); };

/** Tutta la catena sulla scheda scelta. */
async function agDaScheda(file){
  Object.assign(AG, {busy:true, err:"", res:null, dubbi:[], file});
  try {
    newBlankProject(); P.name = file.name.replace(/\.[^.]+$/, ""); if ($("#projName")) $("#projName").value = P.name;
    await agStep(0);
    Object.assign(CATS, {file, page:1, pages:0, info:null, scale:"auto"}); await catLoad();
    await agStep(1);
    if (!A3S.preview) throw new Error(CATS.info?.lines?.slice(-1)[0] || "Non riesco a riconoscere la pianta: prova una scansione più nitida e dritta, o apri l'editor.");
    const guessed = A3S.preview.m.rooms.map(r => r.conf?.ok === false);
    await agStep(2); a3Generate();
    const L = level(), rooms = P.rooms.filter(r => r.level === L.id);
    if (!wallsOf(L.id).length) throw new Error("Il modello non ha muri: la scheda va controllata nell'editor.");
    AG.dubbi = rooms.map((r, i) => guessed[i] ? {id:r.id, nome:AG_TIPI.find(([n]) => n.toLowerCase() === String(r.name).toLowerCase())?.[0] || "Camera", etichetta:`${r.name} · ${fmt(roomAreas(r).net, 1)} m²`} : null).filter(Boolean);
    for (const d of AG.dubbi){ const r = P.rooms.find(x => x.id === d.id); if (r) r.name = d.nome; }
    AG.titolo = A3S.report?.title || "Pianta ricostruita";
    fascAuto("catasto", `Planimetria catastale importata: ${file.name}`, `${AG.titolo}. Ricostruzione illustrativa da verificare.`, "Agenzia immobiliare");
    await agImmagini();
  } catch(e){ console.error(e); AG.err = e.message || String(e); }
  finally { AG.busy = false; agRender(); }
}
/** Arredo nello stile scelto e immagini d'anteprima (le stesse che vanno nel pacchetto). */
async function agImmagini(){
  await agStep(3); Object.assign(ANN, {stileArredo:AG.stile, soloVuoti:false, pavimenti:true}); await arredaPiano();
  await agStep(4);
  const L = level(), rooms = P.rooms.filter(r => r.level === L.id), tot = rooms.reduce((s0, r) => s0 + roomAreas(r).net, 0);
  const anteprima = c => annThumb2(c, 900), fondo = ANN_SFONDO[ANN.sfondo] || "#ffffff";
  const img = [["Spaccato 3D", anteprima(annPortale(spaccatoCanvas({sfondo:"trasparente", res:1600}), fondo))], ["Vista dall'alto", anteprima(annPortale(spaccatoCanvas({sfondo:"trasparente", el:88, res:1600}), fondo))]];
  if (rooms.length){ const {svg, w, h} = annPiantaSVG("colori"); img.push(["Pianta a colori", anteprima(await svgToPng(svg, w, h, 1))]); }
  AG.res = {titolo:AG.titolo, sup:`${rooms.length} locali, ${tot.toLocaleString("it-IT", {minimumFractionDigits:2, maximumFractionDigits:2})} m² netti`, img};
}
function annThumb2(c, max){ const k = Math.min(1, max / Math.max(c.width, c.height)), t = document.createElement("canvas"); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); const g = t.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, t.width, t.height); return t.toDataURL("image/jpeg", .88); }

document.addEventListener("click", async e => {
  const b = e.target.closest("#agenzia button"); if (!b || AG.busy && !/agChiudi/.test(b.id)) return;
  if (b.id === "agScegli" || b.id === "agScegli2"){ const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".pdf,image/*"; inp.onchange = () => { const f = inp.files[0]; if (f) agDaScheda(f); }; inp.click(); }
  if (/^agChiudi/.test(b.id)) agClose();
  if (b.id === "agPack"){ AG.busy = true; agRender(); try { const files = await annPacchetto(); await saveFile(`${slug()}-annuncio.zip`, new Blob([fflate.zipSync(files, {level:0})], {type:"application/zip"})); toast("Pacchetto per l'annuncio pronto"); } catch(err){ toast("Pacchetto: " + (err.message || err), true); } finally { AG.busy = false; busy(""); agRender(); } }
  if (b.id === "agRestyle" || b.id === "agAggiorna"){ AG.busy = true; try { await agImmagini(); } catch(err){ AG.err = err.message || String(err); } finally { AG.busy = false; busy(""); agRender(); } }
});
document.addEventListener("change", e => {
  const t = e.target; if (!t.closest?.("#agenzia")) return;
  if (t.name === "agStile"){ AG.stile = t.value; if (!AG.busy) agRender(); }
  if (t.dataset.agroom){ const r = P.rooms.find(x => x.id === t.dataset.agroom), d = AG.dubbi.find(x => x.id === t.dataset.agroom); if (r){ r.name = t.value; if (d) d.nome = t.value; commit(); } }
});
if (new URLSearchParams(location.search).has("agenzia")) setTimeout(agRender, 0);

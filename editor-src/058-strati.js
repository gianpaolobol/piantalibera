/* ============================================================
   [Claude] Muri a strati con i retini dei materiali (P7-03 e P7-01, docs/obiettivo-plan7.md)
   - Ogni muro ha una stratigrafia: la sua (w.strati), altrimenti quella del suo tipo (054-muri.js),
     orientata con il primo strato verso il locale, altrimenti intonaco + muratura + intonaco.
   - Nelle tavole i muri tagliati si disegnano pieni (come prima) oppure a strati con i retini:
     «Automatico» = a strati a 1:50, pieni a 1:100 e 1:200 (consuetudine).
   - Calcolo in shared/strati.js; qui disegno, legenda e pannello del muro.
   ============================================================ */
/* strati del muro nell'ordine geometrico (+n → −n) */
function stratiW(w){ return stratiOf(w, w.strati || !TIPI_STRATI[w.wtype] ? 0 : wallInnerSide(w)); }
/* modo dei muri tagliati nelle tavole: "strati" o "pieni" */
function muriMode(T, scale){ const m = T.muri || "auto"; return m === "auto" ? (scale <= 50 ? "strati" : "pieni") : m; }

/* muri a strati nella pianta (chiamata da draw2D con pr.strati); sp = passo del retino in unità di disegno */
function drawWallLayers(g, ws, sp){
  const pieces = layerPieces(ws, P.openings, stratiW), used = new Set();
  g.save(); g.setLineDash([]);
  for (const p of pieces){ const q = p.pts.map(toS), M = STRATI_MAT[p.m] || STRATI_MAT.laterizio; used.add(p.m);
    g.beginPath(); quadPath(g, q); g.fillStyle = M.fill; g.fill();
    const segs = hatchSegments(q, M.retino, sp); if (segs.length){ g.beginPath(); for (const [a, b] of segs){ g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.strokeStyle = "#2b2b2b"; g.lineWidth = .55; g.stroke(); } }
  g.beginPath(); for (const p of pieces) quadPath(g, p.pts.map(toS)); g.strokeStyle = "#1c1c1c"; g.lineWidth = .8; g.stroke();
  g.restore();
  return used;
}
/* legenda dei materiali (in millimetri del foglio), dal basso verso l'alto a partire da y */
function stratiLegend(g, x, y, mats){
  const list = [...mats].filter(m => STRATI_MAT[m]); if (!list.length) return;
  list.forEach((m, i) => { const M = STRATI_MAT[m], yy = y - (list.length - 1 - i) * 4.6, q = [[x, yy - 3], [x + 8, yy - 3], [x + 8, yy + .6], [x, yy + .6]];
    g.poly(q, {fill:M.fill, stroke:"#1c1c1c", lw:.2});
    for (const [a, b] of hatchSegments(q, M.retino, 1.1)) g.line(a, b, .12, "#2b2b2b");
    g.text(M.nome, x + 10, yy, 2.4); });
  g.text("Materiali dei muri tagliati", x, y - list.length * 4.6 - .4, 2.4, {bold:true});
}

/* ---------- pannello del muro: stratigrafia ---------- */
/* strati come li vede l'utente: dal lato del locale verso l'altro lato */
function stratiView(w){ const geo = stratiW(w), side = wallInnerSide(w); return {side, list:side < 0 ? geo.slice().reverse() : geo}; }
function stratiHTML(w){
  const {list} = stratiView(w), own = !!w.strati, opts = cur => Object.entries(STRATI_MAT).map(([k, M]) => `<option value="${k}" ${k === cur ? "selected" : ""} title="${esc(M.nome)}">${esc(M.breve || M.nome)}</option>`).join("");
  return `<details class="strati" ${S.stratiOpen ? "open" : ""}><summary class="lbl">Stratigrafia · ${list.length} strati · ${fmt(w.thick * 100, 1)} cm${own ? "" : " (dal tipo)"}</summary>
    <p class="note">Dal lato del locale verso l'altro lato. Cambiando uno spessore cambia lo spessore del muro.</p>
    ${list.map((s, i) => `<div class="row3 str-row"><div class="f"><label class="lbl" for="strM${i}">Strato ${i + 1}</label><select id="strM${i}" class="inp" data-str="${i}" data-k="m">${opts(s.m)}</select></div>
      <div class="f"><label class="lbl" for="strT${i}">cm</label><input id="strT${i}" class="inp" data-str="${i}" data-k="t" inputmode="decimal" value="${fmt(s.t * 100, 1)}"></div>
      <div class="f"><span class="lbl">&nbsp;</span><button class="btn" data-strdel="${i}" ${list.length < 2 ? "disabled" : ""} aria-label="Togli lo strato ${i + 1}">Togli</button></div></div>`).join("")}
    <div class="btns"><button class="btn" id="strAdd">Aggiungi strato</button><button class="btn" id="strFlip">Inverti gli strati</button>${own ? `<button class="btn" id="strReset">Torna agli strati del tipo</button>` : ""}</div></details>`;
}
/* salva la lista vista dall'utente (dal lato del locale) nel muro, aggiornando lo spessore se cambia */
function stratiSave(w, view, side){
  const geo = (side < 0 ? view.slice().reverse() : view).map(s => ({m:s.m, t:+s.t.toFixed(4)})), t = +geo.reduce((a, s) => a + s.t, 0).toFixed(4);
  if (!(t > .01 && t < 2)){ toast("Spessore totale fra 1 e 200 cm", true); renderInspector(); return; }
  S.stratiOpen = true;
  if (Math.abs(t - w.thick) > 1e-4) setWallsThickness([w], t, null, geo); else { w.strati = geo; commit(); }
  setTimeout(renderInspector, 0);
}
$("#panel-props").addEventListener("change", e => {
  const t = e.target; if (t.dataset.str == null) return; const w = selectedWalls()[0]; if (!w) return;
  const {list, side} = stratiView(w), i = +t.dataset.str, s = list[i]; if (!s) return;
  if (t.dataset.k === "m") s.m = STRATI_MAT[t.value] ? t.value : s.m;
  else { const v = num(t.value); if (!(v > 0 && v < 200)){ toast("Spessore dello strato in centimetri, maggiore di zero", true); renderInspector(); return; } s.t = v / 100; }
  stratiSave(w, list, side);
});
$("#panel-props").addEventListener("click", e => {
  const b = e.target.closest("#strAdd, #strFlip, #strReset, [data-strdel]"); if (!b) return; const w = selectedWalls()[0]; if (!w) return;
  const {list, side} = stratiView(w);
  if (b.id === "strReset"){ delete w.strati; S.stratiOpen = true; const ty = WALL_TYPE[w.wtype]; if (ty && Math.abs(ty.t - w.thick) > 1e-4) setWallsThickness([w], ty.t, ty.id); else commit(); setTimeout(renderInspector, 0); return; }
  if (b.id === "strAdd") list.push({m:"intonaco", t:.015});
  else if (b.id === "strFlip") list.reverse();
  else list.splice(+b.dataset.strdel, 1);
  stratiSave(w, list, side);
});
$("#panel-props").addEventListener("toggle", e => { if (e.target.classList?.contains("strati")) S.stratiOpen = e.target.open; }, true);

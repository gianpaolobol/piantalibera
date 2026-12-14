/* ============================================================
   [Claude] Stato di fatto e comparativa «gialli e rossi» (P7-01, docs/obiettivo-plan7.md)
   Lo stato di fatto è una copia di muri, aperture e piani conservata nel progetto (P.sdf).
   Il confronto con il progetto è in shared/comparativa.js: in pianta le demolizioni sono gialle,
   le nuove costruzioni rosse; si vedono nell'editor (a scelta) e nei fogli comparativi delle tavole.
   ============================================================ */
const CMP_COL = {dem:"#f2c200", demLine:"#9a7a00", nuovo:"#e0281e", nuovoLine:"#8c140d"};
const cmpDate = d => d ? d.split("-").reverse().join("/") : "";
function cmpResult(){ return P.sdf ? comparativa(P.sdf, P) : null; }
/* gialli e rossi del piano lid, nelle coordinate dello schermo (toS) */
function drawCmp(g, lid, res){
  res = res || cmpResult(); const lv = res?.perLevel[lid]; if (!lv) return;
  const poly = (r, fill, line) => { const pts = rectCorners(r).map(toS); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 1; g.setLineDash([]); g.stroke(); };
  g.save(); g.globalAlpha = 1;
  for (const r of lv.demoliti) poly(r, CMP_COL.dem, CMP_COL.demLine);
  for (const r of lv.costruiti) poly(r, CMP_COL.nuovo, CMP_COL.nuovoLine);
  g.restore();
}
/* fogli «Comparativa» (uno per piano con differenze), chiamata da buildSheets dopo le piante */
function cmpSheets(newPage, T, notes, lvls){
  if (!P.sdf || T.cmp === false) return;
  const res = cmpResult(), lost = res.demoliti.filter(r => r.levelLost).length;
  if (lost) notes.push(`${lost} parti di muro dello stato di fatto sono su un piano che nel progetto non c'è più: non compaiono nelle comparative`);
  const withDiff = lvls.filter(L => res.perLevel[L.id]);
  if (!withDiff.length){ notes.push("Comparativa: nessuna differenza fra stato di fatto e progetto"); return; }
  for (const L of withDiff){
    const b = planBounds(L.id); if (!b) continue; const lv = res.perLevel[L.id];
    const pg = newPage(); pg.title = `Comparativa ${L.name}: stato di fatto e progetto`; pg.draw = area => {
      const g = pg.g, wm = b.x1 - b.x0 + 4, hm = b.y1 - b.y0 + 4, sc = fitScale(wm, hm, {w:area.w, h:area.h - 18}, T.scale), k = 1000 / sc; if (sc !== T.scale) notes.push(`${pg.title}: scala 1:${sc} per stare nel foglio`); pg.scaleTxt = `1:${sc}`;
      S.level = L.id; V.s = k * 4; V.cx = (b.x0 + b.x1) / 2; V.cy = (b.y0 + b.y1) / 2; W2 = area.w * 4; H2 = (area.h - 18) * 4;
      const hidden = []; if (!T.furniture) for (const o of P.objects) if (o.level === L.id && !LIBMAP[libRef(o.ref)]?.param && !o.hidden){ o.hidden = true; hidden.push(o); }
      g.save(); g.translate(area.x, area.y); g.scale(.25, .25);
      draw2D({g, cmp:true, after:gg => { if (T.chains) autoChains(gg, L.id); }});
      g.restore(); hidden.forEach(o => delete o.hidden);
      northArrow(g, area.x + area.w - 8, area.y + 8); scaleBar(g, area.x + 4, area.y + area.h - 4, k);
      cmpLegend(g, area.x + 4, area.y + area.h - 19, lv, "in pianta");
    };
  }
}
function cmpLegend(g, x, y, lv, where){
  const row = (dy, fill, line, label) => { g.poly([[x, y + dy - 2.6], [x + 6, y + dy - 2.6], [x + 6, y + dy + .4], [x, y + dy + .4]], {fill, stroke:line, lw:.2}); g.text(label, x + 8, y + dy, 2.5); };
  g.text(`Legenda · stato di fatto del ${cmpDate(P.sdf.date) || "—"}`, x, y - 4, 2.4, {bold:true});
  row(0, "#1c1c1c", "#1c1c1c", "Esistente da conservare");
  row(4, CMP_COL.dem, CMP_COL.demLine, `Demolizioni · ${fmt(lv.areaDem, 2)} m² ${where}`);
  row(8, CMP_COL.nuovo, CMP_COL.nuovoLine, `Nuove costruzioni · ${fmt(lv.areaNew, 2)} m² ${where}`);
}
/* fogli «Prospetti e sezioni comparativi»: solo le viste con differenze, dopo le sezioni (chiamata da buildSheets) */
function cmpOrthoSheets(newPage, T, notes, views, secs){
  if (!P.sdf || T.cmp === false) return;
  const items = [], has = dv => dv.demoliti.length || dv.costruiti.length;
  for (const x of views){ const d = [x.d.x, x.d.z], dv = viewDiff(elevationRects(P.sdf, d), elevationRects(P, d)); if (has(dv)) items.push({v:x.v, ex:x.ex, dv, title:x.name[0].toUpperCase() + x.name.slice(1)}); }
  for (const sc of secs || []){ const s = sc.s, dv = viewDiff(sectionRects(P.sdf, s.axis, s.pos, s.dir), sectionRects(P, s.axis, s.pos, s.dir)); if (has(dv)) items.push({v:sc.v, ex:sc.ex, dv, title:`Sezione ${s.name}-${s.name}`}); }
  if (!items.length) return;
  const [W, H] = PAPERS[T.paper] || PAPERS.A3, A = titleBlock(new VRec(), {w:W, h:H}, "", "", 1, 1), LEG = 18;
  const wm = Math.max(...items.map(x => x.ex.u1 - x.ex.u0)) + 3, hm = Math.max(...items.map(x => x.ex.y1 - x.ex.y0)) + 4.5;
  const fits = ([c, r]) => wm * 1000 / T.scale <= A.w / c - 14 && hm * 1000 / T.scale <= (A.h - LEG) / r - 10;
  const [cols, rows] = [[2, 2], [2, 1], [1, 2], [1, 1]].find(fits) || [2, 2], per = cols * rows, N = Math.ceil(items.length / per);
  for (let p0 = 0; p0 < items.length; p0 += per){ const part = items.slice(p0, p0 + per), pg = newPage();
    pg.title = `Prospetti e sezioni comparativi${N > 1 ? ` (${p0 / per + 1}/${N})` : ""}`; pg.draw = area => {
      const g = pg.g, cw = area.w / cols, ch = (area.h - LEG) / rows, sc = fitScale(wm, hm, {w:cw - 14, h:ch - 10}, T.scale), k = 1000 / sc; if (sc !== T.scale && p0 === 0) notes.push(`Prospetti comparativi: scala 1:${sc} per stare nel foglio`); pg.scaleTxt = `1:${sc}`;
      let dem = 0, nuovo = 0;
      part.forEach((x, i) => { const cx = area.x + (i % cols) * cw, cy = area.y + Math.floor(i / cols) * ch, dw = (x.ex.u1 - x.ex.u0) * k, dh = (x.ex.y1 - x.ex.y0) * k;
        const ox = cx + (cw - dw) / 2 + 4, oy = cy + (ch + dh) / 2 - 2; drawOrtho(g, x.v, ox, oy, k, T.color, x.ex); drawOrthoCmp(g, x, ox, oy, k);
        g.text(x.title, cx + cw / 2, oy + 6, 3, {align:"center", bold:true});
        for (const r of x.dv.demoliti) dem += (r.x1 - r.x0) * (r.y1 - r.y0); for (const r of x.dv.costruiti) nuovo += (r.x1 - r.x0) * (r.y1 - r.y0); });
      cmpLegend(g, area.x + 4, area.y + area.h - 10, {areaDem:dem, areaNew:nuovo}, "in vista");
    }; }
}
/* gialli e rossi sopra una vista ortogonale; dentro i gialli si ridisegnano telai, vetri e porte del progetto */
function drawOrthoCmp(g, x, ox, oy, k){
  const X = u => ox + (u - x.ex.u0) * k, Y = y => oy - (y - x.ex.y0) * k, box = r => [[X(r.x0), Y(r.y0)], [X(r.x1), Y(r.y0)], [X(r.x1), Y(r.y1)], [X(r.x0), Y(r.y1)]];
  for (const r of x.dv.costruiti) g.poly(box(r), {fill:CMP_COL.nuovo, stroke:CMP_COL.nuovoLine, lw:.18});
  for (const r of x.dv.demoliti){ g.poly(box(r), {fill:CMP_COL.dem, stroke:CMP_COL.demLine, lw:.18});
    for (const p of x.v.polys){ if (!["frame", "glass", "door", "sill"].includes(p.cat)) continue;
      if (!p.pts.some(q => q[0] > r.x0 - 1e-3 && q[0] < r.x1 + 1e-3 && q[1] > r.y0 - 1e-3 && q[1] < r.y1 + 1e-3)) continue;
      const pts = p.pts.map(q => [X(q[0]), Y(q[1])]); for (let i = 0; i < pts.length; i++) if (p.e[i]) g.line(pts[i], pts[(i + 1) % pts.length], .2, "#222"); } }
}

/* ---------- scheda Esporta → Tavole tecniche ---------- */
function cmpHTML(){
  const T = tav(), s = P.sdf;
  const head = `<h5 class="exp-sec">Stato di fatto e comparativa</h5>`;
  if (!s) return `${head}<p class="note">Disegna (o importa) lo stato di fatto, poi fissalo: da quel momento le modifiche diventano progetto e le tavole comparative mostrano le demolizioni in <b>giallo</b> e le nuove costruzioni in <b>rosso</b>.</p>
    <div class="btns"><button class="btn" id="cmpFix">Fissa lo stato attuale come stato di fatto</button><button class="btn" id="cmpFile">Da un file di progetto (.json)…</button></div>`;
  const r = cmpResult();
  return `${head}<p class="note">Stato di fatto del ${esc(cmpDate(s.date))}: ${s.walls.length} muri, ${s.openings.length} aperture. Differenze con il progetto: demolizioni ${fmt(r.areaDem, 2)} m², nuove costruzioni ${fmt(r.areaNew, 2)} m² (superfici in pianta).</p>
    <label class="chk"><input type="checkbox" id="tvCmpShow" ${T.cmpShow ? "checked" : ""}> Mostra gialli e rossi nella pianta</label>
    <label class="chk"><input type="checkbox" id="tvCmp" ${T.cmp !== false ? "checked" : ""}> Aggiungi le tavole comparative</label>
    <div class="btns"><button class="btn" id="cmpFix">Sostituisci con lo stato attuale</button><button class="btn" id="cmpFile">Da un file di progetto (.json)…</button><button class="btn" id="cmpDel">Togli lo stato di fatto</button></div>`;
}
const cmpToday = () => new Date().toISOString().slice(0, 10);
$("#panel-export").addEventListener("change", e => { const t = e.target; if (t.id !== "tvCmp" && t.id !== "tvCmpShow") return; const T = tav();
  if (t.id === "tvCmp") T.cmp = t.checked; else T.cmpShow = t.checked; save(); draw2D(); });
$("#panel-export").addEventListener("click", e => {
  const b = e.target.closest("#cmpFix, #cmpFile, #cmpDel"); if (!b) return;
  if (b.id === "cmpFix"){ P.sdf = sdfSnapshot(P, cmpToday()); tav().cmpShow = true; commit(); renderExport(); toast("Stato di fatto fissato: le modifiche da adesso sono progetto (gialli e rossi nella pianta)"); return; }
  if (b.id === "cmpDel"){ delete P.sdf; commit(); renderExport(); toast("Stato di fatto tolto (Annulla per riaverlo)"); return; }
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
  inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return;
    try { if (f.size > 30e6) throw new Error("file troppo grande"); const p = sanitizeProject(JSON.parse(await f.text()));
      if (!p.walls.length) throw new Error("il file non contiene muri");
      P.sdf = sdfSnapshot(p, cmpToday()); tav().cmpShow = true; commit(); renderExport(); toast(`Stato di fatto da «${p.name}»: ${p.walls.length} muri`); }
    catch(err){ toast("Stato di fatto non letto: " + (err.message || err), true); } };
  inp.click();
});

/* ============================================================
   Per l'annuncio immobiliare (GIA-70): spaccato assonometrico e pianta 2D colorata per tipo di locale.
   Lo spaccato usa la sezione a +1,20 m già presente (S.show3d = "section"), con una camera a proiezione
   parallela, i muri tagliati campiti in scuro e lo sfondo trasparente (due passate, su nero e su bianco).
   ============================================================ */
const ANN = {stileArredo:"contemporaneo", soloVuoti:true, pavimenti:true, testa:"bianca", sfondo:"azzurro", ao:true, taglio:"1.3", proiezione:"prospettiva", az:"se", el:55, res:3000, alpha:true, stile:"colori", legenda:true, busy:false, preview:null};
const ANN_AZ = {se:45, so:-45, no:-135, ne:135};
const ANN_CUT = 1.2;   // taglio della pianta per le campiture (porte e finestre sezionate a 1,20 m, come in pianta)
/** Altezza del taglio dello spaccato: 1,90 m (finestre leggibili), 1,30 m (più arredo in vista) o muro intero senza soffitto. */
const annCut = L => ANN.taglio === "intero" ? Math.max(.5, L.height - .005) : +ANN.taglio || 1.9;
const AVVISO_DEF = "Ricostruzione illustrativa dalla planimetria catastale: misure, arredi e finiture sono da verificare.";

/** Muri di un piano come quadrilateri in pianta (metri). taglio=true: solo ciò che è pieno a +1,20 m (per le campiture dello spaccato);
    altrimenti tutti i vani restano aperti, come in una pianta da annuncio. Restituisce anche finestre, porte e stipiti. */
function annPianta(lid, taglio, cutH = ANN_CUT){
  const L = level(lid), muri = [], finestre = [], porte = [], stipiti = [];
  for (const w of wallsOf(lid)){
    const {f, cuts, solids} = wallSolidRanges(w); if (f.len < .01) continue;
    const t = w.thick / 2, h = w.height || L.height, q = (s0, s1) => [ptOnWall(w, s0, -t), ptOnWall(w, s1, -t), ptOnWall(w, s1, t), ptOnWall(w, s0, t)];
    if (taglio && h <= cutH + .005) continue;   // muro più basso del taglio: si vede la sua testa, niente campitura
    for (const [a, b] of solids) muri.push(q(a, b));
    for (const c of cuts){
      const o = c.o, bot = opBot(o), top = Math.min(h, bot + o.h);
      if (taglio){ if (!(bot < cutH && top > cutH)) muri.push(q(c.s0, c.s1)); continue; }
      stipiti.push([ptOnWall(w, c.s0, -t), ptOnWall(w, c.s0, t)], [ptOnWall(w, c.s1, -t), ptOnWall(w, c.s1, t)]);
      if (o.type === "window"){ finestre.push([-t, -t / 4, t / 4, t].map(off => [ptOnWall(w, c.s0, off), ptOnWall(w, c.s1, off)])); continue; }
      const flip = o.flip || 0, side = (flip & 2) ? -1 : 1, W = c.s1 - c.s0;
      const anta = (hs, es, r) => { const H = ptOnWall(w, hs, side * t); porte.push({hinge:H, open:[H[0] + f.nx * side * r, H[1] + f.ny * side * r], end:ptOnWall(w, es, side * t), r}); };
      if (o.style === "doppia" || o.style === "portafinestra"){ const m = (c.s0 + c.s1) / 2; anta(c.s0, m, W / 2); anta(c.s1, m, W / 2); }
      else if (o.style === "scorrevole" || o.style === "scomparsa") finestre.push([[ptOnWall(w, c.s0, 0), ptOnWall(w, c.s1, 0)]]);
      else if (o.style !== "basculante") (flip & 1) ? anta(c.s1, c.s0, W) : anta(c.s0, c.s1, W);
    }
  }
  const rooms = P.rooms.filter(r => r.level === lid && r.pts.length > 2).map(r => ({pts:r.pts, name:r.name, area:roomAreas(r).net, at:roomLabelPos(r)}));
  return {rooms, muri, finestre, porte, stipiti};
}

/** Campiture dei muri tagliati: poligoni scuri appena sotto il piano di sezione. */
const ANN_TESTA = {scura:"#25282e", bianca:"#f1efea"};
const ANN_SFONDO = {trasparente:null, bianco:"#ffffff", azzurro:"#e6eef3"};
function annCapMesh(L, cutH){
  const y = L.elev + cutH - .004, pos = [];
  for (const q of annPianta(L.id, true, cutH).muri){ const v = q.map(p => [p[0], y, p[1]]); pos.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]); }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // colore voluto in sRGB, convertito in lineare: senza conversione l'uscita sRGB lo schiarisce (#2b2f36 diventava ~#73777f)
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color:new THREE.Color(ANN_TESTA[ANN.testa] || ANN_TESTA.scura).convertSRGBToLinear(), side:THREE.DoubleSide, toneMapped:false}));
  m.userData = {cat:"cap", level:L.id}; m.name = "Campitura del taglio"; return m;
}

/** Direzione prevalente dei muri del piano (radianti, modulo 90°), pesata sulla lunghezza. */
function annAsseMuri(L){
  let sx = 0, sy = 0;
  for (const w of wallsOf(L.id)){ const f = wallFrame(w), a = Math.atan2(f.uy, f.ux) * 4; sx += Math.cos(a) * f.len; sy += Math.sin(a) * f.len; }
  return (sx || sy) ? -Math.atan2(sy, sx) / 4 : 0;
}
/** Lato da cui si guarda lo spaccato, tenendo conto del nord del progetto. */
function annLato(az){ const a = THREE.MathUtils.degToRad(az); return facadeName(new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))); }

/** Spaccato assonometrico del piano corrente. Restituisce un canvas ritagliato sul disegno (trasparente se richiesto). */
function spaccatoCanvas(opt = {}){
  const L = level(), el = THREE.MathUtils.degToRad(opt.el || ANN.el),
    // dall'alto: stanze in squadra con la pagina (camera allineata alla direzione prevalente dei muri); altrimenti uno dei 4 angoli
    az = (opt.el || ANN.el) >= 85 ? annAsseMuri(L) : THREE.MathUtils.degToRad(ANN_AZ[opt.az || ANN.az] ?? 45), cutH = annCut(L), persp = (opt.proiezione || ANN.proiezione) !== "parallela";
  const prev = {show:S.show3d, vcut:S.vcut, cutH:S.cutH}; S.show3d = "section"; S.vcut = null; S.cutH = cutH; applyVisibility();
  const gv = groundVis(false), cap = annCapMesh(L, cutH), nascosti = [], luci = annLuceDiffusa(); let camPrima = null; if (cap) modelGroup.add(cap);
  try {
    modelGroup.updateMatrixWorld(true);
    // inquadratura sull'edificio del piano: muri e pavimenti; ciò che sta fuori (alberi, persone, auto in giardino) si nasconde per lo scatto
    const b = new THREE.Box3(); modelGroup.traverse(o => { if (o.isMesh && visibleChain(o) && ["wall", "floor"].includes(o.userData.cat) && o.userData.level === L.id) b.expandByObject(o); });
    if (b.isEmpty()) throw new Error("niente da disegnare su questo piano");
    const dentro = b.clone().expandByScalar(.3), bb = new THREE.Box3();
    modelGroup.traverse(o => { if (o.isMesh && o.visible && o !== cap && o.userData.cat !== "ground" && !dentro.intersectsBox(bb.setFromObject(o))){ o.visible = false; nascosti.push(o); } });
    // verde e persone non fanno parte dell'immobile: fuori dallo scatto anche se toccano l'edificio
    const fuori = new Set(P.objects.filter(ob => { const cat = (ob.kind === "lib" && LIBMAP[libRef(ob.ref)]?.cat) || "";
      return cat === "Persone" || (cat === "Verde" && !P.rooms.some(r => r.level === ob.level && inPoly([ob.x, ob.y], r.pts))); }).map(ob => ob.id));   // le piante in vaso dentro casa restano
    modelGroup.traverse(o => { if (o.userData?.cat === "object" && fuori.has(o.userData.objId) && o.visible){ o.visible = false; nascosti.push(o); } });
    b.max.y = Math.min(b.max.y, L.elev + cutH);
    const c = b.getCenter(new THREE.Vector3()), R = Math.max(1, b.getSize(new THREE.Vector3()).length());
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const size = renderer.getSize(new THREE.Vector2()), asp = size.x / Math.max(1, size.y);
    const angoli = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) angoli.push(new THREE.Vector3(x, y, z));
    let cam, fill;   // fill: frazione del lato lungo della finestra occupata dal disegno (per la risoluzione)
    if (persp){
      // prospettiva leggera (campo visivo 15°, come i servizi per le agenzie): niente effetto «deformato» della proiezione parallela
      const fov = 15, d = R / Math.sin(THREE.MathUtils.degToRad(fov / 2)) * .62;
      cam = new THREE.PerspectiveCamera(fov, asp, Math.max(.05, d - R * 1.5), d + R * 1.5); cam.position.copy(c).addScaledVector(dir, d); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
      let m = 0, ex = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p0 of angoli){ const p = p0.clone().project(cam); m = Math.max(m, Math.abs(p.x), Math.abs(p.y)); ex = [Math.min(ex[0], p.x), Math.max(ex[1], p.x), Math.min(ex[2], p.y), Math.max(ex[3], p.y)]; }
      cam.zoom = .9 / m; cam.updateProjectionMatrix();
      const fx = (ex[1] - ex[0]) / 2 * cam.zoom, fy = (ex[3] - ex[2]) / 2 * cam.zoom; fill = asp >= 1 ? Math.max(fx, fy / asp) : Math.max(fx * asp, fy);
    } else {
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, R * 8); cam.position.copy(c).addScaledVector(dir, R * 3); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(true);
      const inv = cam.matrixWorldInverse; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p0 of angoli){ const p = p0.clone().applyMatrix4(inv); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      const pad = .06 * Math.max(x1 - x0, y1 - y0);
      let hw = (x1 - x0) / 2 + pad, hh = (y1 - y0) / 2 + pad; if (hw / hh > asp) hh = hw / asp; else hw = hh * asp;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; Object.assign(cam, {left:cx - hw, right:cx + hw, top:cy + hh, bottom:cy - hh, near:Math.max(.01, -z1 - 1), far:-z0 + 1}); cam.updateProjectionMatrix();
      fill = Math.max(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad) / (asp >= 1 ? 2 * hw : 2 * hh);
    }
    const su = (col) => () => { const bg = scene.background; scene.background = new THREE.Color(col); return () => { scene.background = bg; }; };
    // prospettiva: la camera principale prende l'inquadratura dello spaccato, così il rendering di qualità aggiunge l'occlusione ambientale (SSAO):
    // l'ombra morbida negli angoli e sotto gli arredi che dà profondità senza ombre portate. Parallela: camera temporanea, senza SSAO.
    const ao = persp && (opt.ao ?? ANN.ao);
    if (ao){ camPrima = {p:camera.position.clone(), q:camera.quaternion.clone(), fov:camera.fov, zoom:camera.zoom, near:camera.near, far:camera.far, aspect:camera.aspect};
      camera.position.copy(cam.position); camera.quaternion.copy(cam.quaternion); Object.assign(camera, {fov:cam.fov, zoom:cam.zoom, near:cam.near, far:cam.far, aspect:cam.aspect}); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
    else viewCamOverride = cam;
    // risoluzione richiesta sul disegno ritagliato, non sull'intera finestra (renderAt resta entro 4096 px)
    const long = Math.round((opt.res || ANN.res) / Math.max(.2, fill)), hq = ao ? {hq:true} : {plain:true};
    const A = renderAt(1, su("#000000"), {longSide:long, ...hq}), B = (opt.alpha ?? ANN.alpha) ? renderAt(1, su("#ffffff"), {longSide:long, ...hq}) : null;
    viewCamOverride = null;
    const out = annMatte(A, B, opt.alpha ?? ANN.alpha), fondo = ANN_SFONDO[opt.sfondo || ANN.sfondo];
    if (!fondo) return out;
    const c2 = document.createElement("canvas"); c2.width = out.width; c2.height = out.height; const g2 = c2.getContext("2d"); g2.fillStyle = fondo; g2.fillRect(0, 0, c2.width, c2.height); g2.drawImage(out, 0, 0); return c2;
  } finally {
    viewCamOverride = null; luci(); for (const o of nascosti) o.visible = true;
    if (camPrima){ camera.position.copy(camPrima.p); camera.quaternion.copy(camPrima.q); Object.assign(camera, {fov:camPrima.fov, zoom:camPrima.zoom, near:camPrima.near, far:camPrima.far, aspect:camPrima.aspect}); camera.updateProjectionMatrix(); }
    if (cap){ modelGroup.remove(cap); cap.geometry.dispose(); cap.material.dispose(); }
    groundVis(gv); S.show3d = prev.show; S.vcut = prev.vcut; S.cutH = prev.cutH; applyVisibility(); placeSun(); render3D();
  }
}
/** Luce dello scatto: diffusa e uniforme come nelle planimetrie 3D per le agenzie. Niente chiazze di sole né lampade accese:
    una luce dall'alto, morbida, che lascia solo l'ombra sotto gli arredi, e la luce del cielo. Restituisce la funzione che rimette tutto com'era. */
function annLuceDiffusa(){
  const Lc = Object.assign({sole:1.9, cielo:.3, esp:.75, env:0, tm:null, ombre:false, el:68, az:ANN_AZ[ANN.az] + 70}, ANN.luce || {});
  const prima = {tm:renderer.toneMapping, cs:sun.castShadow, sun:sun.visible, si:sun.intensity, sc:sun.color.clone(), sp:sun.position.clone(), sr:sun.shadow.radius, hi:hemi.intensity, env:scene.environment, exp:renderer.toneMappingExposure}, lampade = [];
  scene.traverse(o => { if ((o.isPointLight || o.isSpotLight) && o.visible){ o.visible = false; lampade.push(o); } });
  const c = sun.target.position, r = Math.max(10, archBox().getSize(new THREE.Vector3()).length());
  // luce alta (68°) e di lato rispetto a chi guarda: le pareti girate verso la luce sono chiare, le altre in mezzatinta, le ombre restano corte sotto gli arredi
  const la = THREE.MathUtils.degToRad(Lc.az), le = THREE.MathUtils.degToRad(Lc.el);
  sun.visible = true; sun.position.set(c.x + Math.sin(la) * Math.cos(le) * r * 2, c.y + Math.sin(le) * r * 2, c.z + Math.cos(la) * Math.cos(le) * r * 2); sun.intensity = Lc.sole; sun.color.set("#fff6ea"); sun.shadow.radius = 6; sun.castShadow = !!Lc.ombre;   // senza ombre: gli ambienti si leggono dal colore e dalle pareti in mezzatinta
  hemi.intensity = Lc.cielo; scene.environment = Lc.env ? roomEnv : null; renderer.toneMappingExposure = Lc.esp; if (Lc.tm != null) renderer.toneMapping = Lc.tm;
  return () => { for (const o of lampade) o.visible = true; sun.visible = prima.sun; sun.intensity = prima.si; sun.color.copy(prima.sc); sun.position.copy(prima.sp); sun.shadow.radius = prima.sr; hemi.intensity = prima.hi; scene.environment = prima.env; renderer.toneMappingExposure = prima.exp; renderer.toneMapping = prima.tm; sun.castShadow = prima.cs; };
}
/** Trasparenza per differenza: la stessa scena su nero (A) e su bianco (B). alfa = 1 − (B − A); colore = A / alfa. Ritaglia sul disegno. */
function annMatte(A, B, alpha){
  const w = A.width, h = A.height, a = A.getContext("2d").getImageData(0, 0, w, h), d = a.data;
  const b = B ? B.getContext("2d").getImageData(0, 0, w, h).data : null;
  let mx0 = w, my0 = h, mx1 = -1, my1 = -1;
  // colore reale dello sfondo nelle due passate (il rendering di qualità può non dare nero e bianco esatti): letto nell'angolo
  const k0 = [d[0], d[1], d[2]], k1 = b ? [b[0], b[1], b[2]] : [255, 255, 255], span = Math.max(30, (k1[0] - k0[0]) + (k1[1] - k0[1]) + (k1[2] - k0[2]));
  for (let i = 0, p = 0; i < d.length; i += 4, p++){
    let al;
    if (b){ al = 1 - ((b[i] - d[i]) + (b[i + 1] - d[i + 1]) + (b[i + 2] - d[i + 2])) / span; al = al < .035 ? 0 : al > .985 ? 1 : al;   // velo del rendering di qualità sullo sfondo: trasparente
      if (al > .004) for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, (d[i + c] - k0[c] * (1 - al)) / al));
      d[i + 3] = Math.round(al * 255); }
    else { al = Math.abs(d[i] - k0[0]) + Math.abs(d[i + 1] - k0[1]) + Math.abs(d[i + 2] - k0[2]) > 6 ? 1 : 0; if (!al){ d[i] = d[i + 1] = d[i + 2] = 255; } d[i + 3] = 255; }
    if (al > .03){ const x = p % w, y = (p / w) | 0; if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y; }
  }
  A.getContext("2d").putImageData(a, 0, 0);
  if (mx1 < 0) return A;
  const m = Math.round(.03 * Math.max(mx1 - mx0, my1 - my0)), x0 = Math.max(0, mx0 - m), y0 = Math.max(0, my0 - m), x1 = Math.min(w, mx1 + m), y1 = Math.min(h, my1 + m);
  const out = document.createElement("canvas"); out.width = x1 - x0; out.height = y1 - y0; const g = out.getContext("2d");
  if (!b){ g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height); }
  g.drawImage(A, x0, y0, out.width, out.height, 0, 0, out.width, out.height); return out;
}

/** Pianta colorata del piano corrente come SVG e PNG (2 px per pixel di disegno). */
function annPiantaSVG(stile){ const L = level(); return piantaSVG(annPianta(L.id, false), {stile:stile || ANN.stile, pxm:90, legenda:ANN.legenda, titolo:`${P.name || "Progetto"}${P.levels.length > 1 ? " — " + L.name : ""}`}); }
async function svgToPng(svg, w, h, k = 2){
  const url = URL.createObjectURL(new Blob([svg], {type:"image/svg+xml"}));
  try { const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = () => rej(new Error("disegno non leggibile")); im.src = url; });
    const c = document.createElement("canvas"); c.width = w * k; c.height = h * k; const g = c.getContext("2d"); g.scale(k, k); g.drawImage(im, 0, 0, w, h); return c; }
  finally { URL.revokeObjectURL(url); }
}

/* ---------- arredo automatico per stile (shared/arredo-auto.js) ---------- */
const ARR_REFS = ["divano3", "divano_ang", "velluto", "divano_pelle", "vaso_fiori", "poltrona", "poltroncina", "pouf", "tavolino", "tavolino_t", "mobile_tv", "tappeto", "lampada", "tavolo6", "tavolo_tondo", "sedia", "sedia_design", "sedia_capitonne", "madia", "cucina", "frigo", "letto2", "letto1", "comodino", "armadio2", "armadio4", "cassettiera", "scrivania", "sedia_uff", "libreria", "wc", "bidet", "lavabo", "doccia", "vasca", "vaso_verde", "tavolo_giard"];
/** Ingombri del catalogo; i pezzi da file si caricano prima (se non arrivano, l'arredo usa l'equivalente disegnato). */
async function arrDims(stile){
  const ST = STILI_ARREDO[stile], dalFile = ARR_REFS.filter(r => LIBMAP[r]?.load && Object.values(ST).flat().includes(r));
  for (const r of dalFile) if (!TPL[r] || TPL[r].status !== "ok"){ try { await loadTpl(r, true); } catch(_){} }
  const D = {}; for (const r of ARR_REFS){ if (!LIBMAP[r] || (LIBMAP[r].load && TPL[r]?.status !== "ok")) continue; const f = objFootprint({kind:"lib", ref:r, scale:1}); D[r] = {w:f.w, d:f.d, h:f.h, cx:f.cx, cz:f.cz}; }
  return D;
}
/** Porte e finestre sul bordo di un locale: segmenti sull'asse del muro. */
function arrAperture(r){
  const out = [];
  for (const o of P.openings){ const w = wallById(o.wall); if (!w || w.level !== r.level) continue;
    const f = wallFrame(w), a = ptOnWall(w, o.t - o.w / 2, 0), b = ptOnWall(w, o.t + o.w / 2, 0), m = ptOnWall(w, o.t, 0), off = w.thick / 2 + .15;
    if ([1, -1].some(sg => inPoly([m[0] + f.nx * sg * off, m[1] + f.ny * sg * off], r.pts))) out.push({a, b, kind:o.type === "door" ? "door" : "window"}); }
  return out;
}
async function arredaPiano(){
  const L = level(), stile = ANN.stileArredo, D = await arrDims(stile), rooms = P.rooms.filter(r => r.level === L.id && r.pts.length > 2);
  const dentro = (o, r) => o.level === r.level && inPoly([o.x, o.y], r.pts);
  let n = 0, k = 0; const salt = [];
  for (const r of rooms){
    const pieni = P.objects.some(o => dentro(o, r) && !o.auto);
    if (ANN.soloVuoti && pieni){ salt.push(`${r.name || "locale"}: ha già arredi`); continue; }
    P.objects = P.objects.filter(o => !(o.auto && dentro(o, r)));
    const res = arredaLocale({pts:r.pts, name:r.name}, arrAperture(r), D, stile);
    for (const p of res.pezzi) P.objects.push({id:uid(), level:L.id, kind:"lib", ref:p.ref, name:LIBMAP[p.ref]?.nome || p.ref, x:p.x, y:p.y, rot:p.rot, scale:1, z:p.z || 0, auto:true, ...(p.mats ? {mats:p.mats} : {})});
    if (ANN.pavimenti){ const m = pavimentoStile(res.tipo, stile); if (m && MATS[m]) r.mat = m; }
    if (res.pezzi.length){ n += res.pezzi.length; k++; }
    for (const x of res.note) if (x !== "tipo di locale senza arredo" && x !== "troppo piccolo") salt.push(`${r.name || "locale"}: ${x}`);
  }
  commit(); rebuild3D();
  ANN.arrRep = `${n} arredi in ${k} locali, stile ${STILI_ARREDO[stile].nome.toLowerCase()}.${salt.length ? " Da vedere: " + salt.join("; ") + "." : ""}`;
  renderExport(); toast(`Arredati ${k} locali`);
}

function annuncioHTML(){
  const L = level(), nr = P.rooms.filter(r => r.level === L?.id && r.pts.length > 2).length, nw = L ? wallsOf(L.id).length : 0;
  const opt = (v, cur, t) => `<option value="${v}"${String(v) === String(cur) ? " selected" : ""}>${t}</option>`;
  return `<h5 class="exp-sec">Per l'annuncio immobiliare</h5>
  <div class="exp" id="packBox"><header><h4>Pacchetto per l'annuncio</h4><span class="tag">un clic · .zip</span></header>
    <p class="note">Spaccato 3D e vista dall'alto in formato 4:3 per i portali (immobiliare.it, idealista…), spaccato su fondo trasparente, pianta a colori e in bianco e nero, e un testo con le superfici dei locali e il link per il cliente. Usa lo stile e le scelte qui sotto.</p>
    <div class="btns"><button class="btn primary" id="annPack"${nw ? "" : " disabled"}>Prepara il pacchetto (.zip)</button></div>
    ${ANN.packRep ? `<p class="note" role="status">${esc(ANN.packRep)}</p>` : ""}</div>
  <div class="exp" id="arrBox"><header><h4>Arredo automatico</h4><span class="tag">${Object.keys(STILI_ARREDO).length} stili</span></header>
    <p class="note">Arreda i locali del piano «${esc(L?.name || "")}» dal loro nome (camere, bagni, soggiorno, cucina…). Ogni pezzo va contro un muro, lascia libere porte e passaggi; i pezzi alti non coprono le finestre. Tutto resta modificabile e si annulla con ⌘Z / Ctrl+Z.</p>
    <div class="row"><div class="f"><label class="lbl" for="arrStile">Stile</label><select id="arrStile" class="inp">${Object.entries(STILI_ARREDO).map(([k, s]) => opt(k, ANN.stileArredo, s.nome)).join("")}</select></div>
      <div class="f"><label class="chk"><input type="checkbox" id="arrVuoti"${ANN.soloVuoti ? " checked" : ""}> Solo i locali senza arredi</label><label class="chk"><input type="checkbox" id="arrPav"${ANN.pavimenti ? " checked" : ""}> Pavimenti dello stile</label></div></div>
    <div class="btns"><button class="btn primary" id="arrVai"${nr ? "" : " disabled"}>Arreda i locali</button><button class="btn" id="arrTogli"${P.objects.some(o => o.auto && o.level === L?.id) ? "" : " disabled"}>Togli l'arredo automatico</button></div>
    ${ANN.arrRep ? `<p class="note" role="status">${esc(ANN.arrRep)}</p>` : ""}</div>
  <div class="exp" id="annBox"><header><h4>Spaccato assonometrico</h4><span class="tag">PNG · sfondo trasparente</span></header>
    <p class="note">Il piano «${esc(L?.name || "")}» senza soffitto e copertura, visto dall'alto, con i muri tagliati campiti in scuro. Luce diffusa e uniforme, senza sole né lampade accese. Pronto da mettere nell'annuncio.</p>
    <div class="row"><div class="f"><label class="lbl" for="annAz">Visto da</label><select id="annAz" class="inp">${Object.keys(ANN_AZ).map(k => opt(k, ANN.az, annLato(ANN_AZ[k]))).join("")}</select></div>
      <div class="f"><label class="lbl" for="annEl">Inclinazione</label><select id="annEl" class="inp">${opt(40, ANN.el, "40° (più profondità)")}${opt(55, ANN.el, "55° (equilibrata)")}${opt(70, ANN.el, "70° (più pianta)")}${opt(88, ANN.el, "Dall'alto (per i portali)")}</select></div></div>
    <div class="row"><div class="f"><label class="lbl" for="annTaglio">Muri tagliati a</label><select id="annTaglio" class="inp">${opt("1.3", ANN.taglio, "1,30 m (come le planimetrie 3D)")}${opt("1.9", ANN.taglio, "1,90 m (finestre più leggibili)")}${opt("intero", ANN.taglio, "Muro intero, senza soffitto")}</select></div>
      <div class="f"><label class="lbl" for="annTesta">Testa dei muri</label><select id="annTesta" class="inp">${opt("scura", ANN.testa, "Scura (più contrasto)")}${opt("bianca", ANN.testa, "Bianca (come gli studi per agenzie)")}</select></div></div>
    <div class="row"><div class="f"><label class="lbl" for="annSfondo">Sfondo</label><select id="annSfondo" class="inp">${opt("trasparente", ANN.sfondo, "Trasparente (PNG)")}${opt("bianco", ANN.sfondo, "Bianco (per i portali)")}${opt("azzurro", ANN.sfondo, "Azzurro chiaro")}</select></div>
      <label class="chk"><input type="checkbox" id="annAo"${ANN.ao ? " checked" : ""}> Ombre morbide negli angoli</label></div>
    <div class="row"><div class="f"><label class="lbl" for="annRes">Lato lungo</label><select id="annRes" class="inp">${opt(2000, ANN.res, "2000 px")}${opt(3000, ANN.res, "3000 px")}${opt(4096, ANN.res, "4096 px")}</select></div>
      <label class="chk"><input type="checkbox" id="annAlpha"${ANN.alpha ? " checked" : ""}> Sfondo trasparente</label></div>
    <div class="btns"><button class="btn primary" id="annSpac"${nw ? "" : " disabled"}>Scarica lo spaccato (PNG)</button><button class="btn" id="annSpacTutti"${nw ? "" : " disabled"}>Tutti e 4 i lati (.zip)</button></div>
    ${ANN.preview ? `<img class="annPrev" alt="Anteprima dello spaccato" src="${ANN.preview}">` : ""}</div>
  <div class="exp"><header><h4>Pianta colorata</h4><span class="tag">PNG · SVG</span></header>
    <p class="note">Locali colorati per tipo (dal nome: soggiorno, cucina, camere, bagni…), nomi e superfici nette, porte e finestre. ${nr ? `${nr} locali su questo piano.` : "<b>Disegna o riconosci prima i pavimenti dei locali.</b>"}</p>
    <div class="row"><div class="f"><label class="lbl" for="annStile">Versione</label><select id="annStile" class="inp">${Object.entries(PIANTA_STILI).map(([k, s]) => opt(k, ANN.stile, s.nome)).join("")}</select></div>
      <label class="chk"><input type="checkbox" id="annLeg"${ANN.legenda ? " checked" : ""}> Legenda dei colori</label></div>
    <div class="btns"><button class="btn primary" id="annPng"${nr ? "" : " disabled"}>Scarica la pianta (PNG)</button><button class="btn" id="annSvg"${nr ? "" : " disabled"}>SVG</button><button class="btn" id="annTutte"${nr ? "" : " disabled"}>Tutte e 3 le versioni (.zip)</button></div></div>`;
}

async function annuncioClick(b){
  if (ANN.busy) return; const base = slug() + (P.levels.length > 1 ? "-" + slugify(level().name) : "");
  try {
    ANN.busy = true;
    if (b.id === "annPack"){ const files = await annPacchetto(); await saveFile(`${base}-annuncio.zip`, new Blob([fflate.zipSync(files, {level:0})], {type:"application/zip"})); ANN.packRep = `Pacchetto pronto: ${Object.keys(files).length} file.`; renderExport(); toast("Pacchetto per l'annuncio pronto"); }
    if (b.id === "arrVai"){ busy("Arredo i locali…"); await sleep(20); await arredaPiano(); }
    if (b.id === "arrTogli"){ const L = level(); P.objects = P.objects.filter(o => !(o.auto && o.level === L.id)); ANN.arrRep = "Arredo automatico tolto."; commit(); rebuild3D(); renderExport(); }
    if (b.id === "annSpac" || b.id === "annSpacTutti"){
      busy("Preparo lo spaccato…"); await sleep(30);
      if (b.id === "annSpac"){ const c = spaccatoCanvas(); ANN.preview = annThumb(c); await saveFile(`${base}-spaccato-${ANN.az}.png`, new Blob([await canvasBytes(c)], {type:"image/png"})); }
      else { const files = {}; for (const k of Object.keys(ANN_AZ)){ busy(`Spaccato visto da ${annLato(ANN_AZ[k])}…`); await sleep(20); files[`${base}-spaccato-${slugify(annLato(ANN_AZ[k]))}.png`] = await canvasBytes(spaccatoCanvas({az:k})); }
        await saveFile(`${base}-spaccati.zip`, new Blob([fflate.zipSync(files, {level:0})], {type:"application/zip"})); }
      renderExport(); toast("Spaccato pronto");
    }
    if (b.id === "annPng" || b.id === "annSvg"){ const {svg, w, h} = annPiantaSVG();
      if (b.id === "annSvg") await saveFile(`${base}-pianta-${ANN.stile}.svg`, new Blob([svg], {type:"image/svg+xml"}));
      else await saveFile(`${base}-pianta-${ANN.stile}.png`, new Blob([await canvasBytes(await svgToPng(svg, w, h))], {type:"image/png"})); }
    if (b.id === "annTutte"){ const files = {}; for (const k of Object.keys(PIANTA_STILI)){ const {svg, w, h} = annPiantaSVG(k); files[`${base}-pianta-${k}.png`] = await canvasBytes(await svgToPng(svg, w, h)); }
      await saveFile(`${base}-piante.zip`, new Blob([fflate.zipSync(files, {level:0})], {type:"application/zip"})); }
  } catch(e){ console.error(e); toast("Annuncio: " + (e.message || e), true); }
  finally { ANN.busy = false; busy(""); }
}
/** Immagine per i portali: il disegno centrato in un 4:3 (2400×1800) su fondo pieno, con margine. */
function annPortale(c, fondo = "#ffffff", W = 2400, H = 1800){
  const o = document.createElement("canvas"); o.width = W; o.height = H; const g = o.getContext("2d"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
  const k = Math.min(W * .9 / c.width, H * .9 / c.height); g.imageSmoothingQuality = "high"; g.drawImage(c, (W - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k); return o;
}
/** Testo d'accompagnamento del pacchetto: superfici dei locali, avviso, link per il cliente. */
function annLeggimi(){
  const L = level(), rooms = P.rooms.filter(r => r.level === L.id && r.pts.length > 2), tot = rooms.reduce((s0, r) => s0 + roomAreas(r).net, 0), f2 = v => v.toLocaleString("it-IT", {minimumFractionDigits:2, maximumFractionDigits:2});
  const link = typeof myShareLink === "function" ? myShareLink() : "";
  return [`${P.name || "Progetto"}${P.levels.length > 1 ? " — " + L.name : ""}`, `Pacchetto per l'annuncio preparato con Pianta Libera il ${new Date().toLocaleDateString("it-IT")}.`, "",
    "Superfici nette dei locali:", ...rooms.map(r => `  ${(r.name || "Locale").padEnd(24)} ${f2(roomAreas(r).net).padStart(8)} m²`), `  ${"Totale".padEnd(24)} ${f2(tot).padStart(8)} m²`, "",
    link ? `Modello 3D da esplorare (link per il cliente): ${link}` : "Link per il cliente: non ancora creato (Esporta → Condividi con il cliente).", "",
    P.avviso?.on ? P.avviso.testo || AVVISO_DEF : "Immagini e superfici illustrative: misure, arredi e finiture da verificare.",
    "", "File: 01 spaccato 3D e 02 vista dall'alto in formato 4:3 per i portali; 03 spaccato su fondo trasparente; 04 e 05 pianta a colori e in bianco e nero."].join("\r\n");
}
/** Tutto per l'annuncio in un file: spaccato e vista dall'alto per i portali, PNG trasparente, piante, testo con superfici e link. */
async function annPacchetto(){
  const fondo = ANN_SFONDO[ANN.sfondo] || "#ffffff", f = {}, jpg = async c => canvasBytes(c, "image/jpeg");
  busy("Spaccato 3D…"); await sleep(20); f["01 Spaccato 3D.jpg"] = await jpg(annPortale(spaccatoCanvas({sfondo:"trasparente"}), fondo));
  busy("Vista dall'alto…"); await sleep(20); f["02 Vista dall'alto.jpg"] = await jpg(annPortale(spaccatoCanvas({sfondo:"trasparente", el:88}), fondo));
  busy("Spaccato trasparente…"); await sleep(20); f["03 Spaccato (sfondo trasparente).png"] = await canvasBytes(spaccatoCanvas({sfondo:"trasparente"}));
  if (P.rooms.some(r => r.level === level().id && r.pts.length > 2)){ busy("Piante…"); await sleep(20);
    for (const [k, nome] of [["colori", "04 Pianta a colori.png"], ["bn", "05 Pianta in bianco e nero.png"]]){ const {svg, w, h} = annPiantaSVG(k); f[nome] = await canvasBytes(await svgToPng(svg, w, h)); } }
  f["Leggimi.txt"] = fflate.strToU8(annLeggimi());
  if (typeof fascAuto === "function") fascAuto("annuncio", "Pacchetto per l'annuncio preparato", "Spaccato 3D, vista dall'alto, piante e superfici dei locali.");
  return f;
}
function annThumb(c){ const k = 360 / Math.max(c.width, c.height), t = document.createElement("canvas"); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext("2d").drawImage(c, 0, 0, t.width, t.height); return t.toDataURL("image/png"); }

$("#panel-export").addEventListener("click", e => { const b = e.target.closest("button"); if (b && /^(ann|arr)/.test(b.id)) annuncioClick(b); });
$("#panel-export").addEventListener("change", e => { const t = e.target;
  if (t.id === "annAz") ANN.az = t.value; if (t.id === "annEl") ANN.el = +t.value; if (t.id === "annRes") ANN.res = +t.value; if (t.id === "annAlpha") ANN.alpha = t.checked;
  if (t.id === "arrStile") ANN.stileArredo = t.value; if (t.id === "arrVuoti") ANN.soloVuoti = t.checked; if (t.id === "arrPav") ANN.pavimenti = t.checked;
  if (t.id === "annStile") ANN.stile = t.value; if (t.id === "annLeg") ANN.legenda = t.checked;
  if (t.id === "annTesta") ANN.testa = t.value; if (t.id === "annSfondo") ANN.sfondo = t.value; if (t.id === "annAo") ANN.ao = t.checked;
  if (t.id === "annTaglio") ANN.taglio = t.value; if (t.id === "annProi") ANN.proiezione = t.value;
  if (["annAz", "annEl", "annTaglio", "annProi", "annTesta", "annSfondo", "annAo"].includes(t.id)) ANN.preview = null;
  if (t.id === "shAvviso"){ P.avviso = {on:t.checked, testo:P.avviso?.testo || AVVISO_DEF}; commit(); renderExport(); }
  if (t.id === "shAvvisoTxt"){ P.avviso = {on:!!P.avviso?.on, testo:t.value.trim().slice(0, 300) || AVVISO_DEF}; commit(); }
});

/* ---------- avviso ai clienti nel link condiviso ---------- */
function avvisoOwnerHTML(){ const a = P.avviso;
  return `<label class="chk"><input type="checkbox" id="shAvviso"${a?.on ? " checked" : ""}> Mostra al cliente un avviso sul modello</label>
  ${a?.on ? `<div class="f"><label class="lbl" for="shAvvisoTxt">Testo dell'avviso</label><textarea id="shAvvisoTxt" class="inp" maxlength="300">${esc(a.testo || AVVISO_DEF)}</textarea></div>
  <p class="note">Consigliato quando il modello nasce da una planimetria catastale. Il cliente lo vede dopo «Pubblica questa versione».</p>` : ""}`; }
function avvisoViewerHTML(){ const a = P.avviso; return a?.on ? `<div class="sec avviso" role="note"><b>Avviso</b> ${esc(a.testo || AVVISO_DEF)}</div>` : ""; }

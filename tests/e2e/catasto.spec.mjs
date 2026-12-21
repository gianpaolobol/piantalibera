// Planimetria catastale → 3D nel browser: scheda SINTETICA in PDF (scripts/scheda-catastale-sintetica.mjs).
import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { schedaPDF } from "../../scripts/scheda-catastale-sintetica.mjs";

// Senza rete (sandbox), come in editor.spec.mjs: PL_LOCAL_THREE=<pacchetto three@0.147.0>, PL_LOCAL_PDFJS=<pacchetto pdfjs-dist@2.16.105>
test.beforeEach(async ({ page }) => {
  const local = (re, dir, key) => dir && page.route(re, r => { const p = join(dir, r.request().url().split(key)[1]); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: "application/javascript" }) : r.abort(); });
  await local(/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\//, process.env.PL_LOCAL_THREE, "three@0.147.0/");
  await local(/cdn\.jsdelivr\.net\/npm\/pdfjs-dist@2\.16\.105\//, process.env.PL_LOCAL_PDFJS, "pdfjs-dist@2.16.105/");
  if (process.env.PL_LOCAL_THREE) await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: "", contentType: "text/css" }));
});

test("scheda catastale PDF: scala letta, dati coperti, muri e locali, modello creato", async ({ page }) => {
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/");
  await page.evaluate(() => { localStorage.clear(); });
  await page.click('[data-tab="import"]');
  await expect(page.locator("#catBox")).toBeVisible();
  await page.locator("#fCat").setInputFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  const rep = page.locator("#catBox .a3rep");
  await expect(rep).toContainText("Scala 1:200 letta dalla scheda", { timeout: 60_000 });
  await expect(rep).toContainText(/Dati personali coperti: [4-9]/);
  // revisione: muri, aperture e i due locali con il loro nome letto dal PDF
  const rev = page.locator(".a3rev");
  await expect(rev).toBeVisible();
  await expect(rev).toContainText(/\b5 muri\b/);
  await expect(rev).toContainText(/\b2 locali\b/);
  await page.locator("#a3Make").click();
  await expect(page.locator("#a3Box .a3rep")).toContainText(/Creati 5 muri/);
  const model = await page.evaluate(() => ({ walls: P.walls.length, rooms: P.rooms.map(r => r.name).sort(), thick: [...new Set(P.walls.map(w => Math.round(w.thick * 100)))].sort((a, b) => a - b), under: level().underlay?.kind }));
  expect(model.walls).toBe(5);
  expect(model.rooms).toEqual(["Letto", "Soggiorno"]);   // letti dal PDF, non proposti
  // precisione di un pixel a 300 dpi (1,7 cm a 1:200)
  for (const t of model.thick) expect(Math.abs(t - 10) <= 1 || Math.abs(t - 30) <= 1).toBe(true);
  expect(model.thick.some(t => t <= 11) && model.thick.some(t => t >= 29)).toBe(true);
  expect(model.under).toBe("vec");   // nel progetto restano le linee, non l'immagine della scheda
  // nessuna parte dell'intestazione è finita nel progetto
  const saved = await page.evaluate(() => JSON.stringify(P));
  for (const s of ["PROVA", "PRVMRA", "Particella", "Inventata", "BO0000000"]) expect(saved).not.toContain(s);
  expect(errors).toEqual([]);
});

test("dalla scheda all'annuncio: spaccato trasparente, pianta colorata, avviso nel link", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/");
  await page.evaluate(() => { localStorage.clear(); });
  await page.click('[data-tab="import"]');
  await page.locator("#fCat").setInputFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  await expect(page.locator("#catBox .a3rep")).toContainText("Scala 1:200", { timeout: 60_000 });
  await page.locator("#a3Make").click();
  await expect(page.locator("#a3Box .a3rep")).toContainText(/Creati 5 muri/);
  await page.click('[data-tab="export"]');
  await expect(page.locator("#annBox")).toBeVisible();
  // spaccato: PNG con trasparenza vera (angoli trasparenti, centro pieno) e muri tagliati campiti
  // impostazione predefinita (scelta da Gian): sfondo azzurro chiaro pieno
  expect(await page.evaluate(() => { const c = spaccatoCanvas({res:800}); return Array.from(c.getContext("2d").getImageData(0, 0, 1, 1).data); })).toEqual([230, 238, 243, 255]);
  const sp = await page.evaluate(() => { Object.assign(ANN, {sfondo:"trasparente", testa:"scura"}); const c = spaccatoCanvas({res:1200}); const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data;
    let tr = 0, op = 0, dark = 0; for (let i = 3; i < d.length; i += 4){ if (d[i] < 8) tr++; else if (d[i] > 247){ op++; if (d[i - 3] < 70 && d[i - 2] < 70 && d[i - 1] < 80) dark++; } }
    return { w:c.width, h:c.height, corner:g.getImageData(0, 0, 1, 1).data[3], tr, op, dark, show:S.show3d, caps:(() => { let n = 0; modelGroup.traverse(o => { if (o.userData?.cat === "cap") n++; }); return n; })() }; });
  expect(Math.max(sp.w, sp.h)).toBeGreaterThan(400);
  expect(sp.corner).toBe(0);
  expect(sp.tr).toBeGreaterThan(1000); expect(sp.op).toBeGreaterThan(1000);
  expect(sp.dark).toBeGreaterThan(200);           // campiture scure dei muri tagliati
  expect(sp.caps).toBe(0); expect(sp.show).not.toBe("section");   // la vista dell'utente torna com'era
  const dl = page.waitForEvent("download"); await page.locator("#annSpac").click(); expect((await dl).suggestedFilename()).toMatch(/spaccato-se\.png$/);
  await expect(page.locator(".annPrev")).toBeVisible();
  // pianta colorata: nomi letti dalla scheda, colori per tipo, PNG
  const svg = await page.evaluate(() => annPiantaSVG("colori").svg);
  expect(svg).toContain("SOGGIORNO"); expect(svg).toContain("LETTO"); expect(svg).toContain("#f4d9a7"); expect(svg).toMatch(/\d+,\d\d m²/);
  const d2 = page.waitForEvent("download"); await page.locator("#annPng").click(); expect((await d2).suggestedFilename()).toMatch(/pianta-colori\.png$/);
  // avviso ai clienti: attivabile dal progettista, salvato nel progetto, mostrato in sola lettura
  await page.evaluate(() => { P.avviso = { on:true, testo:AVVISO_DEF }; commit(); });
  const kept = await page.evaluate(() => sanitizeProject(JSON.parse(JSON.stringify(sharePayload()))).avviso);
  expect(kept.on).toBe(true); expect(kept.testo).toContain("planimetria catastale");
  expect(await page.evaluate(() => avvisoViewerHTML())).toContain("da verificare");
  expect(errors).toEqual([]);
});

test("dalla scheda all'arredo automatico: pezzi nei locali, annullabile", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/");
  await page.evaluate(() => { localStorage.clear(); });
  await page.click('[data-tab="import"]');
  await page.locator("#fCat").setInputFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  await expect(page.locator("#catBox .a3rep")).toContainText("Scala 1:200", { timeout: 60_000 });
  await page.locator("#a3Make").click();
  await page.click('[data-tab="export"]');
  await page.selectOption("#arrStile", "scandinavo");
  await page.locator("#arrVuoti").uncheck();   // il progetto d'esempio ha già degli arredi in questi locali
  await page.locator("#arrVai").click();
  await expect(page.locator("#arrBox [role=status]")).toContainText(/\d+ arredi in \d+ locali/);
  const r = await page.evaluate(() => ({ n:P.objects.filter(o => o.auto).length, fuori:P.objects.filter(o => o.auto && !P.rooms.some(r => inPoly([o.x, o.y], r.pts))).length, letti:P.objects.filter(o => /^letto/.test(o.ref)).length }));
  expect(r.n).toBeGreaterThan(3); expect(r.fuori).toBe(0); expect(r.letti).toBeGreaterThan(0);
  await page.locator("#arrTogli").click();
  expect(await page.evaluate(() => P.objects.filter(o => o.auto).length)).toBe(0);
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  expect(await page.evaluate(() => P.objects.filter(o => o.auto).length)).toBe(r.n);
  expect(errors).toEqual([]);
});

test("pacchetto per l'annuncio: immagini per i portali, piante e testo con superfici", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/");
  await page.evaluate(() => { localStorage.clear(); });
  await page.click('[data-tab="import"]');
  await page.locator("#fCat").setInputFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  await expect(page.locator("#catBox .a3rep")).toContainText("Scala 1:200", { timeout: 60_000 });
  await page.locator("#a3Make").click();
  await page.click('[data-tab="export"]');
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#annPack").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-annuncio\.zip$/);
  const zip = readFileSync(await download.path()).toString("base64");
  const { sizes, readme } = await page.evaluate(encoded => {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    const files = fflate.unzipSync(bytes);
    return {
      sizes: Object.fromEntries(Object.entries(files).map(([name, data]) => [name, data.length])),
      readme: new TextDecoder().decode(files["Leggimi.txt"]),
    };
  }, zip);
  for (const name of ["01 Spaccato 3D.jpg", "02 Vista dall'alto.jpg", "03 Spaccato (sfondo trasparente).png",
    "04 Pianta a colori.png", "05 Pianta in bianco e nero.png", "Leggimi.txt"]) {
    expect(sizes[name], name).toBeGreaterThan(100);
  }
  expect(readme).toMatch(/Soggiorno\s+[\d.,]+ m²/);
  expect(readme).toMatch(/Totale\s+[\d.,]+ m²/);
  expect(errors).toEqual([]);
});

test("modalità agenzia: dalla scheda al pacchetto senza modellare", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?agenzia");
  await page.evaluate(() => { localStorage.clear(); });
  await expect(page.locator("#agenzia .agCard")).toBeVisible();
  await page.locator("#agenzia .agStile", { hasText: "Scandinavo" }).click();
  const fc = page.waitForEvent("filechooser"); await page.locator("#agScegli").click();
  await (await fc).setFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  await expect(page.locator("#agenzia .agOk")).toContainText(/locali, [\d.,]+ m² netti/, { timeout: 180_000 });
  await expect(page.locator("#agenzia .agImg img")).toHaveCount(3);
  if (process.env.PL_SCREEN) await page.screenshot({ path: process.env.PL_SCREEN, fullPage: true });
  const st = await page.evaluate(() => ({ auto:P.objects.filter(o => o.auto).length, walls:P.walls.length, stile:ANN.stileArredo, nome:P.name }));
  expect(st.auto).toBeGreaterThan(3); expect(st.walls).toBeGreaterThan(3); expect(st.stile).toBe("scandinavo"); expect(st.nome).toBe("scheda-sintetica");
  const dl = page.waitForEvent("download"); await page.locator("#agPack").click(); expect((await dl).suggestedFilename()).toMatch(/annuncio\.zip$/);
  await page.locator("#agChiudi3").click(); await expect(page.locator("#agenzia")).toBeHidden();
  expect(errors).toEqual([]);
});

test("fascicolo dell'immobile: dati, voce a mano, voce automatica, fuori dal link per il cliente", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/?agenzia");
  await page.evaluate(() => { localStorage.clear(); });
  const fc = page.waitForEvent("filechooser"); await page.locator("#agScegli").click();
  await (await fc).setFiles({ name: "scheda-sintetica.pdf", mimeType: "application/pdf", buffer: schedaPDF() });
  await expect(page.locator("#agenzia .agOk")).toBeVisible({ timeout: 180_000 });
  await page.locator("#agChiudi3").click();
  await page.click('[data-tab="export"]');
  await page.locator("#fz_indirizzo").fill("Via di Prova 1"); await page.locator("#fz_indirizzo").dispatchEvent("change");
  await page.locator("#fzNuova summary").click();
  await page.selectOption("#fzTipo", "ape"); await page.selectOption("#fzProf", "Certificatore energetico");
  await page.locator("#fzTit").fill("APE classe D"); await page.locator("#fzAdd").click();
  const r = await page.evaluate(() => ({ voci:P.fascicolo.voci.map(v => v.tipo), ind:P.fascicolo.immobile.indirizzo, share:"fascicolo" in sharePayload(), kept:!!sanitizeProject(JSON.parse(JSON.stringify(projectData()))).fascicolo }));
  expect(r.voci).toEqual(expect.arrayContaining(["catasto", "ape"])); expect(r.ind).toBe("Via di Prova 1"); expect(r.share).toBe(false); expect(r.kept).toBe(true);
  const dl = page.waitForEvent("download"); await page.locator("#fzTxtExp").click(); expect((await dl).suggestedFilename()).toMatch(/fascicolo\.txt$/);
  expect(errors).toEqual([]);
});

test("fascicolo: documenti, RTI letta, APE da APE Italia, stato dell'immobile", async ({ page }) => {
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/"); await page.evaluate(() => { localStorage.clear(); });
  await page.click('[data-tab="export"]');
  const rti = "RELAZIONE TECNICA INTEGRATA (prova)\n- Licenza edilizia n. 1234 del 12/05/1962;\n- Certificato di abitabilità n. 88 del 03/02/1964;\n- SCIA n. 77/2019 del 14/03/2019 per frazionamento.";
  let fc = page.waitForEvent("filechooser"); await page.locator("#fzRti").click();
  await (await fc).setFiles({ name: "rti.txt", mimeType: "text/plain", buffer: Buffer.from(rti) });
  await expect(page.locator(".fzStato")).toContainText("verificare se serve aggiornarla");
  await page.locator("#fzDocNuovo summary").click();
  await page.selectOption("#fzDTipo", "diri"); await expect(page.locator('#fzDocNuovo [data-fzk="diri"]')).toBeVisible();
  await page.locator("#fzDData").fill("2019-10-02"); await page.selectOption("#fzDImp", "gas"); await page.locator("#fzDDImp").fill("2010-05-01");
  await page.locator("#fzDAdd").click();
  await expect(page.locator(".fzStato")).toContainText("27/03/2008");
  fc = page.waitForEvent("filechooser"); await page.locator("#fzApe").click();
  await (await fc).setFiles({ name: "ape.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({schema:"ape-italia/certificate", version:"1", regionalId:"ER-TEST-1", energyClass:"C", depositedAt:"2025-01-10T10:00:00Z", validUntil:"2035-01-10"})) });
  await expect(page.locator(".fzStato")).toContainText("APE classe C valido fino al 10/01/2035");
  const r = await page.evaluate(() => ({ n:P.fascicolo.documenti.length, ver:P.fascicolo.documenti.filter(d => d.daVerificare).length, share:"fascicolo" in sharePayload() }));
  expect(r).toEqual({ n:5, ver:3, share:false });
  await page.locator("[data-fzok]").first().click();
  expect(await page.evaluate(() => P.fascicolo.documenti.filter(d => d.daVerificare).length)).toBe(2);
  expect(errors).toEqual([]);
});

test("RTI: confronto stato legittimo / rilievo e bozza in Word, PDF e DXF a layer", async ({ page }) => {
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/"); await page.evaluate(() => { localStorage.clear(); });
  // stato legittimo: copia del piano corrente in un piano a parte, con un tramezzo in più (demolito nel rilievo)
  await page.evaluate(() => { const L = level(), id = "LEG", map = {};
    P.levels.push({...JSON.parse(JSON.stringify(L)), id, name:"Stato legittimo"});
    for (const w of P.walls.filter(w => w.level === L.id)){ const n = {...JSON.parse(JSON.stringify(w)), id:uid(), level:id}; map[w.id] = n.id; P.walls.push(n); }
    for (const o of P.openings.filter(o => map[o.wall])) P.openings.push({...JSON.parse(JSON.stringify(o)), id:uid(), wall:map[o.wall]});
    for (const r of P.rooms.filter(r => r.level === L.id)) P.rooms.push({...JSON.parse(JSON.stringify(r)), id:uid(), level:id});
    const r0 = P.rooms.find(r => r.level === id), xs = r0.pts.map(p => p[0]), ys = r0.pts.map(p => p[1]), xm = (Math.min(...xs) + Math.max(...xs)) / 2;
    P.walls.push({id:uid(), level:id, a:[xm, Math.min(...ys)], b:[xm, Math.max(...ys)], thick:.1, height:L.height});
    P.fascicolo = fascNuovo(); fascDocAggiungi(P.fascicolo, {tipo:"pratica", titolo:"licenza", data:"1960-05-12", numero:"1234"}); fascDocAggiungi(P.fascicolo, {tipo:"agibilita", titolo:"abitabilita", data:"1961-02-03", numero:"88"});
    commit(); });
  await page.click('[data-tab="export"]');
  await page.locator("#rtiBox summary", {hasText:"B. Titoli e confronto"}).click();
  await page.selectOption("#rtLegLev", "LEG");
  // senza data e superficie assentita la soglia resta indeterminata; poi si indicano
  await page.locator("#rtConfronta").click();
  await expect(page.locator("#rtiBox")).toContainText("Muro del titolo non presente nel rilievo");
  await expect(page.locator("#rtiBox")).toContainText("non determinata (2–6%)");
  await page.selectOption("#rtInterventi", "entro"); await page.fill("#rtSu", "102"); await page.locator("#rtSu").dispatchEvent("change");
  await expect(page.locator("#rtiBox")).toContainText("soglia numerica 4%");
  // la corrispondenza non è dedotta dal confronto
  let testo = await page.evaluate(() => rtiTesto(rtiDocumento(rtiDati())));
  expect(testo).toContain("NON ATTESTATA"); expect(testo).toContain("è corrispondente / non è corrispondente");
  await page.selectOption("#rt_r_corrispondente", "0");
  let dl = page.waitForEvent("download"); await page.locator("#rtDocx").click(); let f = await dl; expect(f.suggestedFilename()).toMatch(/RTI\.docx$/);
  const fs = await import("node:fs"), docx = fs.readFileSync(await f.path()); expect(docx.subarray(0, 2).toString()).toBe("PK");
  // apertura reale del Word: pacchetto zip decompresso e XML ben formato, con le stesse etichette del confronto
  const w = await page.evaluate(b64 => { const z = fflate.unzipSync(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), parts = Object.keys(z).sort();
    const xml = fflate.strFromU8(z["word/document.xml"]), bad = parts.filter(k => k.endsWith(".xml") || k.endsWith(".rels")).filter(k => new DOMParser().parseFromString(fflate.strFromU8(z[k]), "application/xml").querySelector("parsererror"));
    const doc = new DOMParser().parseFromString(xml, "application/xml"), txt = [...doc.getElementsByTagName("w:t")].map(t => t.textContent).join("\n");
    return {parts, bad, txt, etich:RTI_ST.conf.difformita.map(rtiEtichetta), etichDxf:RTI_ST.conf.difformita.map((d, i) => rtiDxfTesto(rtiEtichetta(d, i)))}; }, docx.toString("base64"));
  expect(w.bad).toEqual([]); expect(w.parts).toContain("word/document.xml"); expect(w.txt).toContain("sopralluogo non è corrispondente"); expect(w.txt).not.toContain("NON ATTESTATA");
  for (const e of w.etich) expect(w.txt).toContain(e);
  dl = page.waitForEvent("download"); await page.locator("#rtPdf").click(); f = await dl;
  const pdf = fs.readFileSync(await f.path()); expect(pdf.subarray(0, 5).toString()).toBe("%PDF-"); expect(pdf.subarray(-8).toString()).toContain("%%EOF");
  const pdfs = pdf.toString("latin1"), m = /startxref\s+(\d+)/.exec(pdfs); expect(m).not.toBeNull(); expect(pdfs.slice(+m[1], +m[1] + 4)).toBe("xref");
  expect((pdfs.match(/\/Type\s*\/Page\b/g) || []).length).toBeGreaterThanOrEqual(3);
  dl = page.waitForEvent("download"); await page.locator("#rtDxf").click(); f = await dl;
  const dxf = fs.readFileSync(await f.path(), "utf8"); for (const l of ["LEGITTIMO_MURI", "RILIEVO_MURI", "DIFF_DEMOLITO"]) expect(dxf).toContain(l);
  for (const e of w.etichDxf) expect(dxf).toContain("\n1\n" + e + "\n");
  const r = await page.evaluate(() => ({ share:"rti" in sharePayload(), voce:P.fascicolo.voci.some(v => v.titolo.startsWith("Bozza di relazione tecnica integrata")), testo:rtiTesto(rtiDocumento(rtiDati())), rti:JSON.parse(JSON.stringify(rtiPulisci(P.rti))) }));
  expect(r.share).toBe(false); expect(r.voce).toBe(true); expect(r.testo).toContain("Licenza edilizia: n. 1234"); expect(r.testo).toContain("sopralluogo non è corrispondente");
  expect(r.rti.interventi).toBe("entro"); expect(r.rti.suAssentita).toBe(102); expect(r.rti.corrispondente).toBe(false);
  expect(await page.evaluate(() => rtiPulisci({entro2024:true}).interventi)).toBe("");
  expect(errors).toEqual([]);
});

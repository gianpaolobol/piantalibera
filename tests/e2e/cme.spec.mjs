// Computo metrico estimativo nel browser: prezzario dimostrativo e prezzario caricato da file (CSV sintetico),
// collegamento delle quantità del modello d'esempio, aggiornamento quando il modello cambia, export.
import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Senza rete (sandbox), come in editor.spec.mjs: PL_LOCAL_THREE=<pacchetto three@0.147.0>
test.beforeEach(async ({ page }) => {
  const dir = process.env.PL_LOCAL_THREE;
  if (dir){
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\//, r => { const p = join(dir, r.request().url().split("three@0.147.0/")[1]); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: "application/javascript" }) : r.abort(); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: "", contentType: "text/css" }));
  }
});

test("computo estimativo: voci proposte dal modello, quantità collegate, quadro, export Excel e PriMus", async ({ page }) => {
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/"); await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase("pianta-libera-prezzari"); }); await page.reload();
  await page.click('[data-tab="list"]');
  const box = page.locator("#cmeBox"); await expect(box).toBeVisible();
  await box.locator("#cmePz").selectOption("demo");
  await expect(box).toContainText("codici e prezzi sono inventati");
  // assistente: dalla descrizione alla voce, con la quantità scritta
  await box.locator("#cmeQ").fill("rifare il pavimento del bagno in gres, 6 mq"); await box.locator("#cmeFind").click();
  await expect(box.locator(".cmeHits")).toContainText("DEMO.05.001");
  await expect(box).toContainText("Quantità trovata nel testo: 6");
  await box.locator('[data-cme-add="0"]').click();
  await expect(box.locator("table.comp").first()).toContainText("DEMO.05.001");
  // collega il modello d'esempio
  await box.locator("#cmeProps").click();
  await expect(box.locator(".cmeProps")).toBeVisible();
  const nProps = await box.locator('.cmeProps input[type=checkbox]:checked').count(); expect(nProps).toBeGreaterThan(4);
  await box.locator("#cmeLink").click();
  await expect(box.locator(".status")).toContainText(/Collegate \d+ quantità del modello/);
  const before = await page.evaluate(() => { const Q = quadro(P.cme, cmeModel()); return {lavori:Q.lavori, voci:P.cme.voci.length, link:P.cme.voci.reduce((s, v) => s + v.link.length, 0), mo:Q.mo}; });
  expect(before.voci).toBeGreaterThan(4); expect(before.link).toBeGreaterThan(4); expect(before.lavori).toBeGreaterThan(1000); expect(before.mo).toBeGreaterThan(0);
  // il totale mostrato è quello calcolato
  await expect(box.locator(".cmeQuadro")).toContainText(before.lavori.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  // il modello cambia (muri più alti) → le quantità collegate e il totale cambiano da soli
  await page.evaluate(() => { for (const w of P.walls) w.height = (w.height || level(w.level).height) + .5; commit(); });
  const after = await page.evaluate(() => quadro(P.cme, cmeModel()).lavori);
  expect(after).toBeGreaterThan(before.lavori);
  // sicurezza e ribasso
  await box.locator("#cmeSic").fill("3"); await box.locator("#cmeSic").dispatchEvent("change");
  await expect(box.locator(".cmeQuadro")).toContainText("Oneri della sicurezza");
  expect(await page.evaluate(() => P.cme.sic.pct)).toBe(3);
  // nuovo prezzo con analisi
  await box.locator("#cmeNp").click();
  await box.locator("#cmeNpDes").fill("Rasatura armata su cartongesso"); await box.locator("#cmeNpDes").dispatchEvent("change");
  await box.locator('[data-np="0"][data-f="pu"]').fill("20"); await box.locator('[data-np="0"][data-f="pu"]').dispatchEvent("change");
  await box.locator("#cmeNpOk").click();
  await expect(box.locator("table.comp").first()).toContainText("NP.01");
  expect(await page.evaluate(() => P.cme.voci.find(v => v.np).prezzo)).toBe(25.3);   // 20 + 15 % + 10 %
  // export
  const dl1 = page.waitForEvent("download"); await box.locator("#cmeXlsx").click(); const x = await dl1;
  expect(x.suggestedFilename()).toMatch(/computo-estimativo\.xlsx$/);
  const dl2 = page.waitForEvent("download"); await box.locator("#cmeXpwe").click(); const xp = await dl2;
  const xpwe = readFileSync(await xp.path(), "utf8"); expect(xpwe).toContain("<PweDocumento>"); expect(xpwe).toContain("<Tariffa>NP.01</Tariffa>"); expect(xpwe).toContain("dal modello:");
  // il computo resta nel progetto ma non va nel link per il cliente
  expect(await page.evaluate(() => "cme" in sharePayload())).toBe(false);
  expect(errors).toEqual([]);
});

test("prezzario caricato da file (CSV sintetico in stile regionale): letto, salvato nel dispositivo, cercabile", async ({ page }) => {
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/");
  await page.click('[data-tab="list"]');
  const box = page.locator("#cmeBox");
  await expect(box.locator("#cmeLoad")).toBeVisible();
  const csv = "Elenco prezzi di prova 2026;;;;\nCodice;Descrizione;U.M.;Prezzo;Incidenza manodopera %\nZ.01;Opere da pittore;;;\nZ.01.001;Idropittura lavabile su pareti interne, due mani;mq;\"8,10\";72\nZ.01.002;Pittura ai silicati su facciate;mq;\"14,00\";65\n";
  await page.locator("#fPrez").setInputFiles({ name: "prezzario-prova-2026.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(box.locator(".status")).toContainText("2 voci lette");
  await expect(box.locator("#cmePz")).toContainText("prezzario-prova-2026 2026");
  await box.locator("#cmeQ").fill("Z.01"); await box.locator("#cmeFind").click();
  await expect(box.locator(".cmeHits tr")).toHaveCount(2);
  await expect(box.locator(".cmeHits .note").first()).toHaveAttribute("title", /^Opere da pittore — Idropittura lavabile/);   // descrizione completa con il titolo del capitolo
  // dopo il ricaricamento della pagina il prezzario c'è ancora
  await page.reload(); await page.click('[data-tab="list"]');
  await expect(box.locator("#cmePz option:checked")).toContainText("prezzario-prova-2026 2026");
  await expect(box.locator("#cmeQ")).toBeVisible();
  expect(errors).toEqual([]);
});

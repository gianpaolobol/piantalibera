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

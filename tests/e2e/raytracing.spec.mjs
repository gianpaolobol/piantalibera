// [Claude] H-01 — render fotorealistico nel dispositivo (docs/obiettivo-homestyler.md) — 2026-12-18
// Nel browser di prova la grafica è simulata (SwiftShader): immagini piccole e pochi campioni.
import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const LOCAL = process.env.PL_LOCAL_THREE;
test.beforeEach(async ({ page }) => {
  if (LOCAL) await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\/(.*)$/, r => {
    const p = join(LOCAL, r.request().url().split("three@0.147.0/")[1]);
    return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: "application/javascript" }) : r.abort();
  });
  // anche la libreria della rete AI, in sandbox: PL_LOCAL_ORT=<cartella dist di onnxruntime-web@1.22.0>
  if (process.env.PL_LOCAL_ORT) await page.route(/onnxruntime-web@1\.22\.0\/dist\/(.*)$/, r => { const f = join(process.env.PL_LOCAL_ORT, r.request().url().split("dist/")[1].split("?")[0]);
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: f.endsWith(".wasm") ? "application/wasm" : "application/javascript", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  if (LOCAL) await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: "", contentType: "text/css" }));
});
async function open(page){
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/");
  await page.waitForFunction(() => typeof P !== "undefined" && P && typeof buildModel === "function");
  await page.waitForTimeout(1500);
  return errors;
}

test("ray tracing: immagine calcolata nel dispositivo, senza rete, con la geometria della vista", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page);
  const reqs = []; page.on("request", r => reqs.push({ url: r.url(), method: r.method(), body: r.postData() }));
  const r = await page.evaluate(async () => {
    const cv = await rtRender({ w: 96, h: 60, spp: 3, denoise: "ai" }); await (RT_AI.busy || Promise.resolve());
    const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; const g = c.getContext("2d"); g.drawImage(cv, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data; let lum = 0, lo = 255, hi = 0;
    for (let i = 0; i < px.length; i += 4){ const l = (px[i] + px[i + 1] + px[i + 2]) / 3; lum += l; lo = Math.min(lo, l); hi = Math.max(hi, l); }
    // profondità del primo urto (G-buffer, alfa) contro il raycaster di three.js sugli stessi pixel
    const gl = RT.gl, W = RT.w, H = RT.h, dep = new Float32Array(W * H * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb.ga.f); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, dep);
    const cam = camera.clone(); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const meshes = []; modelGroup.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
    const rc = new THREE.Raycaster(); let checked = 0, bad = 0;
    for (let y = 2; y < H; y += 6) for (let x = 2; x < W; x += 6){
      rc.setFromCamera(new THREE.Vector2((x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1), cam);
      const hit = rc.intersectObjects(meshes, false).find(h => { const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material; return !(m.transparent && m.opacity < .9 && !m.map) && !m.isShadowMaterial; });
      const m = hit && (Array.isArray(hit.object.material) ? hit.object.material[0] : hit.object.material);
      if (m && m.alphaTest > 0) continue; // foglie: i buchi della texture li vede solo il ray tracing
      const d = dep[(y * W + x) * 4 + 3], miss = d > 1e6;
      checked++;
      if (!hit){ if (!miss) bad++; continue; }
      if (miss || Math.abs(d - hit.distance) > .01 * hit.distance + .02) bad++;
    }
    return { lum: lum / (px.length / 4), lo, hi, spp: RT.spp, tris: RT.info.tris, checked, bad, err: RT.err };
  });
  console.log(`geometria: ${r.bad} pixel diversi su ${r.checked} controllati`);
  expect(r.err).toBe("");
  expect(r.spp).toBe(3);
  expect(r.tris).toBeGreaterThan(1000);
  expect(r.lum).toBeGreaterThan(20); expect(r.hi - r.lo).toBeGreaterThan(40); // non nera, non uniforme
  expect(r.checked).toBeGreaterThan(80);
  expect(r.bad / r.checked).toBeLessThanOrEqual(.03); // bordi di oggetti a un passo di pixel: tolleranza minima
  // nulla esce dal dispositivo: solo letture (GET, senza corpo) della libreria e del modello della rete AI
  expect(reqs.filter(q => q.method !== "GET" || q.body)).toEqual([]);
  expect(reqs.filter(q => !/onnxruntime-web@1\.22\.0\/dist\/|assets\/denoise\/|^blob:/.test(q.url))).toEqual([]);
  expect(errors).toEqual([]);
});

test("ray tracing: finestra dal pannello Esporta, avvio, fermata e PNG", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page);
  await page.click('[data-tab="export"]');
  await page.click("#rtOpen");
  await expect(page.locator("#rtBox")).toBeVisible();
  await expect(page.locator("#rtStat")).toContainText("Pronto");
  await page.selectOption("#rtQ", "64");
  await page.evaluate(() => { RT.res = "160"; RT.target = 2; }); // piccola per il browser di prova
  await page.click("#rtGo");
  await page.waitForFunction(() => !RT.run && RT.spp >= 2, null, { timeout: 150_000 });
  await expect(page.locator("#rtStat")).toContainText("2 / 2 campioni");
  const dl = page.waitForEvent("download"); await page.click("#rtSave");
  expect((await dl).suggestedFilename()).toMatch(/fotorealistico-\d+x\d+\.png$/);
  await page.click("#rtClose"); await expect(page.locator("#rtBox")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("render nel cloud: consenso obbligatorio, invio del progetto e immagine nella finestra (servizio di prova)", async ({ page }) => {
  const errors = await open(page);
  await page.click('[data-tab="export"]'); await page.click("#rtOpen");
  await expect(page.locator("#rtCloud")).toBeVisible();
  await page.evaluate(() => { RT.res = "640"; RT.target = 64; });
  const sent = page.waitForRequest(r => r.url().endsWith("/api/rt-cloud"));
  await page.click("#rtCloud"); await page.click("#rtCloudGo");
  await expect(page.locator("#rtCloudBox")).toBeVisible(); // senza consenso non parte
  await page.check("#rtCloudOk"); await page.click("#rtCloudGo");
  const body = (await sent).postDataJSON();
  expect(body.consent).toBe(true); expect(body.spp).toBe(64); expect(Math.max(body.w, body.h)).toBe(640);
  expect(body.project.walls.length).toBeGreaterThan(3); expect(body.camera.pos).toHaveLength(3);
  await expect(page.locator("#rtStat")).toContainText("Calcolato nel cloud");
  await expect(page.locator("#rtSave")).toBeEnabled();
  const dl = page.waitForEvent("download"); await page.click("#rtSave");
  expect((await dl).suggestedFilename()).toMatch(/fotorealistico-cloud-\d+x\d+\.png$/);
  expect(errors).toEqual([]);
});

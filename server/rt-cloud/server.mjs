// [Claude] H-15 — Servizio di render fotorealistico nel cloud (stesso motore dell'editor) — 2026-12-18
// Gira su una macchina con scheda grafica. Tiene aperto Chrome con l'accelerazione grafica, serve l'editor
// (cartella public/) solo a sé stesso e per ogni lavoro: apre l'editor, carica il progetto, imposta la camera
// e chiama rtRender() — lo stesso codice che gira sul dispositivo dell'utente, quindi la stessa immagine.
// Un lavoro alla volta, coda corta, nessun dato conservato: il progetto vive solo nella pagina del lavoro.
//
// Avvio:  RT_CLOUD_TOKEN=<segreto ≥ 32 caratteri> node server/rt-cloud/server.mjs
// Variabili:
//   RT_CLOUD_TOKEN     segreto condiviso con il Worker (intestazione Authorization: Bearer …) — obbligatorio
//   PORT=8790 HOST=0.0.0.0
//   STATIC_DIR=…/public  editor da servire (predefinito: ../../public)
//   CHROME_PATH=…      Chrome/Chromium da usare (predefinito: quello di Playwright)
//   CHROME_ARGS=…      opzioni della grafica (predefinite: Vulkan con GPU NVIDIA, vedi GPU_ARGS)
//   MAX_QUEUE=4  JOB_TIMEOUT_MS=240000
//   LOCAL_THREE, LOCAL_ORT  cartelle locali di three@0.147.0 e onnxruntime-web@1.22.0 (senza internet)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, extname, normalize, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { timingSafeEqual } from "node:crypto";
import { validateRtCloudRequest, RTC } from "../../shared/rt-cloud.js";

const here = dirname(fileURLToPath(import.meta.url));
const STATIC = resolve(process.env.STATIC_DIR || join(here, "../../public"));
const PORT = +(process.env.PORT || 8790), HOST = process.env.HOST || "0.0.0.0";
const TOKEN = process.env.RT_CLOUD_TOKEN || "";
const MAX_QUEUE = +(process.env.MAX_QUEUE || 4), JOB_TIMEOUT = +(process.env.JOB_TIMEOUT_MS || 240000);
export const GPU_ARGS = ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=vulkan", "--enable-features=Vulkan", "--enable-unsafe-webgpu", "--disable-vulkan-surface"];
const ARGS = process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(/\s+/).filter(Boolean) : GPU_ARGS;
if (TOKEN.length < 32 && process.env.RT_CLOUD_ALLOW_WEAK !== "1") { console.error("RT_CLOUD_TOKEN mancante o più corto di 32 caratteri"); process.exit(1); }

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".hdr": "application/octet-stream", ".onnx": "application/octet-stream", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
const send = (res, status, body, type = "application/json") => { res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const authOk = req => { const h = req.headers.authorization || "", got = Buffer.from(h.replace(/^Bearer\s+/i, "")), want = Buffer.from(TOKEN); return got.length === want.length && timingSafeEqual(got, want); };

/* ---- Chrome e pagina dell'editor ---- */
let browser = null, gpuInfo = null;
async function getBrowser() {
  if (browser?.isConnected()) return browser;
  const { chromium } = await import("playwright");
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ARGS, headless: true });
  return browser;
}
async function newEditorPage() {
  const b = await getBrowser(), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  // librerie da copie locali se indicate (macchine senza internet); altrimenti dal CDN come nel sito
  if (process.env.LOCAL_THREE) await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\/(.*)$/, r => { const p = join(process.env.LOCAL_THREE, r.request().url().split("three@0.147.0/")[1]); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: "application/javascript" }) : r.abort(); });
  if (process.env.LOCAL_ORT) await page.route(/onnxruntime-web@1\.22\.0\/dist\/(.*)$/, r => { const f = join(process.env.LOCAL_ORT, r.request().url().split("dist/")[1].split("?")[0]); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: f.endsWith(".wasm") ? "application/wasm" : "application/javascript", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  await page.route(/fonts\.(googleapis|gstatic)\.com|challenges\.cloudflare\.com/, r => r.fulfill({ body: "", contentType: "text/css" }));
  await page.goto(`http://127.0.0.1:${PORT}/?rtcloud=1`);
  await page.waitForFunction(() => typeof P !== "undefined" && P && typeof rtRender === "function" && typeof openProjectData === "function", null, { timeout: 60000 });
  return { page, ctx };
}
async function readGpu() {
  const { page, ctx } = await newEditorPage();
  try { return await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g?.getExtension("WEBGL_debug_renderer_info"); return { webgl2: !!g, renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g?.getParameter(g.RENDERER), webgpu: !!navigator.gpu }; }); }
  finally { await ctx.close(); }
}

/* ---- un lavoro ---- */
export async function renderJob(v) {
  const { page, ctx } = await newEditorPage(), t0 = Date.now();
  try {
    const r = await page.evaluate(async v => {
      await openProjectData(v.project);
      if (typeof rebuildNow === "function") rebuildNow();
      if (typeof applySky === "function") await applySky();
      camera.position.fromArray(v.camera.pos); controls.target.fromArray(v.camera.target); camera.fov = v.camera.fov; camera.updateProjectionMatrix(); controls.update();
      if (typeof placeSun === "function") placeSun();
      await new Promise(r => setTimeout(r, 300));
      RT.autoExpo = v.options.autoExpo; RT.ev = v.options.ev;
      const cv = await rtRender({ w: v.w, h: v.h, spp: v.spp, denoise: v.options.denoise, preview: false });
      if (RT_AI.busy) await RT_AI.busy;
      rtShow();
      return { png: cv.toDataURL("image/png"), spp: RT.spp, tris: RT.info?.tris, ai: RT.aiSpp === RT.spp, aiErr: RT_AI.err || "" };
    }, v);
    return { ...r, ms: Date.now() - t0 };
  } finally { await ctx.close(); }
}

/* ---- coda: un lavoro alla volta ---- */
const queue = []; let running = false;
function enqueue(v) {
  return new Promise((ok, ko) => {
    queue.push({ v, ok, ko }); pump();
  });
}
async function pump() {
  if (running || !queue.length) return; running = true;
  const { v, ok, ko } = queue.shift();
  const timer = new Promise((_, rej) => setTimeout(() => rej(new Error("tempo scaduto")), JOB_TIMEOUT));
  try { ok(await Promise.race([renderJob(v), timer])); }
  catch (e) { ko(e); try { await browser?.close(); } catch {} browser = null; }
  finally { running = false; pump(); }
}

/* ---- HTTP ---- */
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/health") {
      if (!authOk(req)) return send(res, 401, { error: "unauthorized" });
      gpuInfo ||= await readGpu().catch(e => ({ error: String(e.message || e) }));
      return send(res, 200, { ok: true, queue: queue.length, running, gpu: gpuInfo });
    }
    if (url.pathname === "/render") {
      if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
      if (!authOk(req)) return send(res, 401, { error: "unauthorized" });
      if (queue.length + (running ? 1 : 0) >= MAX_QUEUE) return send(res, 429, { error: "busy", message: "il server di calcolo è occupato: riprova tra poco" });
      const chunks = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > RTC.maxBodyBytes) return send(res, 413, { error: "too_large" }); chunks.push(c); }
      let body; try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return send(res, 400, { error: "invalid_json" }); }
      const chk = validateRtCloudRequest(body);
      if (chk.error) return send(res, chk.error.status, { error: chk.error.code, message: chk.error.message });
      const out = await enqueue(chk.value);
      return send(res, 200, { image: out.png, spp: out.spp, ms: out.ms, tris: out.tris, ai: out.ai, ai_error: out.aiErr || undefined });
    }
    // editor statico: solo per le pagine dei lavori (stesso processo, indirizzo locale)
    if (req.socket.remoteAddress !== "127.0.0.1" && req.socket.remoteAddress !== "::1" && req.socket.remoteAddress !== "::ffff:127.0.0.1") return send(res, 404, { error: "not_found" });
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "");
    if (!p || p.endsWith("/")) p += "index.html";
    const f = resolve(STATIC, p);
    if (!f.startsWith(STATIC)) return send(res, 403, { error: "forbidden" });
    const data = await readFile(f).catch(() => null);
    if (!data) return send(res, 404, { error: "not_found" });
    return send(res, 200, data, MIME[extname(f)] || "application/octet-stream");
  } catch (e) {
    console.error(e); return send(res, 500, { error: "render_failed", message: String(e?.message || e).slice(0, 300) });
  }
});
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  server.listen(PORT, HOST, () => console.log(`Render nel cloud pronto su http://${HOST}:${PORT} (editor da ${STATIC})`));
}
export { server };

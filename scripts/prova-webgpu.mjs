// [Claude] H-14 — Verifica del motore WebGPU (058-webgpu.js) contro il motore WebGL2 (057) — 2026-12-18
// 1) apre l'editor in Chrome, calcola 64 campioni con WebGL2 e ne estrae la scena (RT.data) e l'immagine accumulata;
// 2) esegue il codice vero di 058-webgpu.js in Dawn (il motore WebGPU di Chrome, pacchetto npm «webgpu») sulla stessa
//    scena e confronta i pixel. Stessi semi casuali: le immagini devono coincidere (scarto ≤ 0,1 % della media).
// Serve un driver Vulkan (anche software: VK_ICD_FILENAMES=…/lvp_icd.json di Mesa lavapipe).
// Uso: npm i --no-save webgpu && npm run dev & node scripts/prova-webgpu.mjs [int|ext]
//      variabili facoltative: CHROME_PATH, PL_LOCAL_THREE, EDITOR_URL
import { chromium } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
const SPP = 64, PRE = process.argv[2] || "int";

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
if (process.env.PL_LOCAL_THREE) await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.147\.0\/(.*)$/, r => { const p = join(process.env.PL_LOCAL_THREE, r.request().url().split("three@0.147.0/")[1]); return existsSync(p) ? r.fulfill({ body: readFileSync(p), contentType: "application/javascript" }) : r.abort(); });
await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: "", contentType: "text/css" }));
await page.goto(process.env.EDITOR_URL || "http://127.0.0.1:8787/");
await page.waitForFunction(() => typeof P !== "undefined" && P && typeof buildModel === "function"); await page.waitForTimeout(2000);

const d = await page.evaluate(async ([SPP, PRE]) => {
  if (PRE !== "ext") { camPreset(PRE); await sleep(500); }
  const t0 = performance.now(); await rtRender({ w: 160, h: 100, spp: SPP, denoise: "", engine: "webgl" }); const ms = performance.now() - t0;
  const gl = RT.gl, a = new Float32Array(160 * 100 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb.a.f); gl.readPixels(0, 0, 160, 100, gl.RGBA, gl.FLOAT, a);
  const b64 = x => { const u = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const D = RT.data;
  return { ms, acc: b64(a), bvh: b64(D.bvh), tri: b64(D.tri), nr: b64(D.nr), uv: b64(D.uv), mats: b64(D.mats), lights: b64(D.lights), S: D.S,
    layers: D.layers.map(l => b64(new Uint8Array(l.buffer || l))), env: D.env ? { w: D.env.w, h: D.env.h, data: b64(D.env.data), f32: D.env.data instanceof Float32Array } : null,
    cam: { invProj: Array.from(RT.cam.invProj), world: Array.from(RT.cam.world), pos: RT.cam.pos }, sunDir: RT.sunDir, sunCol: RT.sunCol, bgCol: RT.bgCol, hasEnv: RT.hasEnv, hasMaps: RT.hasMaps, numLights: RT.numLights, maxB: RT.maxB, spp: RT.spp };
}, [SPP, PRE]);
console.log("WebGL2:", Math.round(d.ms), "ms per", d.spp, "campioni a 160×100");
await b.close();

const { create, globals } = await import("webgpu");

Object.assign(globalThis, globals);

const f32 = s => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const u8 = s => new Uint8Array(Buffer.from(s, "base64"));
let uploaded = null;
const ctx = {
  navigator: { gpu: create([]) }, GPUBufferUsage, GPUTextureUsage, GPUMapMode, performance, console, Math, Promise, Uint16Array, Uint32Array, Float32Array, Uint8Array, ArrayBuffer,
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  THREE: { MathUtils: { degToRad: x => x * Math.PI / 180 }, DataUtils: { toHalfFloat: x => x } },
  RT: { data: { bvh: f32(d.bvh), tri: f32(d.tri), nr: f32(d.nr), uv: f32(d.uv), mats: f32(d.mats), lights: f32(d.lights), layers: d.layers.map(u8), S: d.S,
          env: d.env ? { w: d.env.w, h: d.env.h, data: d.env.f32 ? f32(d.env.data) : new Uint16Array(Buffer.from(d.env.data, "base64").buffer.slice(0)) } : null },
        cam: d.cam, sunDir: d.sunDir, sunCol: d.sunCol, bgCol: d.bgCol, hasEnv: d.hasEnv, hasMaps: d.hasMaps, numLights: d.numLights, maxB: d.maxB,
        gpu: true, ntx: 1, nty: 1, tiles: 1, tile: 0, spp: 0, t0: 0, fb: { a: { t: 1 } }, gl: { TEXTURE_2D: 1, RGBA: 1, FLOAT: 1, bindTexture() {}, texSubImage2D(...a) { uploaded = a[8]; } } },
  rtStatus() {},
};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../editor-src/058-webgpu.js", import.meta.url), "utf8") + "\n;globalThis.__api = {rtGpuInit, rtGpuPrepare, rtGpuStep, rtGpuToGL, RT_GPU};", ctx);
const api = ctx.__api, dev = await api.rtGpuInit();
if (!dev) { console.log("WebGPU non inizializzato:", api.RT_GPU.err); process.exit(1); }
ctx.RT.t0 = performance.now(); api.rtGpuPrepare(160, 100);
const t0 = performance.now(); while (ctx.RT.spp < d.spp) await api.rtGpuStep(); const ms = performance.now() - t0;
await api.rtGpuToGL();
const gl = f32(d.acc), gp = uploaded; let sg = 0, sw = 0, diff = 0, n = 160 * 100;
const lum = (a, i) => .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2];
// confronto su blocchi 8×8 (riduce il rumore dei due stimatori indipendenti)
let bd = 0, bs = 0;
for (let by = 0; by < 100; by += 10) for (let bx = 0; bx < 160; bx += 10) { let a = 0, b = 0; for (let y = by; y < by + 10; y++) for (let x = bx; x < bx + 10; x++) { const i = (y * 160 + x) * 4; a += lum(gl, i); b += lum(gp, i); } bd += Math.abs(a - b); bs += a; }
for (let i = 0; i < n; i++) { sg += lum(gl, i * 4); sw += lum(gp, i * 4); }
let mx = 0; for (let i = 0; i < n * 4; i++) if ((i & 3) !== 3) mx = Math.max(mx, Math.abs(gl[i] - gp[i])); console.log("scarto massimo per pixel:", mx.toExponential(2), "su un valore medio di", (sg / n).toFixed(3));
console.log(JSON.stringify({ wgslMs: Math.round(ms), spp: ctx.RT.spp, mediaWebGL: +(sg / n).toFixed(4), mediaWebGPU: +(sw / n).toFixed(4), scartoMediaPct: +(100 * Math.abs(sg - sw) / sg).toFixed(2), scartoBlocchiPct: +(100 * bd / bs).toFixed(2) }));
if (mx > 1e-3 * (sg / n)) { console.log("VERIFICA NON SUPERATA"); process.exit(1); }
process.exit(0);

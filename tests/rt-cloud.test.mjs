// [Claude] H-15 — rotta /api/rt-cloud del Worker e contratto condiviso (servizio GPU finto) — 2026-12-18
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker, { QuotaGate } from "../worker/src/index.js";
import { validateRtCloudRequest, RTC } from "../shared/rt-cloud.js";

const PNG1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
function fakeKV() { const m = new Map(); return { m, async get(k) { return m.get(k)?.v ?? null; }, async getWithMetadata(k) { const e = m.get(k); return e ? { value: e.v, metadata: e.meta } : { value: null, metadata: null }; }, async put(k, v, o = {}) { m.set(k, { v, meta: o.metadata, ttl: o.expirationTtl }); }, async delete(k) { m.delete(k); } }; }
function fakeDO(env) {
  const storage = new Map();
  const state = { storage: { async get(k) { return storage.get(k); }, async put(o) { for (const [k, v] of Object.entries(o)) storage.set(k, v); }, async list() { return new Map(storage); }, async delete(ks) { for (const k of ks) storage.delete(k); }, async getAlarm() { return 1; }, async setAlarm() {} } };
  const inst = new QuotaGate(state, env); return { storage, idFromName: n => n, get: () => ({ fetch: (u, init) => inst.fetch(new Request(u, init)) }) };
}
const TOKEN = "t".repeat(40);
function env(over = {}) {
  const e = { AI: {}, RENDER_KV: fakeKV(), ASSETS: { fetch: async () => new Response("x") }, IP_SALT: "sale-di-prova-lungo-abbastanza", TURNSTILE_SECRET: "s", TURNSTILE_SITE_KEY: "0x4AAA",
    RT_CLOUD_URL: "https://gpu.test/", RT_CLOUD_TOKEN: TOKEN, RT_CLOUD_PER_IP_DAILY: "2", RT_CLOUD_GLOBAL_DAILY: "3", ...over };
  e.QUOTA = fakeDO(e); return e;
}
const project = { levels: [{ id: "L1" }], walls: [], rooms: [], openings: [], objects: [] };
const body = (over = {}) => ({ project, camera: { pos: [10, 2, 10], target: [0, 1, 0], fov: 45 }, w: 1920, h: 1080, spp: 256, options: { denoise: "ai" }, consent: true, turnstile: "ok", ...over });
const post = (b, h = {}) => new Request("https://pianta.test/api/rt-cloud", { method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": "1.2.3.4", ...h }, body: JSON.stringify(b) });
const realFetch = globalThis.fetch; let gpuCalls = [], gpuReply = null;
beforeEach(() => { gpuCalls = []; gpuReply = () => new Response(JSON.stringify({ image: PNG1, spp: 256, ms: 1234, ai: true }), { status: 200 });
  globalThis.fetch = async (u, init) => {
    if (String(u).includes("turnstile")) return new Response(JSON.stringify({ success: new URLSearchParams(init.body).get("response") === "ok" }));
    if (String(u).startsWith("https://gpu.test")) { gpuCalls.push({ u: String(u), init }); return gpuReply(); }
    return realFetch(u, init); }; });
afterEach(() => { globalThis.fetch = realFetch; });

test("contratto: accetta una richiesta valida, rifiuta progetto, camera, dimensioni e campioni sbagliati", () => {
  assert.equal(validateRtCloudRequest(body()).value.w, 1920);
  assert.equal(validateRtCloudRequest(body({ project: { a: 1 } })).error.code, "invalid_project");
  assert.equal(validateRtCloudRequest(body({ camera: { pos: [0, 0], target: [0, 0, 0], fov: 45 } })).error.code, "invalid_camera");
  assert.equal(validateRtCloudRequest(body({ w: 8000 })).error.code, "invalid_size");
  assert.equal(validateRtCloudRequest(body({ spp: RTC.maxSpp + 1 })).error.code, "invalid_spp");
  assert.equal(validateRtCloudRequest(body({ project: { ...project, pad: "x".repeat(RTC.maxProjectBytes) } })).error.status, 413);
  assert.equal(validateRtCloudRequest(body({ options: { denoise: "boh" } })).value.options.denoise, "ai");
});

test("spento senza RT_CLOUD_URL o con un segreto corto; /api/config lo dichiara", async () => {
  for (const over of [{ RT_CLOUD_URL: "" }, { RT_CLOUD_TOKEN: "corto" }]) {
    const r = await worker.fetch(post(body()), env(over)); assert.equal(r.status, 503); assert.equal((await r.json()).error.code, "rt_cloud_disabled");
  }
  const c = await (await worker.fetch(new Request("https://pianta.test/api/config"), env())).json();
  assert.equal(c.rt_cloud.enabled, true); assert.equal(c.rt_cloud.per_ip_daily, 2);
  const c2 = await (await worker.fetch(new Request("https://pianta.test/api/config"), env({ RT_CLOUD_URL: "" }))).json();
  assert.equal(c2.rt_cloud.enabled, false);
});

test("lavoro riuscito: segreto verso il servizio GPU, niente token anti-bot inoltrato, immagine in KV con TTL", async () => {
  const e = env(), r = await worker.fetch(post(body()), e), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.status, "succeeded"); assert.equal(j.images[0], `/api/render/${j.id}/image/0`);
  assert.equal(gpuCalls.length, 1); assert.equal(gpuCalls[0].u, "https://gpu.test/render");
  assert.equal(gpuCalls[0].init.headers.Authorization, "Bearer " + TOKEN);
  const sent = JSON.parse(gpuCalls[0].init.body); assert.equal(sent.turnstile, undefined); assert.equal(sent.consent, undefined); assert.equal(sent.spp, 256);
  const img = await worker.fetch(new Request(`https://pianta.test${j.images[0]}`), e);
  assert.equal(img.headers.get("content-type"), "image/png");
  assert.ok(e.RENDER_KV.m.get(`img:${j.id}:0`).ttl > 0);
});

test("consenso, Turnstile, quota per visitatore e tetto globale", async () => {
  const e = env();
  assert.equal((await worker.fetch(post(body({ consent: false })), e)).status, 400);
  assert.equal((await worker.fetch(post(body({ turnstile: "no" })), e)).status, 403);
  assert.equal((await worker.fetch(post(body()), e)).status, 200);
  assert.equal((await worker.fetch(post(body()), e)).status, 200);
  const r3 = await worker.fetch(post(body()), e); assert.equal(r3.status, 429); assert.equal((await r3.json()).error.code, "quota_exceeded");
  assert.equal((await worker.fetch(post(body(), { "cf-connecting-ip": "5.6.7.8" }), e)).status, 200);
  const r5 = await worker.fetch(post(body(), { "cf-connecting-ip": "9.9.9.9" }), e); assert.equal(r5.status, 429); assert.equal((await r5.json()).error.code, "global_quota_exceeded");
  assert.equal(gpuCalls.length, 3);
});

test("errore o risposta non valida del servizio GPU: lavoro fallito e quota restituita", async () => {
  const e = env();
  gpuReply = () => new Response(JSON.stringify({ error: "render_failed", message: "GPU persa" }), { status: 500 });
  let r = await worker.fetch(post(body()), e); assert.equal(r.status, 502); assert.match((await r.json()).error.message, /GPU persa/);
  gpuReply = () => new Response(JSON.stringify({ image: "data:image/png;base64,AAAA" }), { status: 200 });
  r = await worker.fetch(post(body()), e); assert.equal(r.status, 502);
  gpuReply = () => new Response(JSON.stringify({ image: PNG1 }), { status: 200 });
  for (let i = 0; i < 2; i++) assert.equal((await worker.fetch(post(body()), e)).status, 200); // la quota non è stata consumata dagli errori
});

test("interruttore di emergenza del solo render nel cloud", async () => {
  const e = env(); await e.RENDER_KV.put("config:kill_rt_cloud", "1");
  const r = await worker.fetch(post(body()), e); assert.equal(r.status, 503); assert.equal(gpuCalls.length, 0);
});

// [Claude] H-15 — Render fotorealistico nel cloud con lo stesso motore (docs/obiettivo-homestyler.md) — 2026-12-18
// Contratto di POST /api/rt-cloud (Worker, server locale) e POST /render (servizio GPU server/rt-cloud/).
// Il servizio GPU apre l'editor stesso, carica il progetto e chiama rtRender(): l'immagine è quella del dispositivo.
//
// Corpo JSON:
//   project  progetto di Pianta Libera come lo salva «Esporta progetto» (con imports), al massimo RTC.maxProjectBytes
//   camera   {pos:[x,y,z], target:[x,y,z], fov}
//   w, h     risoluzione (lato lungo ≤ RTC.maxSide)
//   spp      campioni (≤ RTC.maxSpp)
//   options  {denoise:"ai"|"rapida"|"", autoExpo:bool, ev:number}
//   consent  true (il progetto viene inviato al server di calcolo e cancellato a fine lavoro)
//   turnstile  token anti-bot (solo Worker, visitatori)

export const RTC = { maxProjectBytes: 8 * 1024 * 1024, maxBodyBytes: 9 * 1024 * 1024, maxSide: 3840, minSide: 64, maxSpp: 2048, maxPixels: 3840 * 2160 };

const isNum = x => typeof x === "number" && Number.isFinite(x);
const vec3 = v => Array.isArray(v) && v.length === 3 && v.every(x => isNum(x) && Math.abs(x) < 1e6);
const bad = (code, message, status = 400) => ({ error: { status, code, message } });

export function validateRtCloudRequest(body, opts = {}) {
  const L = { ...RTC, ...opts };
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad("invalid_json", "corpo JSON non valido");
  const p = body.project;
  if (!p || typeof p !== "object" || !Array.isArray(p.levels) || !Array.isArray(p.walls)) return bad("invalid_project", "project: non è un progetto di Pianta Libera");
  let size = 0; try { size = JSON.stringify(p).length; } catch { return bad("invalid_project", "project: non serializzabile"); }
  if (size > L.maxProjectBytes) return bad("too_large", `project: al massimo ${Math.round(L.maxProjectBytes / 1048576)} MB`, 413);
  const c = body.camera;
  if (!c || !vec3(c.pos) || !vec3(c.target) || !isNum(c.fov) || c.fov < 5 || c.fov > 140) return bad("invalid_camera", "camera: servono pos, target e fov (5–140°)");
  const w = Math.round(body.w), h = Math.round(body.h), spp = Math.round(body.spp);
  if (!isNum(body.w) || !isNum(body.h) || w < L.minSide || h < L.minSide || Math.max(w, h) > L.maxSide || w * h > L.maxPixels) return bad("invalid_size", `w e h: da ${L.minSide} a ${L.maxSide} px, al massimo 4K`);
  if (!isNum(body.spp) || spp < 1 || spp > L.maxSpp) return bad("invalid_spp", `spp: da 1 a ${L.maxSpp}`);
  const o = body.options && typeof body.options === "object" ? body.options : {};
  const denoise = ["ai", "rapida", ""].includes(o.denoise) ? o.denoise : "ai";
  const ev = isNum(o.ev) ? Math.max(-4, Math.min(4, o.ev)) : 0;
  return { value: { project: p, camera: { pos: c.pos, target: c.target, fov: c.fov }, w, h, spp, options: { denoise, autoExpo: o.autoExpo !== false, ev }, consent: body.consent === true, turnstile: typeof body.turnstile === "string" ? body.turnstile.slice(0, 2048) : "" } };
}

// lavoro da mandare al servizio GPU: niente token anti-bot né consenso (già controllati dal Worker)
export const rtCloudJob = v => ({ project: v.project, camera: v.camera, w: v.w, h: v.h, spp: v.spp, options: v.options });

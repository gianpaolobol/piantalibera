// [Claude] Prove del BVH del ray tracing nel dispositivo (H-01) — 2026-12-18
// Il percorso dell'albero qui sotto è lo stesso dello shader (057-raytracing.js): se l'albero è giusto,
// ogni raggio trova lo stesso triangolo più vicino della ricerca a forza bruta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBVH } from "../shared/bvh.js";

function rng(seed){ return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function hitTri(p, i, o, d){
  const ax = p[i*9], ay = p[i*9+1], az = p[i*9+2];
  const e1 = [p[i*9+3]-ax, p[i*9+4]-ay, p[i*9+5]-az], e2 = [p[i*9+6]-ax, p[i*9+7]-ay, p[i*9+8]-az];
  const q = [d[1]*e2[2]-d[2]*e2[1], d[2]*e2[0]-d[0]*e2[2], d[0]*e2[1]-d[1]*e2[0]];
  const det = e1[0]*q[0]+e1[1]*q[1]+e1[2]*q[2]; if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1/det, s = [o[0]-ax, o[1]-ay, o[2]-az];
  const u = (s[0]*q[0]+s[1]*q[1]+s[2]*q[2])*inv; if (u < 0 || u > 1) return Infinity;
  const r = [s[1]*e1[2]-s[2]*e1[1], s[2]*e1[0]-s[0]*e1[2], s[0]*e1[1]-s[1]*e1[0]];
  const v = (d[0]*r[0]+d[1]*r[1]+d[2]*r[2])*inv; if (v < 0 || u + v > 1) return Infinity;
  const t = (e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2])*inv; return t > 1e-6 ? t : Infinity;
}
function boxT(N, k, o, inv){
  let t0 = 0, t1 = Infinity;
  for (let a = 0; a < 3; a++){
    let ta = (N[k*8+a] - o[a]) * inv[a], tb = (N[k*8+4+a] - o[a]) * inv[a];
    if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
  }
  return t0 <= t1 ? t0 : Infinity;
}
function traverse(bvh, p, o, d){
  const N = bvh.nodes, inv = d.map(x => 1 / (Math.abs(x) < 1e-12 ? 1e-12 : x));
  let best = Infinity, tri = -1; const st = [0]; let visits = 0;
  if (boxT(N, 0, o, inv) === Infinity) return {t: best, tri, visits};
  while (st.length){
    const k = st.pop(); visits++;
    const cnt = N[k*8+7];
    if (cnt > 0){
      for (let j = 0; j < cnt; j++){ const i = bvh.order[N[k*8+3] + j], t = hitTri(p, i, o, d); if (t < best){ best = t; tri = i; } }
      continue;
    }
    const l = k + 1, r = N[k*8+3], tl = boxT(N, l, o, inv), tr = boxT(N, r, o, inv);
    const near = tl <= tr ? l : r, far = tl <= tr ? r : l, tn = Math.min(tl, tr), tf = Math.max(tl, tr);
    if (tf < best) st.push(far);
    if (tn < best) st.push(near);
  }
  return {t: best, tri, visits};
}

test("il BVH trova lo stesso triangolo più vicino della forza bruta", () => {
  const R = rng(7), n = 3000, p = new Float32Array(n * 9);
  for (let i = 0; i < n; i++){ const c = [R()*20-10, R()*6, R()*20-10]; for (let v = 0; v < 3; v++) for (let a = 0; a < 3; a++) p[i*9+v*3+a] = c[a] + (R()-.5) * .8; }
  const bvh = buildBVH(p);
  // ogni triangolo compare una sola volta nelle foglie
  const seen = new Uint8Array(n); const N = bvh.nodes;
  for (let k = 0; k < N.length / 8; k++) if (N[k*8+7] > 0) for (let j = 0; j < N[k*8+7]; j++){ const i = bvh.order[N[k*8+3]+j]; assert.equal(seen[i], 0); seen[i] = 1; }
  assert.equal(seen.reduce((a, b) => a + b, 0), n);
  let totVisits = 0;
  for (let r = 0; r < 400; r++){
    const o = [R()*30-15, R()*10-2, R()*30-15], tgt = [R()*20-10, R()*6, R()*20-10];
    const d = tgt.map((x, a) => x - o[a]); const L = Math.hypot(...d); d.forEach((x, a) => d[a] = x / L);
    let bt = Infinity; for (let i = 0; i < n; i++) bt = Math.min(bt, hitTri(p, i, o, d));
    const h = traverse(bvh, p, o, d); totVisits += h.visits;
    assert.ok(bt === Infinity ? h.t === Infinity : Math.abs(h.t - bt) < 1e-4, `raggio ${r}: ${h.t} invece di ${bt}`);
  }
  // l'albero deve far visitare molto meno dei 3000 triangoli
  assert.ok(totVisits / 400 < 200, `nodi visitati in media: ${totVisits / 400}`);
});

test("BVH: casi limite (vuoto, un triangolo, triangoli coincidenti)", () => {
  assert.equal(buildBVH(new Float32Array(0)).nodes.length, 8);
  const one = buildBVH(new Float32Array([0,0,0, 1,0,0, 0,1,0]));
  assert.equal(one.nodes[7], 1);
  const same = new Float32Array(9 * 50); for (let i = 0; i < 50; i++) same.set([0,0,0, 1,0,0, 0,1,0], i * 9);
  const b = buildBVH(same); let leaves = 0, tot = 0;
  for (let k = 0; k < b.nodes.length / 8; k++) if (b.nodes[k*8+7] > 0){ leaves++; tot += b.nodes[k*8+7]; }
  assert.equal(tot, 50); assert.ok(leaves > 1);
  const h = traverse(b, same, [.2, .2, 5], [0, 0, -1]); assert.ok(Math.abs(h.t - 5) < 1e-6);
});

/* [Claude] H-14 — Motore WebGPU del render fotorealistico — 2026-12-18
   Stesso algoritmo di 057-raytracing.js (stesse scelte, stessi semi casuali) scritto in WGSL come shader di calcolo:
   l'immagine accumulata sta in un buffer della GPU e si aggiorna a riquadri di 256 px senza passare per la grafica.
   La scena (BVH, triangoli, materiali, luci, texture, cielo) è la stessa preparata da rtUpload(); il G-buffer, la
   riduzione del rumore, la rete AI e l'uscita restano in WebGL2: quando servono (vista, esposizione, rete AI, fine)
   l'immagine accumulata si copia nella texture RT.fb.a. Scelta del motore: Automatico (WebGPU se c'è), WebGPU, WebGL2. */

const RT_WGSL = `
struct U { invProj: mat4x4f, camWorld: mat4x4f, camPos: vec3f, sunCos: f32, sunDir: vec3f, envScale: f32,
  sunCol: vec3f, clampV: f32, bgCol: vec3f, frame: u32, res: vec2f, tileOff: vec2u, numLights: u32, hasEnv: u32, hasMaps: u32, maxB: u32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> bvh: array<vec4f>;
@group(0) @binding(2) var<storage, read> tri: array<vec4f>;
@group(0) @binding(3) var<storage, read> nrm: array<vec4f>;
@group(0) @binding(4) var<storage, read> uvb: array<vec4f>;
@group(0) @binding(5) var<storage, read> mat: array<vec4f>;
@group(0) @binding(6) var<storage, read> lights: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> acc: array<vec4f>;
@group(0) @binding(8) var maps: texture_2d_array<f32>;
@group(0) @binding(9) var env: texture_2d<f32>;
@group(0) @binding(10) var sMap: sampler;
@group(0) @binding(11) var sEnv: sampler;
const PI = 3.14159265359;
var<private> seed: u32;
fn rnd() -> f32 { seed = seed * 747796405u + 2891336453u; var w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; w = (w >> 22u) ^ w; return f32(w) / 4294967296.0; }
fn envAt(d: vec3f) -> vec3f {
  if (u.hasEnv == 0u) { return u.bgCol; }
  let x = atan2(d.z, d.x) * (0.5 / PI) + 0.5; let y = 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI;
  return textureSampleLevel(env, sEnv, vec2f(x, y), 0.0).rgb * u.envScale;
}
fn matUV(m: i32, t: i32, a: f32, b: f32) -> vec2f {
  let p = uvb[t * 2]; let q = uvb[t * 2 + 1];
  let uv = p.xy * (1.0 - a - b) + p.zw * a + q.xy * b;
  let t0 = mat[m * 5 + 3]; let t1 = mat[m * 5 + 4];
  return vec2f(t0.x * uv.x + t0.y * uv.y + t0.z, t0.w * uv.x + t1.x * uv.y + t1.y);
}
fn mapAt(m: i32, t: i32, a: f32, b: f32, layer: f32) -> vec4f { return textureSampleLevel(maps, sMap, matUV(m, t, a, b), i32(layer), 0.0); }
fn boxT(a: vec4f, b: vec4f, o: vec3f, inv: vec3f, tmax: f32) -> f32 {
  let t0 = (a.xyz - o) * inv; let t1 = (b.xyz - o) * inv; let lo = min(t0, t1); let hi = max(t0, t1);
  let tn = max(max(lo.x, lo.y), max(lo.z, 0.0)); let tf = min(min(hi.x, hi.y), hi.z);
  if (tn <= tf && tn < tmax) { return tn; } return -1.0;
}
struct Hit { t: f32, tri: i32, u: f32, v: f32 };
fn trace(o: vec3f, d: vec3f, tmax: f32, shadow: bool) -> Hit {
  var h = Hit(tmax, -1, 0.0, 0.0);
  let dd = select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); let inv = 1.0 / dd;
  var st: array<i32, 40>; var sp = 0; st[0] = 0; sp = 1;
  loop {
    if (sp <= 0) { break; }
    sp -= 1; let k = st[sp];
    let a = bvh[k * 2]; let b = bvh[k * 2 + 1];
    if (boxT(a, b, o, inv, h.t) < 0.0) { continue; }
    let cnt = i32(b.w);
    if (cnt > 0) {
      let f = i32(a.w);
      for (var j = 0; j < cnt; j++) {
        let i = f + j;
        let v0 = tri[i * 3]; let e1 = tri[i * 3 + 1].xyz; let e2 = tri[i * 3 + 2].xyz;
        let q = cross(d, e2); let det = dot(e1, q);
        if (abs(det) < 1e-12) { continue; }
        let id = 1.0 / det; let s = o - v0.xyz; let uu = dot(s, q) * id;
        if (uu < 0.0 || uu > 1.0) { continue; }
        let r = cross(s, e1); let vv = dot(d, r) * id;
        if (vv < 0.0 || uu + vv > 1.0) { continue; }
        let t = dot(e2, r) * id;
        if (t <= 1e-5 || t >= h.t) { continue; }
        let m = i32(v0.w); let m2 = mat[m * 5 + 2];
        if (m2.z > 0.0 && m2.y >= 0.0 && u.hasMaps == 1u && mapAt(m, i, uu, vv, m2.y).a < m2.z) { continue; }
        if (shadow) {
          if (m2.x > 0.5 || mat[m * 5 + 4].w > 0.5) { continue; }
          h.t = t; h.tri = i; return h;
        }
        h.t = t; h.tri = i; h.u = uu; h.v = vv;
      }
    } else {
      let l = k + 1; let r = i32(a.w);
      let tl = boxT(bvh[l * 2], bvh[l * 2 + 1], o, inv, h.t); let tr = boxT(bvh[r * 2], bvh[r * 2 + 1], o, inv, h.t);
      if (sp > 37) { continue; }
      if (tl >= 0.0 && tr >= 0.0) { if (tl < tr) { st[sp] = r; st[sp + 1] = l; } else { st[sp] = l; st[sp + 1] = r; } sp += 2; }
      else if (tl >= 0.0) { st[sp] = l; sp += 1; } else if (tr >= 0.0) { st[sp] = r; sp += 1; }
    }
  }
  return h;
}
struct Surf { p: vec3f, n: vec3f, ng: vec3f, base: vec3f, rough: f32, metal: f32, emis: vec3f, kind: f32, opac: f32 };
fn surf(o: vec3f, d: vec3f, h: Hit) -> Surf {
  var s: Surf; let i = h.tri;
  let v0 = tri[i * 3]; let e1 = tri[i * 3 + 1].xyz; let e2 = tri[i * 3 + 2].xyz; let m = i32(v0.w);
  s.p = o + d * h.t; s.ng = normalize(cross(e1, e2));
  let n0 = nrm[i * 3]; let n1 = nrm[i * 3 + 1]; let n2 = nrm[i * 3 + 2];
  let n = n0.xyz * (1.0 - h.u - h.v) + n1.xyz * h.u + n2.xyz * h.v;
  s.n = select(s.ng, normalize(n), dot(n, n) > 1e-8);
  if (dot(s.ng, d) > 0.0) { s.ng = -s.ng; }
  if (dot(s.n, s.ng) < 0.0) { s.n = -s.n; }
  let m0 = mat[m * 5]; let m1 = mat[m * 5 + 1]; let m2 = mat[m * 5 + 2]; let m4 = mat[m * 5 + 4];
  s.base = m0.rgb;
  if (m4.z > 0.5) { s.base *= vec3f(n0.w, n1.w, n2.w); }
  if (m2.y >= 0.0 && u.hasMaps == 1u) { s.base *= mapAt(m, i, h.u, h.v, m2.y).rgb; }
  s.rough = clamp(m0.a, 0.045, 1.0); s.metal = m1.a; s.emis = m1.rgb; s.kind = m2.x; s.opac = m2.w;
  return s;
}
struct Basis { t: vec3f, b: vec3f };
fn basis(n: vec3f) -> Basis {
  let sg = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (sg + n.z); let c = n.x * n.y * a;
  return Basis(vec3f(1.0 + sg * n.x * n.x * a, sg * c, -sg * n.x), vec3f(c, sg + n.y * n.y * a, -n.y));
}
fn F_s(f0: vec3f, c: f32) -> vec3f { return f0 + (1.0 - f0) * pow(1.0 - c, 5.0); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn G1(nx: f32, a: f32) -> f32 { let k = a * 0.5; return nx / (nx * (1.0 - k) + k); }
fn brdf(s: Surf, V: vec3f, L: vec3f) -> vec3f {
  let H = normalize(V + L); let nl = max(dot(s.n, L), 0.0); let nv = max(dot(s.n, V), 1e-4); let nh = max(dot(s.n, H), 0.0); let vh = max(dot(V, H), 0.0);
  let a = s.rough * s.rough; let a2 = a * a; let dn = nh * nh * (a2 - 1.0) + 1.0; let D = a2 / (PI * dn * dn);
  let f0 = mix(vec3f(0.04), s.base, s.metal); let F = F_s(f0, vh);
  let spec = D * G1(nv, a) * G1(nl, a) * F / max(4.0 * nl * nv, 1e-4);
  return (1.0 - F) * (1.0 - s.metal) * s.base / PI + spec;
}
fn lim(c: vec3f, ind: bool) -> vec3f { if (ind) { let l = lum(c); if (l > u.clampV) { return c * (u.clampV / l); } } return c; }
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let ip = gid.xy + u.tileOff; let W = u32(u.res.x); let H = u32(u.res.y);
  if (gid.x >= 256u || gid.y >= 256u || ip.x >= W || ip.y >= H) { return; }
  seed = ip.x * 1973u + ip.y * 9277u + u.frame * 26699u + 1u; _ = rnd(); _ = rnd();
  let jx = rnd(); let jy = rnd();
  let px = vec2f(ip) + vec2f(jx, jy);
  let ndc = px / u.res * 2.0 - 1.0; var cv = u.invProj * vec4f(ndc, 1.0, 1.0); cv = cv / cv.w;
  var o = u.camPos; var d = normalize((u.camWorld * vec4f(cv.xyz, 0.0)).xyz);
  var L = vec3f(0.0); var thr = vec3f(1.0); var ind = false;
  for (var b = 0u; b < 12u; b++) {
    if (b >= u.maxB) { break; }
    let h = trace(o, d, 1e20, false);
    if (h.tri < 0) { L += lim(thr * envAt(d), ind); break; }
    let s = surf(o, d, h);
    L += lim(thr * s.emis, ind);
    let eps = 1e-3 + 2e-5 * h.t;
    if (s.kind > 0.5) {
      let c = abs(dot(d, s.n)); let F = 0.04 + 0.96 * pow(1.0 - c, 5.0);
      if (rnd() < F) { d = reflect(d, s.ng); o = s.p + s.ng * eps; } else { thr *= mix(vec3f(1.0), s.base, s.opac); o = s.p + d * eps; }
      continue;
    }
    if (s.opac < 0.999 && rnd() > s.opac) { o = s.p + d * eps; continue; }
    let V = -d; let op = s.p + s.ng * eps;
    if (u.sunCol.r + u.sunCol.g + u.sunCol.b > 0.0) {
      let bs = basis(u.sunDir);
      let ct = mix(1.0, u.sunCos, rnd()); let st2 = sqrt(max(0.0, 1.0 - ct * ct)); let ph = 2.0 * PI * rnd();
      let Ls = normalize(u.sunDir * ct + (bs.t * cos(ph) + bs.b * sin(ph)) * st2);
      let nl = dot(s.n, Ls);
      if (nl > 0.0 && dot(s.ng, Ls) > 0.0 && trace(op, Ls, 1e20, true).tri < 0) { L += lim(thr * brdf(s, V, Ls) * nl * u.sunCol, ind); }
    }
    if (u.numLights > 0u) {
      let li = min(i32(rnd() * f32(u.numLights)), i32(u.numLights) - 1);
      let lp = lights[li * 2]; let lc = lights[li * 2 + 1];
      let jr = vec3f(rnd(), rnd(), rnd());
      let rr = lp.xyz + (jr - 0.5) * lp.w - s.p; let d2 = max(dot(rr, rr), 1e-4); let dl = sqrt(d2); let Ll = rr / dl;
      let nl = dot(s.n, Ll);
      if (nl > 0.0 && dot(s.ng, Ll) > 0.0 && trace(op, Ll, dl - 2e-3, true).tri < 0) { L += lim(thr * brdf(s, V, Ll) * nl * lc.rgb / d2 * f32(u.numLights), ind); }
    }
    let f0 = mix(vec3f(0.04), s.base, s.metal); let nv = max(dot(s.n, V), 1e-4); let Fv = F_s(f0, nv);
    let ws = lum(Fv); let wd = lum(s.base) * (1.0 - s.metal) * (1.0 - ws); let ps = clamp(ws / max(ws + wd, 1e-4), 0.06, 0.94);
    let bs = basis(s.n); var nd: vec3f;
    if (rnd() < ps) {
      let a = s.rough * s.rough; let u1 = rnd(); let u2 = rnd();
      let ct = sqrt((1.0 - u1) / (1.0 + (a * a - 1.0) * u1)); let stt = sqrt(1.0 - ct * ct); let ph = 2.0 * PI * u2;
      let Hh = normalize(bs.t * cos(ph) * stt + bs.b * sin(ph) * stt + s.n * ct);
      nd = reflect(-V, Hh);
      let nl = dot(s.n, nd); let nh = max(dot(s.n, Hh), 1e-4); let vh = max(dot(V, Hh), 1e-4);
      if (nl <= 0.0) { break; }
      thr *= F_s(f0, vh) * G1(nv, a) * G1(nl, a) * vh / (nv * nh) / ps;
      ind = true;
    } else {
      let r = sqrt(rnd()); let ph = 2.0 * PI * rnd();
      nd = normalize(bs.t * r * cos(ph) + bs.b * r * sin(ph) + s.n * sqrt(max(0.0, 1.0 - r * r)));
      thr *= s.base * (1.0 - s.metal) * (1.0 - Fv) / (1.0 - ps);
      ind = true;
    }
    if (dot(nd, s.ng) <= 0.0) { break; }
    d = nd; o = op;
    if (b >= 2u) { let q = clamp(1.0 - max(thr.r, max(thr.g, thr.b)), 0.05, 0.95); if (rnd() < q) { break; } thr /= 1.0 - q; }
  }
  let lv = lum(L); if (!(lv >= 0.0 && lv < 1e20)) { L = vec3f(0.0); }
  let idx = ip.y * W + ip.x; let prev = acc[idx];
  acc[idx] = vec4f(mix(prev.rgb, L, 1.0 / f32(u.frame + 1u)), 1.0);
}`;

const RT_GPU = {adapter:null, dev:null, tried:false, err:"", pipe:null, bufs:{}, tex:{}, bg:null, ub:null, rb:null};
// dispositivo WebGPU (una volta); null se il browser o la scheda non lo offrono
async function rtGpuInit(){
  if (RT_GPU.dev || RT_GPU.tried) return RT_GPU.dev;
  RT_GPU.tried = true;
  try {
    if (!navigator.gpu) throw new Error("WebGPU non disponibile");
    const ad = await navigator.gpu.requestAdapter({powerPreference:"high-performance"}); if (!ad) throw new Error("nessuna scheda WebGPU");
    const lim = ad.limits, need = n => Math.min(n, lim.maxStorageBufferBindingSize);
    const dev = await ad.requestDevice({requiredLimits:{maxStorageBufferBindingSize:need(1 << 30), maxBufferSize:Math.min(1 << 30, lim.maxBufferSize), maxStorageBuffersPerShaderStage:Math.min(8, lim.maxStorageBuffersPerShaderStage)}});
    dev.lost.then(i => { RT_GPU.dev = null; RT_GPU.err = "WebGPU perso: " + (i.message || i.reason); if (RT.gpu){ RT.gpu = false; RT.run = false; rtStatus(); } });
    const mod = dev.createShaderModule({code:RT_WGSL});
    const info = await mod.getCompilationInfo?.(); const errs = info?.messages?.filter(m => m.type === "error") || [];
    if (errs.length) throw new Error("WGSL: " + errs.map(m => `${m.lineNum}:${m.message}`).join("; "));
    RT_GPU.pipe = await dev.createComputePipelineAsync({layout:"auto", compute:{module:mod, entryPoint:"main"}});
    RT_GPU.adapter = ad; RT_GPU.dev = dev; RT_GPU.name = ad.info?.description || ad.info?.vendor || "";
  } catch(e){ RT_GPU.err = e.message || String(e); console.warn("WebGPU:", RT_GPU.err); }
  return RT_GPU.dev;
}
function rtGpuFree(){ for (const b of Object.values(RT_GPU.bufs)) b?.destroy?.(); for (const t of Object.values(RT_GPU.tex)) t?.destroy?.(); RT_GPU.bufs = {}; RT_GPU.tex = {}; RT_GPU.bg = null; }
// stessa scena di rtUpload (RT.data), stessa camera di rtPrepare
function rtGpuPrepare(w, h){
  const dev = RT_GPU.dev, D = RT.data; rtGpuFree();
  const sb = (arr, name) => { const a = arr.length ? arr : new Float32Array(4), b = dev.createBuffer({size:Math.max(16, a.byteLength), usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST}); dev.queue.writeBuffer(b, 0, a); return RT_GPU.bufs[name] = b; };
  sb(D.bvh, "bvh"); sb(D.tri, "tri"); sb(D.nr, "nrm"); sb(D.uv, "uv"); sb(D.mats, "mat"); sb(D.lights.length ? D.lights : new Float32Array(8), "lights");
  RT_GPU.bufs.acc = dev.createBuffer({size:w * h * 16, usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST});
  RT_GPU.bufs.rb = dev.createBuffer({size:w * h * 16, usage:GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST});
  const L = Math.max(1, D.layers.length), S = D.S;
  const mt = RT_GPU.tex.maps = dev.createTexture({size:[S, S, L], format:"rgba8unorm-srgb", usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST});
  D.layers.forEach((px, i) => dev.queue.writeTexture({texture:mt, origin:[0, 0, i]}, px, {bytesPerRow:S * 4, rowsPerImage:S}, [S, S, 1]));
  if (!D.layers.length) dev.queue.writeTexture({texture:mt}, new Uint8Array(S * S * 4).fill(255), {bytesPerRow:S * 4, rowsPerImage:S}, [S, S, 1]);
  const E = D.env, et = RT_GPU.tex.env = dev.createTexture({size:[E ? E.w : 1, E ? E.h : 1], format:"rgba16float", usage:GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST});
  if (E){ const half = E.data instanceof Uint16Array ? E.data : Uint16Array.from(E.data, v => THREE.DataUtils.toHalfFloat(v)); dev.queue.writeTexture({texture:et}, half, {bytesPerRow:E.w * 8, rowsPerImage:E.h}, [E.w, E.h]); }
  else dev.queue.writeTexture({texture:et}, new Uint16Array(4), {bytesPerRow:8}, [1, 1]);
  RT_GPU.ub = dev.createBuffer({size:224, usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
  const sMap = dev.createSampler({magFilter:"linear", minFilter:"linear", addressModeU:"repeat", addressModeV:"repeat"});
  const sEnv = dev.createSampler({magFilter:"linear", minFilter:"linear", addressModeU:"repeat", addressModeV:"clamp-to-edge"});
  const B = RT_GPU.bufs, ent = (i, r) => ({binding:i, resource:r});
  RT_GPU.bg = dev.createBindGroup({layout:RT_GPU.pipe.getBindGroupLayout(0), entries:[ent(0, {buffer:RT_GPU.ub}), ent(1, {buffer:B.bvh}), ent(2, {buffer:B.tri}), ent(3, {buffer:B.nrm}), ent(4, {buffer:B.uv}),
    ent(5, {buffer:B.mat}), ent(6, {buffer:B.lights}), ent(7, {buffer:B.acc}), ent(8, mt.createView({dimension:"2d-array"})), ent(9, et.createView()), ent(10, sMap), ent(11, sEnv)]});
  // valori costanti dell'immagine (camera, sole, cielo)
  const ab = RT_GPU.ua = new ArrayBuffer(224), f = new Float32Array(ab), ui = new Uint32Array(ab), c = RT.cam;
  f.set(c.invProj, 0); f.set(c.world, 16); f.set(c.pos, 32); f[35] = Math.cos(THREE.MathUtils.degToRad(.5)); f.set(RT.sunDir, 36); f[39] = 1;
  f.set(RT.sunCol, 40); f[43] = 4; f.set(RT.bgCol, 44); f[48] = w; f[49] = h; ui[52] = RT.numLights; ui[53] = RT.hasEnv; ui[54] = RT.hasMaps; ui[55] = RT.maxB;
  RT_GPU.w = w; RT_GPU.h = h;
}
// una parte di passata: quanti riquadri stanno in ~28 ms; true quando tutti i pixel hanno un campione in più
async function rtGpuStep(){
  const dev = RT_GPU.dev, tot = RT.ntx * RT.nty, t = performance.now(), ui = new Uint32Array(RT_GPU.ua);
  let k = 0;
  while (k < RT.tiles && RT.tile < tot){
    const tx = RT.tile % RT.ntx, ty = Math.floor(RT.tile / RT.ntx);
    ui[50] = tx * 256; ui[51] = ty * 256; ui[47] = RT.spp;
    dev.queue.writeBuffer(RT_GPU.ub, 0, RT_GPU.ua);
    const enc = dev.createCommandEncoder(), pass = enc.beginComputePass();
    pass.setPipeline(RT_GPU.pipe); pass.setBindGroup(0, RT_GPU.bg); pass.dispatchWorkgroups(32, 32); pass.end();
    dev.queue.submit([enc.finish()]); RT.tile++; k++;
  }
  await dev.queue.onSubmittedWorkDone();
  const ms = performance.now() - t; RT.tiles = clamp(Math.round(RT.tiles * (ms > 1 ? 28 / ms : 2)), 1, tot);
  if (RT.tile >= tot){ RT.tile = 0; RT.spp++; RT.sampleMs = (performance.now() - RT.t0) / RT.spp; RT.gpuDirty = true; return true; }
  return false;
}
// immagine accumulata → texture WebGL2 (RT.fb.a), per vista, esposizione e rete AI
async function rtGpuToGL(){
  if (!RT.gpu || !RT.gpuDirty) return;
  const dev = RT_GPU.dev, rb = RT_GPU.bufs.rb, w = RT_GPU.w, h = RT_GPU.h, gl = RT.gl;
  const enc = dev.createCommandEncoder(); enc.copyBufferToBuffer(RT_GPU.bufs.acc, 0, rb, 0, w * h * 16); dev.queue.submit([enc.finish()]);
  await rb.mapAsync(GPUMapMode.READ);
  const px = new Float32Array(rb.getMappedRange().slice(0)); rb.unmap();
  gl.bindTexture(gl.TEXTURE_2D, RT.fb.a.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, px);
  RT.gpuDirty = false;
}

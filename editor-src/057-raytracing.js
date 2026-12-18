/* [Claude] H-01 — Render fotorealistico nel dispositivo (ray tracing progressivo) — 2026-12-18
   docs/obiettivo-homestyler.md. Calcola la luce in modo fisico (rimbalzi, ombre morbide, riflessi, vetri)
   sulla scheda grafica dell'utente, con un contesto WebGL2 suo, separato dalla vista 3D:
   - nessuna immagine esce dal dispositivo, nessuna quota, nessuna filigrana;
   - stessa camera e stessa geometria della vista (la scena si legge da modelGroup);
   - campioni che si sommano finché si vuole, riduzione del rumore guidata da normali, profondità e colore.
   Il BVH arriva da shared/bvh.js (buildBVH). Interfaccia: pannello Esporta → «Render fotorealistico». */

const RT_TW = 2048; // larghezza delle texture di dati (deve coincidere con TW nello shader)
const RT = {gl:null, cv:null, prog:{}, tex:{}, fb:{}, scene:null, run:false, spp:0, target:256, w:0, h:0, t0:0, tiles:1,
  tile:0, ntx:0, nty:0, engine:"auto", gpu:false, expo:1, autoExpo:true, ev:0, denoise:"ai", lastShow:0, onDone:null, maxB:6, half:false, err:""};

/* ---------- shader ---------- */
const RT_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
const int TW = ${RT_TW}; const float PI = 3.14159265359;
vec4 fe(sampler2D t, int i){ return texelFetch(t, ivec2(i % TW, i / TW), 0); }
`;
const RT_FS_VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const RT_COMMON = RT_HEAD + `
uniform sampler2D uBVH, uTri, uNrm, uUV, uMat, uLights, uEnv;
uniform sampler2DArray uMaps;
uniform int uNumLights, uHasEnv, uHasMaps;
uniform vec3 uSunDir, uSunCol, uBgCol; uniform float uSunCos, uEnvScale;
uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos; uniform vec2 uRes;
struct Hit { float t; int tri; float u; float v; };
uint seed;
float rnd(){ seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; w = (w >> 22u) ^ w; return float(w) / 4294967296.; }
vec3 envAt(vec3 d){
  if (uHasEnv == 0) return uBgCol;
  float u = atan(d.z, d.x) * (.5 / PI) + .5, v = .5 - asin(clamp(d.y, -1., 1.)) / PI;
  return texture(uEnv, vec2(u, v)).rgb * uEnvScale;
}
vec2 matUV(int m, int tri, float u, float v){
  vec4 a = fe(uUV, tri * 2), b = fe(uUV, tri * 2 + 1);
  vec2 uv = a.xy * (1. - u - v) + a.zw * u + b.xy * v;
  vec4 t0 = fe(uMat, m * 5 + 3), t1 = fe(uMat, m * 5 + 4);
  return vec2(t0.x * uv.x + t0.y * uv.y + t0.z, t0.w * uv.x + t1.x * uv.y + t1.y);
}
vec4 mapAt(int m, int tri, float u, float v, float layer){
  return texture(uMaps, vec3(matUV(m, tri, u, v), layer));
}
bool boxHit(vec4 a, vec4 b, vec3 o, vec3 inv, float tmax, out float tn){
  vec3 t0 = (a.xyz - o) * inv, t1 = (b.xyz - o) * inv, lo = min(t0, t1), hi = max(t0, t1);
  tn = max(max(lo.x, lo.y), max(lo.z, 0.)); float tf = min(min(hi.x, hi.y), hi.z);
  return tn <= tf && tn < tmax;
}
// shadow: primo ostacolo; vetri e oggetti che contengono la luce non fanno ombra
Hit trace(vec3 o, vec3 d, float tmax, bool shadow){
  Hit h; h.t = tmax; h.tri = -1; h.u = 0.; h.v = 0.;
  vec3 dd = mix(d, vec3(1e-9), lessThan(abs(d), vec3(1e-9))), inv = 1. / dd;
  int st[40]; int sp = 0; float tn, tl, tr;
  st[sp++] = 0;
  while (sp > 0){
    int k = st[--sp];
    vec4 a = fe(uBVH, k * 2), b = fe(uBVH, k * 2 + 1);
    if (!boxHit(a, b, o, inv, h.t, tn)) continue;
    int cnt = int(b.w);
    if (cnt > 0){
      int f = int(a.w);
      for (int j = 0; j < cnt; j++){
        int i = f + j;
        vec4 v0 = fe(uTri, i * 3); vec3 e1 = fe(uTri, i * 3 + 1).xyz, e2 = fe(uTri, i * 3 + 2).xyz;
        vec3 q = cross(d, e2); float det = dot(e1, q);
        if (abs(det) < 1e-12) continue;
        float id = 1. / det; vec3 s = o - v0.xyz; float u = dot(s, q) * id;
        if (u < 0. || u > 1.) continue;
        vec3 r = cross(s, e1); float v = dot(d, r) * id;
        if (v < 0. || u + v > 1.) continue;
        float t = dot(e2, r) * id;
        if (t <= 1e-5 || t >= h.t) continue;
        int m = int(v0.w); vec4 m2 = fe(uMat, m * 5 + 2);
        if (m2.z > 0. && m2.y >= 0. && uHasMaps == 1 && mapAt(m, i, u, v, m2.y).a < m2.z) continue; // foglie: buchi della texture
        if (shadow){
          if (m2.x > .5 || fe(uMat, m * 5 + 4).w > .5) continue;
          h.t = t; h.tri = i; return h;
        }
        h.t = t; h.tri = i; h.u = u; h.v = v;
      }
    } else {
      int l = k + 1, r = int(a.w);
      bool hl = boxHit(fe(uBVH, l * 2), fe(uBVH, l * 2 + 1), o, inv, h.t, tl);
      bool hr = boxHit(fe(uBVH, r * 2), fe(uBVH, r * 2 + 1), o, inv, h.t, tr);
      if (sp > 37) continue;
      if (hl && hr){ if (tl < tr){ st[sp++] = r; st[sp++] = l; } else { st[sp++] = l; st[sp++] = r; } }
      else if (hl) st[sp++] = l; else if (hr) st[sp++] = r;
    }
  }
  return h;
}
struct Surf { vec3 p; vec3 n; vec3 ng; vec3 base; float rough; float metal; vec3 emis; float kind; float opac; };
Surf surf(vec3 o, vec3 d, Hit h){
  Surf s; int i = h.tri;
  vec4 v0 = fe(uTri, i * 3); vec3 e1 = fe(uTri, i * 3 + 1).xyz, e2 = fe(uTri, i * 3 + 2).xyz;
  int m = int(v0.w);
  s.p = o + d * h.t;
  s.ng = normalize(cross(e1, e2));
  vec4 n0 = fe(uNrm, i * 3), n1 = fe(uNrm, i * 3 + 1), n2 = fe(uNrm, i * 3 + 2);
  vec3 n = n0.xyz * (1. - h.u - h.v) + n1.xyz * h.u + n2.xyz * h.v;
  s.n = dot(n, n) > 1e-8 ? normalize(n) : s.ng;
  if (dot(s.ng, d) > 0.) s.ng = -s.ng;
  if (dot(s.n, s.ng) < 0.) s.n = -s.n;
  vec4 m0 = fe(uMat, m * 5), m1 = fe(uMat, m * 5 + 1), m2 = fe(uMat, m * 5 + 2), m4 = fe(uMat, m * 5 + 4);
  s.base = m0.rgb;
  if (m4.z > .5) s.base *= vec3(n0.w, n1.w, n2.w);
  if (m2.y >= 0. && uHasMaps == 1) s.base *= mapAt(m, i, h.u, h.v, m2.y).rgb;
  s.rough = clamp(m0.a, .045, 1.); s.metal = m1.a; s.emis = m1.rgb; s.kind = m2.x; s.opac = m2.w;
  return s;
}
void basis(vec3 n, out vec3 t, out vec3 b){
  float sg = n.z >= 0. ? 1. : -1., a = -1. / (sg + n.z), c = n.x * n.y * a;
  t = vec3(1. + sg * n.x * n.x * a, sg * c, -sg * n.x); b = vec3(c, sg + n.y * n.y * a, -n.y);
}
vec3 F_s(vec3 f0, float c){ return f0 + (1. - f0) * pow(1. - c, 5.); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
float G1(float nx, float a){ float k = a * .5; return nx / (nx * (1. - k) + k); }
vec3 brdf(Surf s, vec3 V, vec3 L){
  vec3 H = normalize(V + L); float nl = max(dot(s.n, L), 0.), nv = max(dot(s.n, V), 1e-4), nh = max(dot(s.n, H), 0.), vh = max(dot(V, H), 0.);
  float a = s.rough * s.rough, a2 = a * a, dn = nh * nh * (a2 - 1.) + 1., D = a2 / (PI * dn * dn);
  vec3 f0 = mix(vec3(.04), s.base, s.metal), F = F_s(f0, vh);
  vec3 spec = D * G1(nv, a) * G1(nl, a) * F / max(4. * nl * nv, 1e-4);
  return (1. - F) * (1. - s.metal) * s.base / PI + spec;
}
vec3 camRay(vec2 px, out vec3 o){
  vec2 ndc = px / uRes * 2. - 1.;
  vec4 v = uInvProj * vec4(ndc, 1., 1.); v /= v.w;
  o = uCamPos; return normalize((uCamWorld * vec4(v.xyz, 0.)).xyz);
}
`;
const RT_PT = RT_COMMON + `
uniform sampler2D uPrev; uniform int uFrame, uMaxB; uniform float uClamp;
out vec4 outC;
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy);
  seed = uint(ip.x) * 1973u + uint(ip.y) * 9277u + uint(uFrame) * 26699u + 1u; rnd(); rnd();
  vec3 o, d = camRay(gl_FragCoord.xy - .5 + vec2(rnd(), rnd()), o);
  vec3 L = vec3(0.), thr = vec3(1.); bool indirect = false;
  // la luce arrivata dopo il primo rimbalzo si limita (niente «lucciole»); quella diretta resta esatta
  #define ADD(c) { vec3 c_ = (c); if (indirect){ float l_ = lum(c_); if (l_ > uClamp) c_ *= uClamp / l_; } L += c_; }
  for (int b = 0; b < 12; b++){
    if (b >= uMaxB) break;
    Hit h = trace(o, d, 1e20, false);
    if (h.tri < 0){ ADD(thr * envAt(d)); break; }
    Surf s = surf(o, d, h);
    ADD(thr * s.emis);
    float eps = 1e-3 + 2e-5 * h.t;
    if (s.kind > .5){ // vetro sottile: riflette secondo Fresnel, altrimenti passa colorato
      float c = abs(dot(d, s.n)), F = .04 + .96 * pow(1. - c, 5.);
      if (rnd() < F){ d = reflect(d, s.ng); o = s.p + s.ng * eps; } else { thr *= mix(vec3(1.), s.base, s.opac); o = s.p + d * eps; }
      continue;
    }
    if (s.opac < .999 && rnd() > s.opac){ o = s.p + d * eps; continue; }
    vec3 V = -d, op = s.p + s.ng * eps;
    // sole (luce diretta, disco di 0,5°: ombre morbide)
    if (uSunCol.r + uSunCol.g + uSunCol.b > 0.){
      vec3 t, bb; basis(uSunDir, t, bb);
      float ct = mix(1., uSunCos, rnd()), st2 = sqrt(max(0., 1. - ct * ct)), ph = 2. * PI * rnd();
      vec3 Ls = normalize(uSunDir * ct + (t * cos(ph) + bb * sin(ph)) * st2);
      float nl = dot(s.n, Ls);
      if (nl > 0. && dot(s.ng, Ls) > 0. && trace(op, Ls, 1e20, true).tri < 0) ADD(thr * brdf(s, V, Ls) * nl * uSunCol);
    }
    // una luce artificiale a caso, pesata sul numero di luci
    if (uNumLights > 0){
      int li = min(int(rnd() * float(uNumLights)), uNumLights - 1);
      vec4 lp = fe(uLights, li * 2), lc = fe(uLights, li * 2 + 1);
      vec3 rr = lp.xyz + (vec3(rnd(), rnd(), rnd()) - .5) * lp.w - s.p; float d2 = max(dot(rr, rr), 1e-4), dl = sqrt(d2); vec3 Ll = rr / dl;
      float nl = dot(s.n, Ll);
      if (nl > 0. && dot(s.ng, Ll) > 0. && trace(op, Ll, dl - 2e-3, true).tri < 0) ADD(thr * brdf(s, V, Ll) * nl * lc.rgb / d2 * float(uNumLights));
    }
    // prossimo rimbalzo: lobo speculare (GGX) o diffuso
    vec3 f0 = mix(vec3(.04), s.base, s.metal); float nv = max(dot(s.n, V), 1e-4); vec3 Fv = F_s(f0, nv);
    float ws = lum(Fv), wd = lum(s.base) * (1. - s.metal) * (1. - ws), ps = clamp(ws / max(ws + wd, 1e-4), .06, .94);
    vec3 t, bb; basis(s.n, t, bb); vec3 nd;
    if (rnd() < ps){
      float a = s.rough * s.rough, u1 = rnd(), u2 = rnd();
      float ct = sqrt((1. - u1) / (1. + (a * a - 1.) * u1)), stt = sqrt(1. - ct * ct), ph = 2. * PI * u2;
      vec3 H = normalize(t * cos(ph) * stt + bb * sin(ph) * stt + s.n * ct);
      nd = reflect(-V, H);
      float nl = dot(s.n, nd), nh = max(dot(s.n, H), 1e-4), vh = max(dot(V, H), 1e-4);
      if (nl <= 0.) break;
      thr *= F_s(f0, vh) * G1(nv, a) * G1(nl, a) * vh / (nv * nh) / ps;
      indirect = true;
    } else {
      float r = sqrt(rnd()), ph = 2. * PI * rnd();
      nd = normalize(t * r * cos(ph) + bb * r * sin(ph) + s.n * sqrt(max(0., 1. - r * r)));
      thr *= s.base * (1. - s.metal) * (1. - Fv) / (1. - ps);
      indirect = true;
    }
    if (dot(nd, s.ng) <= 0.) break;
    d = nd; o = op;
    if (b >= 2){ float q = clamp(1. - max(thr.r, max(thr.g, thr.b)), .05, .95); if (rnd() < q) break; thr /= 1. - q; }
  }
  if (any(isnan(L)) || any(isinf(L))) L = vec3(0.);
  vec4 prev = texelFetch(uPrev, ip, 0);
  outC = vec4(mix(prev.rgb, L, 1. / float(uFrame + 1)), 1.);
}`;
// G-buffer per la riduzione del rumore: colore della superficie, profondità, normale (primo urto, oltre i vetri)
const RT_GB = RT_COMMON + `
layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oN;
void main(){
  vec3 o, d = camRay(gl_FragCoord.xy, o); float tot = 0.;
  oA = vec4(1., 1., 1., 1e7); oN = vec4(0.);
  for (int k = 0; k < 4; k++){
    Hit h = trace(o, d, 1e20, false);
    if (h.tri < 0) return;
    Surf s = surf(o, d, h); tot += h.t;
    if (s.kind > .5){ o = s.p + d * 1e-3; continue; }
    oA = vec4(max(s.base, vec3(.02)), tot); oN = vec4(s.n, 1.); return;
  }
}`;
// à-trous con pesi su normale, profondità e luminanza (sulla luce «senza colore» della superficie)
const RT_DN = RT_HEAD + `
uniform sampler2D uCol, uA, uN; uniform int uStep, uDemod; uniform float uLs;
out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(uCol, 0);
  vec4 a0 = texelFetch(uA, p, 0), n0 = texelFetch(uN, p, 0);
  vec3 c0 = texelFetch(uCol, p, 0).rgb; if (uDemod == 1) c0 /= a0.rgb;
  if (n0.w < .5){ o = vec4(c0, 1.); return; }
  float l0 = dot(c0, vec3(.2126, .7152, .0722));
  if (uDemod == 1){ // pixel isolato molto più chiaro dei vicini («lucciola»): prende la media dei vicini
    vec3 m = vec3(0.); float k = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ if (x == 0 && y == 0) continue;
      ivec2 q = clamp(p + ivec2(x, y), ivec2(0), sz - 1); vec4 aq = texelFetch(uA, q, 0); m += texelFetch(uCol, q, 0).rgb / aq.rgb; k += 1.; }
    m /= k; float lm = dot(m, vec3(.2126, .7152, .0722));
    if (l0 > 2.5 * lm + .05){ c0 = m; l0 = lm; }
  }
  const float h[5] = float[5](.0625, .25, .375, .25, .0625);
  vec3 sum = vec3(0.); float ws = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){
    ivec2 q = clamp(p + ivec2(x, y) * uStep, ivec2(0), sz - 1);
    vec4 aq = texelFetch(uA, q, 0), nq = texelFetch(uN, q, 0);
    if (nq.w < .5) continue;
    vec3 cq = texelFetch(uCol, q, 0).rgb; if (uDemod == 1) cq /= aq.rgb;
    float lq = dot(cq, vec3(.2126, .7152, .0722));
    if (uDemod == 1 && lq > 2.5 * l0 + .3){ cq *= (2.5 * l0 + .3) / lq; lq = 2.5 * l0 + .3; }
    float wn = pow(max(dot(n0.xyz, nq.xyz), 0.), 32.);
    float wz = exp(-abs(a0.w - aq.w) / (.02 * a0.w * float(uStep) + 1e-3));
    float rl = abs(l0 - lq) / (l0 + lq + 1e-3), wl = exp(-rl * rl / (uLs * uLs));
    float w = h[x + 2] * h[y + 2] * wn * wz * wl;
    sum += cq * w; ws += w;
  }
  o = vec4(ws > 0. ? sum / ws : c0, 1.);
}`;
// uscita: esposizione, ACES come la vista 3D (three r147), sRGB
const RT_OUT = RT_HEAD + `
uniform sampler2D uCol, uA; uniform int uMod; uniform float uExpo;
out vec4 o;
vec3 aces(vec3 c){
  c *= uExpo / .6;
  const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
  const mat3 O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  c = I * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .4329510) + .238081; c = O * (a / b);
  return clamp(c, 0., 1.);
}
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  ivec2 sz = textureSize(uCol, 0), p = clamp(ivec2(gl_FragCoord.xy), ivec2(0), sz - 1);
  vec3 c = texelFetch(uCol, p, 0).rgb; if (uMod == 1) c *= texelFetch(uA, p, 0).rgb;
  o = vec4(srgb(aces(c)), 1.);
}`;
// luminanza media (logaritmica) su una griglia 64×64, per l'esposizione automatica
const RT_LUM = RT_HEAD + `
uniform sampler2D uCol; out vec4 o;
void main(){ ivec2 sz = textureSize(uCol, 0); vec2 cell = vec2(sz) / 64.; float s = 0.;
  // media su 8×8 punti del blocco prima del logaritmo: il rumore dei pochi campioni non falsa la misura
  for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++){ ivec2 q = ivec2((floor(gl_FragCoord.xy) + (vec2(x, y) + .5) / 8.) * cell);
    s += dot(texelFetch(uCol, clamp(q, ivec2(0), sz - 1), 0).rgb, vec3(.2126, .7152, .0722)); }
  o = vec4(log(s / 64. + 1e-4), 0., 0., 1.); }`;

/* ---------- WebGL2 ---------- */
function rtInit(){
  if (RT.gl) return RT.gl;
  const cv = document.createElement("canvas"); cv.width = cv.height = 4;
  const gl = cv.getContext("webgl2", {preserveDrawingBuffer:true, antialias:false, alpha:false, powerPreference:"high-performance"});
  if (!gl) throw new Error("questo browser non offre WebGL2");
  if (!gl.getExtension("EXT_color_buffer_float")){
    if (!gl.getExtension("EXT_color_buffer_half_float")) throw new Error("la scheda grafica non può scrivere immagini in virgola mobile");
    RT.half = true;
  }
  RT.floatLinear = !!gl.getExtension("OES_texture_float_linear");
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); RT.run = false; RT.err = "contesto grafico perso"; rtStatus(); });
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(s)); return s; };
  const vs = sh(gl.VERTEX_SHADER, RT_FS_VERT);
  for (const [k, src] of Object.entries({pt:RT_PT, gb:RT_GB, dn:RT_DN, out:RT_OUT, lum:RT_LUM})){
    const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("programma " + k + ": " + gl.getProgramInfoLog(p));
    p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++){ const nm = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ""); p.u[nm] = gl.getUniformLocation(p, nm); }
    RT.prog[k] = p;
  }
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  RT.gl = gl; RT.cv = cv; return gl;
}
function rtDataTex(data, texels){
  const gl = RT.gl, rows = Math.max(1, Math.ceil(texels / RT_TW)), buf = new Float32Array(RT_TW * rows * 4); buf.set(data.subarray(0, Math.min(data.length, buf.length)));
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, RT_TW, rows, 0, gl.RGBA, gl.FLOAT, buf);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return t;
}
function rtTarget(w, h, fmt){
  const gl = RT.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const half = RT.half || fmt === "half";
  gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA32F, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return {t, f, w, h};
}
function rtFree(){
  const gl = RT.gl; if (!gl) return;
  for (const t of Object.values(RT.tex)) if (t) gl.deleteTexture(t);
  for (const x of Object.values(RT.fb)) if (x){ gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
  RT.tex = {}; RT.fb = {};
}

/* ---------- scena: triangoli, materiali, luci, cielo ---------- */
function rtCollect(){
  modelGroup.updateMatrixWorld(true);
  const pos = [], nrm = [], uvs = [], col = [], mid = [], mats = [], mKey = new Map(), layers = [], lKey = new Map(), lights = [];
  const noShadowRoots = new Set();
  modelGroup.traverseVisible(o => { if (o.isPointLight && o.intensity > 0) noShadowRoots.add(o.parent); });
  const inLamp = o => { for (let x = o; x && x !== modelGroup; x = x.parent) if (noShadowRoots.has(x)) return true; return false; };
  const layerOf = tex => {
    const img = tex?.image; if (!img || !(img.width || img.videoWidth)) return -1;
    if (lKey.has(tex.uuid)) return lKey.get(tex.uuid);
    if (layers.length >= 160) return -1;
    lKey.set(tex.uuid, layers.length); layers.push(tex); return layers.length - 1;
  };
  const matIdx = (m, noSh, vcol) => {
    const k = m.uuid + (noSh ? "|n" : "") + (vcol ? "|c" : "");
    if (mKey.has(k)) return mKey.get(k);
    const c = m.color || new THREE.Color(1, 1, 1), e = m.emissive ? m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1) : new THREE.Color(0, 0, 0);
    const glass = !!(m.transparent && m.opacity < .9 && !m.map);
    const map = m.map && !glass ? m.map : null; let L = -1, mt = [1, 0, 0, 0, 1, 0];
    if (map){ L = layerOf(map); map.updateMatrix(); const q = map.matrix.elements; mt = [q[0], q[3], q[6], q[1], q[4], q[7]]; }
    const op = glass ? m.opacity : (m.transparent ? m.opacity : 1);
    mats.push(c.r, c.g, c.b, m.roughness ?? 1,  e.r, e.g, e.b, m.metalness ?? 0,  glass ? 1 : 0, L, m.alphaTest || 0, op,
      mt[0], mt[1], mt[2], mt[3],  mt[4], mt[5], vcol ? 1 : 0, noSh ? 1 : 0);
    mKey.set(k, mats.length / 20 - 1); return mats.length / 20 - 1;
  };
  const M = new THREE.Matrix4(), IM = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  modelGroup.traverseVisible(o => {
    if (o.isPointLight && o.intensity > 0){ const p = o.getWorldPosition(new THREE.Vector3());
      // stessa scala della vista 3D (luci «legacy» di three r147): irradianza = π · intensità / d²
      lights.push(p.x, p.y, p.z, .06, o.color.r * o.intensity * Math.PI, o.color.g * o.intensity * Math.PI, o.color.b * o.intensity * Math.PI, 0); return; }
    if (!o.isMesh || o.userData.rtSkip) return;
    const g = o.geometry, pa = g?.attributes?.position; if (!pa) return;
    const na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color, ix = g.index;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const groups = g.groups.length && Array.isArray(o.material) ? g.groups : [{start:0, count:ix ? ix.count : pa.count, materialIndex:0}];
    const noSh = inLamp(o), inst = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < inst; k++){
      M.copy(o.matrixWorld); if (o.isInstancedMesh){ o.getMatrixAt(k, IM); M.multiply(IM); }
      N3.getNormalMatrix(M);
      for (const gr of groups){
        const m = ms[gr.materialIndex] || ms[0];
        if (!m || m.visible === false || m.isShadowMaterial || m.colorWrite === false || m.opacity === 0 || m.isLineBasicMaterial || m.isPointsMaterial) continue;
        const vcol = !!(m.vertexColors && ca), mi = matIdx(m, noSh, vcol);
        const end = Math.min(gr.start + gr.count, ix ? ix.count : pa.count);
        for (let j = gr.start; j + 2 < end; j += 3){
          let cr = 0, cg = 0, cb = 0;
          for (let q = 0; q < 3; q++){
            const vi = ix ? ix.getX(j + q) : j + q;
            v.fromBufferAttribute(pa, vi).applyMatrix4(M); pos.push(v.x, v.y, v.z);
            if (na){ n.fromBufferAttribute(na, vi).applyMatrix3(N3).normalize(); nrm.push(n.x, n.y, n.z); } else nrm.push(0, 0, 0);
            if (ua) uvs.push(ua.getX(vi), ua.getY(vi)); else uvs.push(0, 0);
            if (vcol){ cr += ca.getX(vi); cg += ca.getY(vi); cb += ca.getZ(vi); }
          }
          col.push(vcol ? [cr / 3, cg / 3, cb / 3] : null); mid.push(mi);
        }
      }
    }
  });
  return {pos:new Float32Array(pos), nrm, uvs, col, mid, mats:new Float32Array(mats.length ? mats : new Array(20).fill(0)), layers, lights:new Float32Array(lights)};
}
function rtUpload(sc){
  const gl = RT.gl, n = sc.mid.length, bvh = buildBVH(sc.pos), o = bvh.order;
  const tri = new Float32Array(n * 12), nr = new Float32Array(n * 12), uv = new Float32Array(n * 8);
  for (let k = 0; k < n; k++){
    const i = o[k], p = sc.pos;
    for (let a = 0; a < 3; a++){
      tri[k*12 + a] = p[i*9 + a]; tri[k*12 + 4 + a] = p[i*9 + 3 + a] - p[i*9 + a]; tri[k*12 + 8 + a] = p[i*9 + 6 + a] - p[i*9 + a];
      for (let q = 0; q < 3; q++) nr[k*12 + q*4 + a] = sc.nrm[i*9 + q*3 + a];
    }
    tri[k*12 + 3] = sc.mid[i];
    const c = sc.col[i] || [1, 1, 1]; nr[k*12 + 3] = c[0]; nr[k*12 + 7] = c[1]; nr[k*12 + 11] = c[2];
    uv.set([sc.uvs[i*6], sc.uvs[i*6+1], sc.uvs[i*6+2], sc.uvs[i*6+3], sc.uvs[i*6+4], sc.uvs[i*6+5], 0, 0], k * 8);
  }
  rtFree();
  RT.tex.bvh = rtDataTex(bvh.nodes, bvh.nodes.length / 4); RT.tex.tri = rtDataTex(tri, n * 3); RT.tex.nrm = rtDataTex(nr, n * 3);
  RT.tex.uv = rtDataTex(uv, n * 2); RT.tex.mat = rtDataTex(sc.mats, sc.mats.length / 4);
  RT.tex.lights = rtDataTex(sc.lights.length ? sc.lights : new Float32Array(8), Math.max(2, sc.lights.length / 4));
  // texture dei materiali in un'unica pila (sRGB → lineare nell'hardware)
  const L = sc.layers.length, S = L > 48 ? 256 : 512, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.SRGB8_ALPHA8, S, S, Math.max(1, L));
  const c2 = document.createElement("canvas"); c2.width = c2.height = S; const g2 = c2.getContext("2d", {willReadFrequently:true});
  const layerPx = [];
  sc.layers.forEach((tx, i) => {
    let px;
    try { g2.save(); g2.clearRect(0, 0, S, S); if (tx.flipY !== false){ g2.translate(0, S); g2.scale(1, -1); } g2.drawImage(tx.image, 0, 0, S, S); g2.restore(); px = g2.getImageData(0, 0, S, S).data; }
    catch(e){ px = new Uint8Array(S * S * 4).fill(255); }
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); layerPx.push(px);
  });
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  RT.tex.maps = t;
  // cielo: lo stesso HDRI della vista (dati a mezza precisione di RGBELoader), oppure il colore di fondo
  const bg = scene.background; RT.hasEnv = 0; RT.bgCol = [.86, .89, .92]; RT.envData = null;
  if (bg?.isColor) RT.bgCol = [bg.r, bg.g, bg.b];
  else if (bg?.isDataTexture && bg.image?.data){
    const im = bg.image, et = gl.createTexture(), f32 = im.data instanceof Float32Array; gl.bindTexture(gl.TEXTURE_2D, et);
    gl.texImage2D(gl.TEXTURE_2D, 0, f32 ? gl.RGBA32F : gl.RGBA16F, im.width, im.height, 0, gl.RGBA, f32 ? gl.FLOAT : gl.HALF_FLOAT, im.data);
    const flt = !f32 || RT.floatLinear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    RT.tex.env = et; RT.hasEnv = 1; RT.envData = {w:im.width, h:im.height, data:im.data};
  }
  if (!RT.tex.env){ RT.tex.env = rtDataTex(new Float32Array(4), 1); }
  RT.hasMaps = L ? 1 : 0;
  // sole: direzione e forza della luce della vista
  const sd = sun.position.clone().sub(sun.target.position).normalize(), si = sun.visible && P.sun.el > -1 ? sun.intensity * Math.PI : 0;
  RT.sunDir = [sd.x, sd.y, sd.z]; RT.sunCol = [sun.color.r * si, sun.color.g * si, sun.color.b * si];
  RT.numLights = sc.lights.length / 8;
  RT.data = {bvh:bvh.nodes, tri, nr, uv, mats:sc.mats, lights:sc.lights, layers:layerPx, S, env:RT.envData}; // per il motore WebGPU (058-webgpu.js)
  return {tris:n, nodes:bvh.nodes.length / 8, lights:RT.numLights, maps:L};
}
function rtBind(p){
  const gl = RT.gl, u = p.u; let unit = 0;
  const tex = (name, t, kind = gl.TEXTURE_2D) => { if (u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); gl.uniform1i(u[name], unit++); };
  tex("uBVH", RT.tex.bvh); tex("uTri", RT.tex.tri); tex("uNrm", RT.tex.nrm); tex("uUV", RT.tex.uv); tex("uMat", RT.tex.mat);
  tex("uLights", RT.tex.lights); tex("uEnv", RT.tex.env); tex("uMaps", RT.tex.maps, gl.TEXTURE_2D_ARRAY);
  const c = RT.cam;
  if (u.uNumLights) gl.uniform1i(u.uNumLights, RT.numLights);
  if (u.uHasEnv) gl.uniform1i(u.uHasEnv, RT.hasEnv);
  if (u.uHasMaps) gl.uniform1i(u.uHasMaps, RT.hasMaps);
  if (u.uSunDir) gl.uniform3fv(u.uSunDir, RT.sunDir);
  if (u.uSunCol) gl.uniform3fv(u.uSunCol, RT.sunCol);
  if (u.uBgCol) gl.uniform3fv(u.uBgCol, RT.bgCol);
  if (u.uSunCos) gl.uniform1f(u.uSunCos, Math.cos(THREE.MathUtils.degToRad(.5)));
  if (u.uEnvScale) gl.uniform1f(u.uEnvScale, 1);
  if (u.uInvProj) gl.uniformMatrix4fv(u.uInvProj, false, c.invProj);
  if (u.uCamWorld) gl.uniformMatrix4fv(u.uCamWorld, false, c.world);
  if (u.uCamPos) gl.uniform3fv(u.uCamPos, c.pos);
  if (u.uRes) gl.uniform2f(u.uRes, RT.w, RT.h);
  return unit;
}

/* ---------- ciclo progressivo ---------- */
// prepara scena, camera e immagini; w×h è la risoluzione dell'immagine finale
function rtPrepare(w, h){
  const gl = rtInit();
  const sc = rtCollect(); if (!sc.mid.length) throw new Error("la scena è vuota");
  const info = rtUpload(sc);
  const cam = camera.clone(); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  RT.cam = {invProj:cam.projectionMatrixInverse.elements, world:cam.matrixWorld.elements, pos:cam.position.toArray()};
  RT.w = w; RT.h = h; RT.cv.width = w; RT.cv.height = h;
  RT.fb.a = rtTarget(w, h); RT.fb.b = rtTarget(w, h); RT.fb.ga = rtTarget(w, h); RT.fb.gn = rtTarget(w, h, "half");
  RT.fb.d1 = rtTarget(w, h); RT.fb.d2 = rtTarget(w, h); RT.fb.lum = rtTarget(64, 64); RT.fb.ai = null;
  for (const k of ["a", "b"]){ gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb[k].f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  // G-buffer (due uscite insieme)
  const gf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, gf);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.fb.ga.t, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, RT.fb.gn.t, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.useProgram(RT.prog.gb); rtBind(RT.prog.gb); gl.viewport(0, 0, w, h);
  RT.ntx = Math.ceil(w / 256); RT.nty = Math.ceil(h / 256);
  gl.enable(gl.SCISSOR_TEST);
  for (let ty = 0; ty < RT.nty; ty++) for (let tx = 0; tx < RT.ntx; tx++){ gl.scissor(tx * 256, ty * 256, 256, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.disable(gl.SCISSOR_TEST); gl.deleteFramebuffer(gf);
  RT.gpu = false; RT.gpuDirty = false;
  if (RT.engine !== "webgl" && RT_GPU.dev && !RT.half){ try { rtGpuPrepare(w, h); RT.gpu = true; } catch(e){ console.warn(e); RT_GPU.err = e.message || String(e); } }
  RT.spp = 0; RT.tile = 0; RT.tiles = 1; RT.aiSpp = 0; RT.t0 = performance.now(); RT.expo = S.exposure ?? 1; RT.err = ""; RT.sampleMs = 0;
  return {...info, engine:RT.gpu ? "WebGPU" : "WebGL2"};
}
function rtSync(){ const gl = RT.gl, px = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb.b.f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); }
function rtStep(){
  const gl = RT.gl, p = RT.prog.pt, tot = RT.ntx * RT.nty;
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb.b.f); gl.viewport(0, 0, RT.w, RT.h);
  gl.useProgram(p); const unit = rtBind(p);
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, RT.fb.a.t); gl.uniform1i(p.u.uPrev, unit);
  gl.uniform1i(p.u.uFrame, RT.spp); gl.uniform1i(p.u.uMaxB, RT.maxB); gl.uniform1f(p.u.uClamp, 4);
  const t = performance.now(); let k = 0;
  gl.enable(gl.SCISSOR_TEST);
  while (k < RT.tiles && RT.tile < tot){ const tx = RT.tile % RT.ntx, ty = Math.floor(RT.tile / RT.ntx); gl.scissor(tx * 256, ty * 256, 256, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); RT.tile++; k++; }
  gl.disable(gl.SCISSOR_TEST);
  rtSync(); const ms = performance.now() - t;
  RT.tiles = clamp(Math.round(RT.tiles * (ms > 1 ? 28 / ms : 2)), 1, tot);
  if (RT.tile >= tot){ // passata completa: un campione in più per ogni pixel
    RT.tile = 0; RT.spp++; const x = RT.fb.a; RT.fb.a = RT.fb.b; RT.fb.b = x;
    RT.sampleMs = (performance.now() - RT.t0) / RT.spp;
    if (RT.autoExpo && rtIsExpoStep(RT.spp)) rtAutoExpo();
    return true;
  }
  return false;
}
const rtIsAiStep = n => n >= 4 && (n & (n - 1)) === 0 && Math.log2(n) % 2 === 0; // 4, 16, 64, 256…
const rtIsExpoStep = n => n === 1 || n === 4 || n === 16;
async function rtAnyStep(){ return RT.gpu ? rtGpuStep() : rtStep(); }
function rtAutoExpoRead(){
  const gl = RT.gl, p = RT.prog.lum; gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb.lum.f); gl.viewport(0, 0, 64, 64); gl.useProgram(p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.fb.a.t); gl.uniform1i(p.u.uCol, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const px = new Float32Array(64 * 64 * 4); gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.FLOAT, px);
  let s = 0; for (let i = 0; i < 4096; i++) s += px[i * 4];
  RT.logAvg = s / 4096;
  return RT.logAvg;
}
// la luminanza media logaritmica va sul grigio medio, come un esposimetro
function rtAutoExpo(){ RT.expo = clamp(.3 / Math.exp(rtAutoExpoRead()), .03, 30); }
// riduzione del rumore + uscita sulla tela
function rtShow(){
  const gl = RT.gl; if (!gl || !RT.spp) return;
  // in modalità AI si mostra l'ultimo risultato della rete; prima del primo, il filtro rapido
  if (RT.denoise === "ai" && RT.aiSpp && RT.fb.ai) return rtShowTex(RT.fb.ai.t, 0);
  if (RT.preview && RT.spp < 4) return; // resta l'anteprima finché l'immagine piena non è più pulita
  let src = RT.fb.a.t, mod = 0;
  if (RT.denoise){
    const it = RT.spp < 8 ? 5 : RT.spp < 64 ? 4 : RT.spp < 512 ? 3 : 2, ls = clamp(1.4 / Math.sqrt(RT.spp), .08, 1), p = RT.prog.dn; gl.useProgram(p); gl.viewport(0, 0, RT.w, RT.h);
    let dst = RT.fb.d1, alt = RT.fb.d2;
    for (let i = 0; i < it; i++){
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(p.u.uCol, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.fb.ga.t); gl.uniform1i(p.u.uA, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RT.fb.gn.t); gl.uniform1i(p.u.uN, 2);
      gl.uniform1i(p.u.uStep, 1 << i); gl.uniform1i(p.u.uDemod, i === 0 ? 1 : 0); gl.uniform1f(p.u.uLs, ls);
      gl.drawArrays(gl.TRIANGLES, 0, 3); src = dst.t; [dst, alt] = [alt, dst];
    }
    mod = 1;
  }
  rtShowTex(src, mod);
}
function rtShowTex(src, mod){
  const gl = RT.gl, p = RT.prog.out; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, RT.w, RT.h); gl.useProgram(p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(p.u.uCol, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.fb.ga.t); gl.uniform1i(p.u.uA, 1);
  gl.uniform1i(p.u.uMod, mod); gl.uniform1f(p.u.uExpo, (RT.autoExpo ? RT.expo : (S.exposure ?? 1)) * Math.pow(2, RT.ev));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  RT.lastShow = performance.now();
  const vc = $("#rtView"); if (vc){ if (vc.width !== RT.w || vc.height !== RT.h){ vc.width = RT.w; vc.height = RT.h; } vc.getContext("2d").drawImage(RT.cv, 0, 0); }
  RT.preview = false;
}
async function rtLoop(){
  if (!RT.run) return;
  let full = false;
  const show = () => RT.spp <= 4 || performance.now() - RT.lastShow > 700 || RT.spp >= RT.target;
  try {
    full = await rtAnyStep();
    // WebGPU: l'immagine passa in WebGL2 solo quando serve (vista, esposizione, rete AI, fine)
    if (full && RT.gpu && (show() || rtIsExpoStep(RT.spp) || (RT.denoise === "ai" && rtIsAiStep(RT.spp)))){ await rtGpuToGL(); if (RT.autoExpo && rtIsExpoStep(RT.spp)) rtAutoExpo(); }
  } catch(e){
    console.error(e);
    // WebGPU in difficoltà su questo dispositivo: si riparte da capo con WebGL2 (la scena è già pronta)
    if (RT.gpu){ RT.gpu = false; RT_GPU.err = e.message || String(e); rtRestartGL(); requestAnimationFrame(rtLoop); rtStatus(); return; }
    RT.run = false; RT.err = e.message || String(e); rtStatus(); return; }
  if (!RT.run) return;
  if (full && show()) rtShow();
  if (full && RT.denoise === "ai" && RT.spp < RT.target && rtIsAiStep(RT.spp)) rtAIDenoise().catch(() => {});
  rtStatus();
  if (RT.spp >= RT.target){ RT.run = false; await rtGpuToGL(); rtShow(); rtStatus(); const f = RT.onDone; RT.onDone = null;
    const fin = () => { rtShow(); rtStatus(); if (f) f(); };
    if (RT.denoise === "ai") rtAIDenoise().then(fin, fin); else fin();
    return; }
  requestAnimationFrame(rtLoop);
}
function rtRestartGL(){
  const gl = RT.gl; for (const k of ["a", "b"]){ gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb[k].f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  RT.spp = 0; RT.tile = 0; RT.tiles = 1; RT.aiSpp = 0; RT.t0 = performance.now(); if (RT.info) RT.info.engine = "WebGL2 (WebGPU non riuscito)";
}
function rtSize(opts = {}){
  const vw = c3d.width || 1280, vh = c3d.height || 720, long = opts.longSide || Math.max(vw, vh), k = long / Math.max(vw, vh);
  return [opts.w || Math.max(16, Math.round(vw * k)), opts.h || Math.max(16, Math.round(vh * k))];
}
// uso anche da codice (prove, coda): risolve con la tela finale
function rtRender(opts = {}){
  return new Promise((res, rej) => {
    try {
      const [w, h] = rtSize(opts);
      RT.target = opts.spp || RT.target; RT.maxB = opts.bounces || RT.maxB;
      if (opts.denoise != null) RT.denoise = opts.denoise === true ? "rapida" : opts.denoise;
      const go = async () => { if (RT.engine !== "webgl") await rtGpuInit(); RT.info = rtPrepare(w, h); RT.preview = !!RT.previewDone; RT.run = true; RT.onDone = () => res(RT.cv); requestAnimationFrame(rtLoop); };
      RT.previewDone = false;
      if (opts.engine) RT.engine = opts.engine;
      const start = () => go().catch(e => { RT.run = false; RT.err = e.message || String(e); rtStatus(); rej(e); });
      if (opts.preview !== false && w * h > 400000) (RT.engine !== "webgl" ? rtGpuInit() : Promise.resolve()).then(() => rtPreview(w, h)).then(start, start); else start();
    } catch(e){ RT.run = false; RT.err = e.message || String(e); rtStatus(); rej(e); }
  });
}
/* H-13 — anteprima rapida: la stessa scena a circa 0,25 megapixel, 4 campioni, ripulita (rete AI o filtro
   rapido) e mostrata ingrandita in pochi secondi; poi parte l'immagine piena, che la sostituisce quando è più pulita. */
async function rtPreview(w, h){
  const k = Math.sqrt(250000 / (w * h)), pw = Math.max(64, Math.round(w * k)), ph = Math.max(40, Math.round(h * k));
  RT.info = rtPrepare(pw, ph); RT.target4 = RT.target; RT.stage = "anteprima"; rtStatus();
  while (RT.spp < 4){ await rtAnyStep(); await new Promise(r => requestAnimationFrame(r)); }
  await rtGpuToGL();
  if (RT.denoise === "ai"){ try { await rtAIDenoise(); } catch(e){} }
  const vc = $("#rtView");
  if (RT.denoise === "ai" && RT.aiSpp) rtShowTex(RT.fb.ai.t, 0); else { const d = RT.denoise; RT.denoise = d || "rapida"; rtShow(); RT.denoise = d; }
  if (vc){ vc.width = w; vc.height = h; const g = vc.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(RT.cv, 0, 0, w, h); }
  RT.previewDone = true; RT.stage = "";
}

/* ---------- H-13 — riduzione del rumore con AI ----------
   Rete U-Net di Intel Open Image Denoise (Apache 2.0) in ONNX (scripts/esporta-denoise.py, 1,3 MB), su colore,
   albedo e normali del primo urto; eseguita a riquadri di 512 px con 32 px di margine (memoria limitata anche in 4K),
   in WebGPU se c'è, altrimenti WebAssembly. Il risultato va in una texture e passa per la stessa uscita (ACES, sRGB). */
const RT_AI_URL = "denoise/oidn-rt-hdr-calb-cnrm-small.onnx";
const RT_AI = {ses:null, busy:null, err:""};
async function rtAISession(){
  if (RT_AI.ses) return RT_AI.ses;
  const ort = await import(F3_ORT + "ort.webgpu.min.mjs"); ort.env.wasm.wasmPaths = F3_ORT;
  const buf = new Uint8Array(await (await fetch(await assetURL(RT_AI_URL))).arrayBuffer());
  const eps = navigator.gpu ? ["webgpu", "wasm"] : ["wasm"];
  try { RT_AI.ses = await ort.InferenceSession.create(buf, {executionProviders:eps}); } catch(e){ RT_AI.ses = await ort.InferenceSession.create(buf, {executionProviders:["wasm"]}); }
  RT_AI.ses.ort = ort; return RT_AI.ses;
}
function rtAIDenoise(){
  if (RT_AI.busy) return RT_AI.busy;
  RT_AI.busy = (async () => {
    const spp = RT.spp, W = RT.w, H = RT.h, gl = RT.gl, t0 = performance.now();
    try {
      const ses = await rtAISession(), ort = ses.ort;
      if (!RT.fb.ai || RT.fb.ai.w !== W || RT.fb.ai.h !== H){ if (RT.fb.ai){ gl.deleteTexture(RT.fb.ai.t); gl.deleteFramebuffer(RT.fb.ai.f); } RT.fb.ai = rtTarget(W, H); }
      // esposizione come OIDN: 0,18 / media geometrica della luminanza
      rtAutoExpoRead(); const ex = .18 / Math.exp(RT.logAvg || 0);
      const src = RT.fb.a, T = 512, M = 32;
      for (let y0 = 0; y0 < H; y0 += T) for (let x0 = 0; x0 < W; x0 += T){
        const ax = Math.max(0, x0 - M), ay = Math.max(0, y0 - M), bx = Math.min(W, x0 + T + M), by = Math.min(H, y0 + T + M);
        const w = bx - ax, h = by - ay, pw = Math.ceil(w / 16) * 16, ph = Math.ceil(h / 16) * 16, n = pw * ph;
        const rd = f => { const a = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(ax, ay, w, h, gl.RGBA, gl.FLOAT, a); return a; };
        const c = rd(src.f), al = rd(RT.fb.ga.f), nr = rd(RT.fb.gn.f);
        const C = new Float32Array(3 * n), A = new Float32Array(3 * n), N = new Float32Array(3 * n);
        for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++){
          const q = (Math.min(j, h - 1) * w + Math.min(i, w - 1)) * 4, o = j * pw + i, bg = nr[q + 3] < .5;
          for (let ch = 0; ch < 3; ch++){ C[ch * n + o] = c[q + ch]; A[ch * n + o] = bg ? 1 : al[q + ch]; N[ch * n + o] = bg ? 0 : nr[q + ch]; }
        }
        const out = (await ses.run({color:new ort.Tensor("float32", C, [1, 3, ph, pw]), albedo:new ort.Tensor("float32", A, [1, 3, ph, pw]),
          normal:new ort.Tensor("float32", N, [1, 3, ph, pw]), exposure:new ort.Tensor("float32", new Float32Array([ex]), [1])})).denoised.data;
        // solo il centro del riquadro (i margini servono al contesto)
        const cx = x0 - ax, cy = y0 - ay, cw = Math.min(T, W - x0), chh = Math.min(T, H - y0), px = new Float32Array(cw * chh * 4);
        for (let j = 0; j < chh; j++) for (let i = 0; i < cw; i++){ const o = (j + cy) * pw + (i + cx), d = (j * cw + i) * 4;
          for (let ch = 0; ch < 3; ch++) px[d + ch] = out[ch * n + o]; px[d + 3] = 1; }
        gl.bindTexture(gl.TEXTURE_2D, RT.fb.ai.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, cw, chh, gl.RGBA, gl.FLOAT, px);
        if (RT.w !== W || RT.h !== H) return; // nel frattempo è cambiata l'immagine
      }
      RT.aiSpp = spp; RT_AI.err = ""; RT_AI.ms = performance.now() - t0; rtShow(); rtStatus();
    } catch(e){ console.warn(e); RT_AI.err = e.message || String(e); if (RT.denoise === "ai") RT.denoise = "rapida"; rtShow(); rtStatus(); }
    finally { RT_AI.busy = null; }
  })();
  return RT_AI.busy;
}

/* ---------- interfaccia ---------- */
const RT_RES = [["view", "Come la vista"], ["1920", "Full HD (1920 px)"], ["2560", "2K (2560 px)"], ["3840", "4K (3840 px)"]];
const RT_Q = [[64, "Bozza (64 campioni)"], [256, "Buona (256)"], [1024, "Ottima (1024)"], [4096, "Massima (4096)"]];
function rtExportHTML(){
  return `<div class="exp"><header><h4>Render fotorealistico nel dispositivo</h4><span class="tag">ray tracing · senza quota · senza filigrana</span></header>
    <p class="note">Calcola luce, ombre morbide, riflessi e vetri come una fotografia, sulla scheda grafica di questo dispositivo: l'immagine non viene inviata a nessuno. Stessa camera e stessa geometria della vista 3D.</p>
    <div class="btns"><button class="btn primary" id="rtOpen">Render fotorealistico…</button></div></div>`;
}
function rtFmtTime(ms){ const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function rtStatus(){
  const el = $("#rtStat"); if (!el) return;
  if (RT.err){ el.textContent = "Errore: " + RT.err; el.classList.add("err"); return; }
  el.classList.remove("err");
  if (RT.stage === "anteprima"){ el.textContent = "Anteprima rapida…"; return; }
  if (!RT.spp && !RT.run){ el.textContent = "Pronto. Scegli risoluzione e qualità, poi Avvia."; return; }
  const el2 = performance.now() - RT.t0, left = RT.sampleMs * Math.max(0, RT.target - RT.spp);
  el.textContent = `${RT.spp} / ${RT.target} campioni · ${RT.w}×${RT.h} · ${rtFmtTime(el2)}${RT.run && RT.spp ? ` · mancano circa ${rtFmtTime(left)}` : RT.run ? " · primo campione…" : " · fermo"}` +
    (RT.info ? ` · ${RT.info.engine} · ${RT.info.tris.toLocaleString("it-IT")} triangoli, ${RT.info.lights} luci` : "") +
    (RT.engine === "webgpu" && RT.info && !RT.gpu ? ` · WebGPU non disponibile (${RT_GPU.err || "?"}): uso WebGL2` : "") +
    (RT.denoise === "ai" ? (RT_AI.busy ? " · rete AI al lavoro…" : RT.aiSpp ? ` · ripulita con la rete AI a ${RT.aiSpp} campioni` : "") : "") + (RT_AI.err ? " · rete AI non disponibile: filtro rapido" : "");
  const slow = RT.run && RT.spp >= 2 && left > 90000 && RT_CLOUD.cfg?.enabled, hint = $("#rtCloud");
  if (hint){ hint.classList.toggle("primary", !!slow); hint.title = slow ? `Su questo dispositivo mancano circa ${rtFmtTime(left)}: nel cloud si calcola su una scheda grafica dedicata` : ""; }
  const go = $("#rtGo"); if (go) go.textContent = RT.run ? "In corso…" : RT.spp && RT.spp < RT.target ? "Continua" : "Avvia";
  const sv = $("#rtSave"); if (sv) sv.disabled = !RT.spp;
}
function rtOpenBox(){
  if (NO_WEBGL){ toast("Il render fotorealistico richiede la grafica 3D (WebGL2), non disponibile su questo dispositivo", true); return; }
  $("#rtBox")?.remove();
  const d = document.createElement("div"); d.id = "rtBox"; d.className = "help pano"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Render fotorealistico");
  const opt = (list, cur) => list.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${t}</option>`).join("");
  d.innerHTML = `<div class="pano-in"><header><h3>Render fotorealistico</h3><span class="note" id="rtStat"></span><button class="btn" id="rtClose" aria-label="Chiudi">✕</button></header>
    <div class="rt-bar">
      <label>Risoluzione <select id="rtRes" class="inp">${opt(RT_RES, RT.res || "1920")}</select></label>
      <label>Qualità <select id="rtQ" class="inp">${opt(RT_Q, RT.target)}</select></label>
      <label>Esposizione <select id="rtExpo" class="inp"><option value="auto" ${RT.autoExpo ? "selected" : ""}>Automatica</option><option value="vista" ${RT.autoExpo ? "" : "selected"}>Come la vista</option></select></label>
      <label>Correzione <input type="range" id="rtEv" min="-2" max="2" step=".25" value="${RT.ev}" aria-label="Correzione dell'esposizione in stop"></label>
      <label>Motore <select id="rtEng" class="inp">${opt([["auto", "Automatico"], ["webgpu", "WebGPU"], ["webgl", "WebGL2"]], RT.engine || "auto")}</select></label>
      <label>Rumore <select id="rtDn" class="inp">${opt([["ai", "Rete AI (consigliata)"], ["rapida", "Filtro rapido"], ["", "Nessuna riduzione"]], RT.denoise || "")}</select></label>
      <span class="sp"></span>
      <button class="btn primary" id="rtGo">Avvia</button><button class="btn" id="rtStop">Ferma</button><button class="btn" id="rtCloud" hidden>Calcola nel cloud…</button><button class="btn" id="rtSave" disabled>Scarica PNG</button>
    </div>
    <div id="rtCloudBox" class="rt-cloud" hidden></div>
    <canvas id="rtView" class="rt-view"></canvas>
    <p class="note">Calcolato su questo dispositivo: nessuna immagine viene inviata, nessuna quota, nessuna filigrana. Più campioni = meno granulosità; si può fermare e riprendere. Luce del sole, cielo e lampade sono quelli della vista 3D.</p></div>`;
  document.body.appendChild(d);
  rtStatus(); if (RT.spp && RT.cv) rtShow();
  rtCloudConfig().then(c => { const b = $("#rtCloud"); if (b) b.hidden = !c?.enabled; });
  d.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "rtRes") RT.res = t.value;
    if (t.id === "rtEng") RT.engine = t.value;
    if (t.id === "rtQ") RT.target = +t.value;
    if (t.id === "rtExpo") RT.autoExpo = t.value === "auto";
    if (t.id === "rtDn"){ RT.denoise = t.value; if (t.value === "ai" && RT.spp && !RT.run) rtAIDenoise(); }
    if (t.id === "rtEv") RT.ev = +t.value;
    if (["rtExpo", "rtDn", "rtEv"].includes(t.id) && !RT.preview) rtShow();
    rtStatus();
  });
  d.addEventListener("input", e => { if (e.target.id === "rtEv"){ RT.ev = +e.target.value; rtShow(); } });
  d.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "rtClose"){ RT.run = false; d.remove(); return; }
    if (b.id === "rtStop"){ RT.run = false; await rtGpuToGL(); rtShow(); rtStatus(); return; }
    if (b.id === "rtGo"){
      if (RT.run) return;
      if (RT.cloud) RT.cloud.shown = false;
      if (RT.spp && RT.spp < RT.target && RT.prepKey === rtKey()){ RT.run = true; RT.t0 = performance.now() - RT.sampleMs * RT.spp; requestAnimationFrame(rtLoop); rtStatus(); return; }
      if (RT.cloud) RT.cloud.shown = false;
      busy("Preparo la scena per il ray tracing…"); await sleep(30);
      try { const res = RT.res || "1920"; RT.prepKey = rtKey(); rtRender(res === "view" ? {} : {longSide:+res}).catch(() => {}); }
      finally { busy(""); }
      return;
    }
    if (b.id === "rtCloud"){ rtCloudPanel(); return; }
    if (b.id === "rtCloudGo"){ rtCloudRun(); return; }
    if (b.id === "rtSave" && RT.cloud?.blob && RT.cloud.shown){ await saveFile(`${slug()}-fotorealistico-cloud-${RT.cloud.w}x${RT.cloud.h}.png`, RT.cloud.blob); return; }
    if (b.id === "rtSave"){ if (RT.denoise === "ai" && RT.aiSpp !== RT.spp && !RT.run){ busy("Ripulisco con la rete AI…"); await rtAIDenoise(); busy(""); } rtShow(); await saveFile(`${slug()}-fotorealistico-${RT.w}x${RT.h}.png`, new Blob([await canvasBytes(RT.cv)])); }
  });
}
// cambia se cambiano scena, camera o risoluzione: allora non si può «continuare»
function rtKey(){ return [JSON.stringify(camState()), RT.res, RT.engine, P.sun.az, P.sun.el, JSON.stringify(P.sky || {}), P.walls.length, P.objects.length, (P.openings || []).length].join("|"); }
document.addEventListener("click", e => { if (e.target.closest("#rtOpen")) rtOpenBox(); });

/* ---------- H-15 — render nel cloud con lo stesso motore ----------
   Per i dispositivi lenti: il progetto va al servizio GPU di Pianta Libera (server/rt-cloud/), che apre questo stesso
   editor e chiama rtRender() con la stessa camera e le stesse impostazioni. Consenso esplicito, quota giornaliera,
   verifica anti-bot per i visitatori; l'immagine torna qui e si scarica come quella calcolata sul dispositivo. */
const RT_CLOUD = {cfg:null, siteKey:null, owner:false, ts:"", tsWidget:null, busy:false};
async function rtCloudConfig(){
  if (RT_CLOUD.cfg) return RT_CLOUD.cfg;
  try { const r = await fetch("api/config", {headers:{Accept:"application/json", ...ownerHeaders()}}); if (!r.ok) return null; const d = await r.json();
    RT_CLOUD.siteKey = d.turnstile_site_key || null; RT_CLOUD.owner = !!d.quota?.owner; return RT_CLOUD.cfg = d.rt_cloud || {enabled:false}; }
  catch(e){ return null; }
}
function rtCloudPanel(){
  const box = $("#rtCloudBox"), c = RT_CLOUD.cfg; if (!box || !c) return;
  if (!box.hidden){ box.hidden = true; return; }
  const [w, h] = rtSize(RT.res && RT.res !== "view" ? {longSide:+RT.res} : {});
  box.innerHTML = `<p class="note">${esc(c.privacy || "")} ${c.per_ip_daily != null ? `Render nel cloud disponibili ogni giorno: ${c.per_ip_daily}.` : ""} Immagine: ${w}×${h}, ${RT.target} campioni.</p>
    <label class="chk"><input type="checkbox" id="rtCloudOk"> Acconsento all'invio del progetto al server di calcolo</label>
    ${RT_CLOUD.siteKey && !RT_CLOUD.owner ? `<div id="rtTs" class="ts"></div>` : ""}
    <div class="btns"><button class="btn primary" id="rtCloudGo">Calcola nel cloud</button></div>`;
  box.hidden = false;
  if (RT_CLOUD.siteKey && !RT_CLOUD.owner) loadTurnstile().then(() => { const el = $("#rtTs"); if (!el || el.childElementCount) return;
    RT_CLOUD.ts = ""; RT_CLOUD.tsWidget = window.turnstile.render(el, {sitekey:RT_CLOUD.siteKey, language:"it", callback:t => { RT_CLOUD.ts = t; }, "expired-callback":() => { RT_CLOUD.ts = ""; }}); }).catch(() => {});
}
async function rtCloudRun(){
  if (RT_CLOUD.busy) return;
  if (!$("#rtCloudOk")?.checked){ toast("Serve il consenso all'invio del progetto", true); return; }
  if (RT_CLOUD.siteKey && !RT_CLOUD.owner && !RT_CLOUD.ts){ toast("Completa la verifica anti-bot", true); return; }
  RT.run = false; RT_CLOUD.busy = true;
  const [w, h] = rtSize(RT.res && RT.res !== "view" ? {longSide:+RT.res} : {}), st = $("#rtStat"), t0 = performance.now();
  const tick = setInterval(() => { if (st) st.textContent = `Calcolo nel cloud… ${rtFmtTime(performance.now() - t0)} (${w}×${h}, ${RT.target} campioni)`; }, 500);
  try {
    const r = await fetch("api/rt-cloud", {method:"POST", headers:{"Content-Type":"application/json", ...ownerHeaders()},
      body:JSON.stringify({project:projectData(), camera:camState(), w, h, spp:RT.target, options:{denoise:RT.denoise || "", autoExpo:RT.autoExpo, ev:RT.ev}, consent:true, turnstile:RT_CLOUD.ts})});
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.status !== "succeeded") throw new Error(j.error?.message || j.error || `HTTP ${r.status}`);
    const blob = await (await fetch(j.images[0])).blob(), bmp = await createImageBitmap(blob);
    const vc = $("#rtView"); if (vc){ vc.width = bmp.width; vc.height = bmp.height; vc.getContext("2d").drawImage(bmp, 0, 0); }
    RT.cloud = {blob, w:bmp.width, h:bmp.height, shown:true};
    clearInterval(tick); if (st){ st.classList.remove("err"); st.textContent = `Calcolato nel cloud: ${bmp.width}×${bmp.height}, ${j.spp || RT.target} campioni in ${rtFmtTime(j.duration_ms || performance.now() - t0)}${j.mock ? " (servizio di prova)" : ""}`; }
    const sv = $("#rtSave"); if (sv) sv.disabled = false; $("#rtCloudBox").hidden = true;
  } catch(e){ clearInterval(tick); if (st){ st.classList.add("err"); st.textContent = "Render nel cloud non riuscito: " + (e.message || e); } }
  finally { clearInterval(tick); RT_CLOUD.busy = false; RT_CLOUD.ts = ""; try { if (RT_CLOUD.tsWidget != null) window.turnstile?.reset(RT_CLOUD.tsWidget); } catch(e){} }
}

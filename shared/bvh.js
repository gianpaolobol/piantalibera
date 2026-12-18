// [Claude] BVH per il ray tracing nel dispositivo (H-01, docs/obiettivo-homestyler.md) — 2026-12-18
// Albero di volumi (scatole allineate agli assi) costruito con l'euristica delle superfici (SAH) a 12 contenitori.
// Ingresso: Float32Array con 9 numeri per triangolo (3 vertici x,y,z), già nelle coordinate del mondo.
// Uscita: {nodes, order}
//  - nodes: Float32Array, 8 numeri per nodo: minx, miny, minz, a, maxx, maxy, maxz, b.
//    Nodo interno: b = 0, figlio sinistro = indice del nodo + 1, figlio destro = a.
//    Foglia: a = primo triangolo (in «order»), b = numero di triangoli (≥ 1).
//  - order: Uint32Array, i triangoli nell'ordine delle foglie.
// Nessuna dipendenza: si usa nell'editor (incorporato senza «export») e nei test di Node.

const BINS = 12, LEAF_MAX = 4;

export function buildBVH(pos){
  const n = Math.floor(pos.length / 9);
  const order = new Uint32Array(n);
  const cen = new Float32Array(n * 3), bmin = new Float32Array(n * 3), bmax = new Float32Array(n * 3);
  for (let i = 0; i < n; i++){
    order[i] = i;
    for (let k = 0; k < 3; k++){
      const a = pos[i*9 + k], b = pos[i*9 + 3 + k], c = pos[i*9 + 6 + k];
      const lo = Math.min(a, b, c), hi = Math.max(a, b, c);
      bmin[i*3 + k] = lo; bmax[i*3 + k] = hi; cen[i*3 + k] = (lo + hi) / 2;
    }
  }
  let cap = Math.max(16, n * 2) * 8, nodes = new Float32Array(cap), count = 0;
  const alloc = () => { if ((count + 1) * 8 > cap){ cap *= 2; const t = new Float32Array(cap); t.set(nodes); nodes = t; } return count++; };
  const binMin = new Float32Array(BINS * 3), binMax = new Float32Array(BINS * 3), binN = new Uint32Array(BINS);
  const area = (x0, y0, z0, x1, y1, z1) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; return dx < 0 ? 0 : 2 * (dx*dy + dy*dz + dz*dx); };

  // pila esplicita: [inizio, fine, padre se è un figlio destro]. Il nodo prende l'indice quando esce dalla pila:
  // il figlio sinistro esce subito dopo il padre, quindi ha sempre l'indice del padre + 1.
  if (n === 0) return {nodes: new Float32Array(8), order};
  const stack = [[0, n, -1]];
  while (stack.length){
    const [s, e, parent] = stack.pop();
    const id = alloc();
    if (parent >= 0) nodes[parent*8 + 3] = id;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let cx0 = Infinity, cy0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cy1 = -Infinity, cz1 = -Infinity;
    for (let j = s; j < e; j++){
      const t = order[j];
      x0 = Math.min(x0, bmin[t*3]); y0 = Math.min(y0, bmin[t*3+1]); z0 = Math.min(z0, bmin[t*3+2]);
      x1 = Math.max(x1, bmax[t*3]); y1 = Math.max(y1, bmax[t*3+1]); z1 = Math.max(z1, bmax[t*3+2]);
      cx0 = Math.min(cx0, cen[t*3]); cy0 = Math.min(cy0, cen[t*3+1]); cz0 = Math.min(cz0, cen[t*3+2]);
      cx1 = Math.max(cx1, cen[t*3]); cy1 = Math.max(cy1, cen[t*3+1]); cz1 = Math.max(cz1, cen[t*3+2]);
    }
    const o = id * 8;
    nodes[o] = x0; nodes[o+1] = y0; nodes[o+2] = z0; nodes[o+4] = x1; nodes[o+5] = y1; nodes[o+6] = z1;
    const cnt = e - s;
    const leaf = () => { nodes[o+3] = s; nodes[o+7] = cnt; };
    if (cnt <= LEAF_MAX){ leaf(); continue; }
    // asse più lungo dei centri, poi il taglio migliore secondo la SAH
    const ext = [cx1 - cx0, cy1 - cy0, cz1 - cz0], lo = [cx0, cy0, cz0];
    let best = Infinity, bestAxis = -1, bestBin = -1;
    for (let ax = 0; ax < 3; ax++){
      if (ext[ax] < 1e-9) continue;
      binN.fill(0); binMin.fill(Infinity); binMax.fill(-Infinity);
      const k = BINS / ext[ax];
      for (let j = s; j < e; j++){
        const t = order[j]; let b = Math.floor((cen[t*3 + ax] - lo[ax]) * k); if (b >= BINS) b = BINS - 1;
        binN[b]++;
        for (let q = 0; q < 3; q++){ binMin[b*3+q] = Math.min(binMin[b*3+q], bmin[t*3+q]); binMax[b*3+q] = Math.max(binMax[b*3+q], bmax[t*3+q]); }
      }
      // aree cumulative da sinistra e da destra
      const leftA = new Float64Array(BINS), leftN = new Uint32Array(BINS);
      let a0 = Infinity, a1 = Infinity, a2 = Infinity, b0 = -Infinity, b1 = -Infinity, b2 = -Infinity, acc = 0;
      for (let b = 0; b < BINS - 1; b++){
        if (binN[b]){ a0 = Math.min(a0, binMin[b*3]); a1 = Math.min(a1, binMin[b*3+1]); a2 = Math.min(a2, binMin[b*3+2]); b0 = Math.max(b0, binMax[b*3]); b1 = Math.max(b1, binMax[b*3+1]); b2 = Math.max(b2, binMax[b*3+2]); }
        acc += binN[b]; leftN[b] = acc; leftA[b] = acc ? area(a0, a1, a2, b0, b1, b2) : 0;
      }
      a0 = a1 = a2 = Infinity; b0 = b1 = b2 = -Infinity; acc = 0;
      for (let b = BINS - 1; b > 0; b--){
        if (binN[b]){ a0 = Math.min(a0, binMin[b*3]); a1 = Math.min(a1, binMin[b*3+1]); a2 = Math.min(a2, binMin[b*3+2]); b0 = Math.max(b0, binMax[b*3]); b1 = Math.max(b1, binMax[b*3+1]); b2 = Math.max(b2, binMax[b*3+2]); }
        acc += binN[b];
        const nl = leftN[b-1]; if (!nl || !acc) continue;
        const cost = leftA[b-1] * nl + area(a0, a1, a2, b0, b1, b2) * acc;
        if (cost < best){ best = cost; bestAxis = ax; bestBin = b; }
      }
    }
    const parentArea = area(x0, y0, z0, x1, y1, z1);
    if (bestAxis < 0 || (cnt <= 16 && best >= parentArea * cnt)){ // nessun taglio utile
      if (bestAxis < 0 && cnt > LEAF_MAX){
        // centri coincidenti: divido a metà per non creare foglie enormi
        const m = s + (cnt >> 1); nodes[o+7] = 0;
        stack.push([m, e, id], [s, m, -1]);
        continue;
      }
      leaf(); continue;
    }
    // partizione sul contenitore scelto
    const k = BINS / ext[bestAxis]; let i = s, j = e - 1;
    while (i <= j){
      let b = Math.floor((cen[order[i]*3 + bestAxis] - lo[bestAxis]) * k); if (b >= BINS) b = BINS - 1;
      if (b < bestBin) i++; else { const t = order[i]; order[i] = order[j]; order[j] = t; j--; }
    }
    let m = i; if (m === s || m === e) m = s + (cnt >> 1);
    nodes[o+7] = 0;
    stack.push([m, e, id], [s, m, -1]); // il destro prima, così il sinistro esce subito
  }
  return {nodes: nodes.slice(0, count * 8), order};
}

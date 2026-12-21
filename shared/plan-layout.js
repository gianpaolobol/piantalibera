// [Codex] PL-05 — original bounded rectangular layout search, metres / m².
// Not a BIM model or a feasibility certificate; see docs/pl-05-layout-core.md.
export function generateLayoutCandidates(brief) {
  const EPS = 1e-7;
  const finitePositive = v => typeof v === "number" && Number.isFinite(v) && v > 0;
  if (!brief || !finitePositive(brief.width) || !finitePositive(brief.depth) ||
      brief.width > 1000 || brief.depth > 1000 || brief.width < .1 || brief.depth < .1 ||
      !Array.isArray(brief.rooms) || brief.rooms.length < 1 || brief.rooms.length > 12) throw new RangeError("Invalid rectangular brief");
  const {width, depth} = brief;
  const rooms = brief.rooms.map(r => {
    if (!r || typeof r.id !== "string" || !r.id.trim() || r.id.length > 64 || !finitePositive(r.minArea) ||
        (r.minWidth !== undefined && !finitePositive(r.minWidth)) ||
        (r.minDepth !== undefined && !finitePositive(r.minDepth))) throw new RangeError("Invalid room");
    return {id:r.id, minArea:r.minArea, minWidth:r.minWidth ?? .1, minDepth:r.minDepth ?? .1};
  });
  const ids = new Set(rooms.map(r => r.id));
  if (ids.size !== rooms.length) throw new RangeError("Duplicate room ID");
  function pairs(raw) {
    if (raw === undefined) return [];
    if (!Array.isArray(raw) || raw.length > 66) throw new RangeError("Invalid adjacency list");
    const seen = new Set();
    return raw.map(pair => {
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] || !ids.has(pair[0]) || !ids.has(pair[1])) throw new RangeError("Invalid adjacency");
      const key = JSON.stringify([...pair].sort());
      if (seen.has(key)) throw new RangeError("Duplicate adjacency");
      seen.add(key);
      return pair;
    });
  }
  const required = pairs(brief.requiredAdjacency), preferred = pairs(brief.preferredAdjacency);
  const minShared = brief.minSharedEdge ?? .8;
  const limit = brief.limit ?? 12;
  if (!finitePositive(minShared) || !Number.isInteger(limit) || limit < 1 || limit > 12) throw new RangeError("Invalid candidate settings");
  const total = rooms.reduce((s,r)=>s+r.minArea,0);
  const assumptions = ["rectangular envelope", "zero-thickness partitions", "no openings, circulation, structural or regulatory validation"];
  if (total > width * depth + EPS || rooms.some(r=>r.minWidth>width+EPS || r.minDepth>depth+EPS || r.minWidth*r.minDepth>width*depth+EPS)) {
    return {status:"no-candidate", reason:"necessary-bound", assumptions, candidates:[]};
  }
  const byId = new Map(rooms.map(r=>[r.id,r]));
  function partition(items, rect, pattern, level=0) {
    if (items.length === 1) return [{id:items[0].id,...rect}];
    const sum = items.reduce((s,r)=>s+r.minArea,0);
    let k = 1, running = items[0].minArea;
    while (k < items.length-1 && Math.abs(running+items[k].minArea-sum/2)<Math.abs(running-sum/2)) running+=items[k++].minArea;
    const ratio = running/sum;
    const vertical = pattern===0 ? rect.width>=rect.depth : pattern===1 ? rect.width<rect.depth : (level+pattern)%2===0;
    const {x,y,width:w,depth:d}=rect;
    const first = vertical ? {x,y,width:w*ratio,depth:d} : {x,y,width:w,depth:d*ratio};
    const second = vertical ? {x:x+first.width,y,width:w-first.width,depth:d} : {x,y:y+first.depth,width:w,depth:d-first.depth};
    return [...partition(items.slice(0,k),first,pattern,level+1), ...partition(items.slice(k),second,pattern,level+1)];
  }
  function shared(a,b) {
    const vertical = Math.abs(a.x+a.width-b.x)<=EPS || Math.abs(b.x+b.width-a.x)<=EPS;
    const horizontal = Math.abs(a.y+a.depth-b.y)<=EPS || Math.abs(b.y+b.depth-a.y)<=EPS;
    return Math.max(0, vertical?Math.min(a.y+a.depth,b.y+b.depth)-Math.max(a.y,b.y):0,
      horizontal?Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x):0);
  }
  const sorted = [...rooms].sort((a,b)=>b.minArea-a.minArea || (a.id<b.id?-1:a.id>b.id?1:0));
  const orders = [rooms, sorted, [...sorted].reverse(), [...rooms].reverse()];
  const unique = new Map();
  for (const order of orders) for (let shift=0;shift<rooms.length;shift++) for (let pattern=0;pattern<4;pattern++) {
    const rotated = [...order.slice(shift),...order.slice(0,shift)];
    const layout = partition(rotated,{x:0,y:0,width,depth},pattern);
    if (layout.some(r=>{const s=byId.get(r.id);return r.width+EPS<s.minWidth || r.depth+EPS<s.minDepth || r.width*r.depth+EPS<s.minArea;})) continue;
    const index = new Map(layout.map(r=>[r.id,r]));
    const meets = ([a,b])=>shared(index.get(a),index.get(b))+EPS>=minShared;
    if (!required.every(meets)) continue;
    const score = preferred.filter(meets).length;
    const ordered = [...layout].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    const key = JSON.stringify(ordered.map(r=>[r.id,...[r.x,r.y,r.width,r.depth].map(v=>Math.round(v/EPS))]));
    if (!unique.has(key)) unique.set(key,{rooms:ordered,preferredSatisfied:score,preferredTotal:preferred.length});
  }
  const candidates=[...unique.values()].sort((a,b)=>b.preferredSatisfied-a.preferredSatisfied).slice(0,limit);
  return {status:candidates.length?"candidates":"no-candidate",reason:candidates.length?null:"bounded-search",assumptions,candidates};
}

// [Codex] PL-05 — pure layout contract regression checks.
import {test} from 'node:test';
import {generateLayoutCandidates} from '../shared/plan-layout.js';
function checkLayouts(generate) {
  let n=0;
  const ok=(v,msg)=>{if(!v)throw Error(msg);n++};
  const throws=(f)=>{let caught=false;try{f()}catch(e){caught=e instanceof RangeError}ok(caught,"expected RangeError")};
  const base={width:10,depth:8,rooms:[{id:"A",minArea:20,minWidth:2},{id:"B",minArea:15},{id:"C",minArea:10}],requiredAdjacency:[["A","B"]],preferredAdjacency:[["A","C"]]};
  const out=generate(base);
  ok(out.status==="candidates"&&out.candidates.length>1,"multiple options");
  ok(JSON.stringify(out)===JSON.stringify(generate(base)),"deterministic");
  ok(generate({...base,limit:1}).candidates.length===1,"limit");
  for(const c of out.candidates){
    ok(c.rooms.length===3,"all rooms");
    ok(Math.abs(c.rooms.reduce((s,r)=>s+r.width*r.depth,0)-80)<1e-6,"area conservation");
    for(const r of c.rooms){ok(r.x>=-1e-7&&r.y>=-1e-7&&r.x+r.width<=10+1e-7&&r.y+r.depth<=8+1e-7,"bounds");ok(r.width*r.depth+1e-7>=base.rooms.find(q=>q.id===r.id).minArea,"minimum area")}
    for(let i=0;i<c.rooms.length;i++)for(let j=i+1;j<c.rooms.length;j++){const a=c.rooms[i],b=c.rooms[j];const overlap=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);const overlapY=Math.min(a.y+a.depth,b.y+b.depth)-Math.max(a.y,b.y);ok(overlap<=1e-7||overlapY<=1e-7,"no overlap")}
    const [a,b]=c.rooms;
    const edge=Math.max((Math.abs(a.x+a.width-b.x)<1e-7||Math.abs(b.x+b.width-a.x)<1e-7)?Math.min(a.y+a.depth,b.y+b.depth)-Math.max(a.y,b.y):0,(Math.abs(a.y+a.depth-b.y)<1e-7||Math.abs(b.y+b.depth-a.y)<1e-7)?Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x):0);
    ok(edge>=.8-1e-7,"required adjacency");
  }
  ok(out.candidates.every((c,i)=>i===0||out.candidates[i-1].preferredSatisfied>=c.preferredSatisfied),"ranking");
  ok(generate({...base,width:2,depth:2}).reason==="necessary-bound","impossible area");
  ok(generate({...base,minSharedEdge:99}).reason==="bounded-search","search failure");
  ok(generate({width:4,depth:5,rooms:[{id:"single",minArea:10}]}).candidates.length===1,"deduplicate single");
  throws(()=>generate({...base,width:NaN}));
  throws(()=>generate({...base,rooms:[base.rooms[0],base.rooms[0]]}));
  throws(()=>generate({...base,requiredAdjacency:[["A","missing"]]}));
  throws(()=>generate({...base,limit:0}));
  return n;
}
test('rectangular layout constraints and deterministic ranking',()=>checkLayouts(generateLayoutCandidates));

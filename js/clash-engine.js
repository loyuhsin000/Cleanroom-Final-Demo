// STEP 07: sparse route voxel broad phase, envelope narrow phase. metres.
const EPS=1e-7;
const vec=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>a.map(v=>v/Math.hypot(...a));
const center=b=>b.min.map((v,i)=>(v+b.max[i])/2);
const expand=(b,r)=>({...b,min:b.min.map(v=>v-r),max:b.max.map(v=>v+r)});
const intersection=(a,b)=>({min:a.min.map((v,i)=>Math.max(v,b.min[i])),max:a.max.map((v,i)=>Math.min(v,b.max[i]))});
const overlaps=(a,b)=>a.min.every((v,i)=>Math.min(a.max[i],b.max[i])-Math.max(v,b.min[i])>EPS);
const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<EPS);
const index=b=>Number(b.id.match(/-(\d+)$/)?.[1]);
const axes=[[1,0,0],[0,1,0],[0,0,1]];
export function memberEnvelope(m){const d=vec(m.b,m.a),u=norm(d),v=norm(cross(u,Math.abs(u[2])>.9?[0,1,0]:[0,0,1])),q=norm(cross(u,v)),c=m.a.map((x,i)=>(x+m.b[i])/2),half=[Math.hypot(...d)/2,m.size/2,m.size/2];const radius=axes.map((_,i)=>Math.abs(u[i])*half[0]+Math.abs(v[i])*half[1]+Math.abs(q[i])*half[2]);return {id:m.id,layer:m.layer,min:c.map((x,i)=>x-radius[i]),max:c.map((x,i)=>x+radius[i]),obb:{c,axes:[u,v,q],half}};}
// SAT: test the exact rendered square-section member against a route envelope.
function obbHit(a,b){const o=b.obb;if(!o)return true;const c=center(a),h=a.min.map((v,i)=>(a.max[i]-v)/2),d=vec(c,o.c);for(const axis of [...axes,...o.axes,...axes.flatMap(x=>o.axes.map(y=>cross(x,y)))]){if(Math.hypot(...axis)<EPS)continue;const x=norm(axis),ra=h.reduce((s,v,i)=>s+v*Math.abs(x[i]),0),rb=o.half.reduce((s,v,i)=>s+v*Math.abs(dot(x,o.axes[i])),0);if(Math.abs(dot(d,x))>=ra+rb-EPS)return false;}return true;}
// Exact ideal cylinder vs axis-aligned rectangular envelope (not polygon mesh).
function cylinderBox(c,b){if(!overlaps(c,b))return false;const a=c.axis,p=center(c),r=(c.max[(a+1)%3]-c.min[(a+1)%3])/2;let dist=0;for(let i=0;i<3;i++)if(i!==a)dist+=Math.max(b.min[i]-p[i],p[i]-b.max[i],0)**2;return dist<(r-EPS)**2;}
function hard(a,b){if(!overlaps(a,b)||!obbHit(a,b))return false;if(!b.obb){if(a.shape==='round'&&a.kind==='segment'&&!cylinderBox(a,b))return false;if(b.shape==='round'&&b.kind==='segment'&&!cylinderBox(b,a))return false;}return true;}
function localJoint(a,b){const i=index(a),j=index(b);if(a.routeId!==b.routeId||!Number.isFinite(i+j))return false;if(a.kind===b.kind&&a.kind==='segment'&&Math.abs(i-j)===1){ // adjacent perpendicular segments or straight end-to-end, not backtracking
 return a.axis!==b.axis||!overlaps(a,b);
 }return a.kind!==b.kind&&((a.kind==='bend'&&(j===i||j===i+1))||(b.kind==='bend'&&(i===j||i===j+1)));}
function pointOnSegment(p,b){if(b.kind!=='segment')return false;const c=center(b);return p.every((v,i)=>i===b.axis?v>=b.min[i]-EPS&&v<=b.max[i]+EPS:Math.abs(v-c[i])<EPS);}
function junction(a,b,ra,rb){if(!rb||ra.id===rb.id||ra.system!==rb.system)return false;
 // Endpoint at an actual elbow centre: review, never assume fitting compatibility.
 for(const [r,x,y] of [[ra,a,b],[rb,b,a]])if(x.kind==='segment'&&y.kind==='bend'&&[r.start,r.end].some(p=>close(p,center(y))&&pointOnSegment(p,x)&&(Math.abs(p[x.axis]-x.min[x.axis])<EPS||Math.abs(p[x.axis]-x.max[x.axis])<EPS)))return true;
 if(a.kind!=='segment'||b.kind!=='segment'||a.axis===b.axis)return false;return [[ra,a,b],[rb,b,a]].some(([r,x,y])=>[r.start,r.end].some(p=>pointOnSegment(p,x)&&pointOnSegment(p,y)&&(Math.abs(p[x.axis]-x.min[x.axis])<EPS||Math.abs(p[x.axis]-x.max[x.axis])<EPS)));}
export function analyzeClashes(model,routes,{size=.25,ffuClearance=.3,approved=new Set()}={}){
 if(!Number.isFinite(size)||size<.1||size>1||!Number.isFinite(ffuClearance)||ffuClearance<0||ffuClearance>2)throw Error('Voxel size 0.10–1.00 m; FFU clearance 0–2 m');
 const valid=routes.filter(r=>!r.invalid),byId=new Map(valid.map(r=>[r.id,r])),parts=valid.flatMap(r=>r.boxes),grid=new Map(),results=[],seen=new Set();let visits=0,candidates=0,insertions=0;
 function cells(b,fn){const lo=b.min.map(v=>Math.floor((v-EPS)/size)),hi=b.max.map(v=>Math.floor((v+EPS)/size));const n=hi.reduce((s,v,i)=>s*(v-lo[i]+1),1);visits+=n;if(visits>6000000)throw Error('Voxel budget exceeded; use larger voxel size or fewer routes');for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)fn(`${x},${y},${z}`);}
 for(const [i,p] of parts.entries())cells(expand(p,byId.get(p.routeId).clearance),k=>{if(++insertions>1500000)throw Error('Voxel storage budget exceeded; increase voxel size');if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
 const obstacles=model.boxes.filter(b=>!b.routeId).concat(model.members.filter(m=>Math.hypot(...vec(m.a,m.b))>EPS).map(memberEnvelope));
 if(ffuClearance>0)for(const b of model.boxes.filter(b=>b.layer==='ffu'))obstacles.push({...b,id:b.id+' / service',layer:'ffu-service',min:[b.min[0],b.min[1],b.max[2]],max:[b.max[0],b.max[1],b.max[2]+ffuClearance]});
 function check(a,b,key){if(seen.has(key))return;seen.add(key);if(++candidates>400000)throw Error('Candidate budget exceeded; use fewer routes');const ra=byId.get(a.routeId),rb=byId.get(b.routeId);if(localJoint(a,b))return;const h=hard(a,b),reserve=b.layer==='ffu-service';let type=null,region;
 const anchor=ra.anchor===b.id&&a.kind==='segment'&&index(a)===1;
 if(anchor&&!h&&a.min.every((v,i)=>Math.min(a.max[i],b.max[i])-Math.max(v,b.min[i])>=-EPS)){type='connection';region=intersection(a,b);}
 else if(h&&!reserve){if(junction(a,b,ra,rb))type=approved.has(key)?'connection':'junction';else type='hard';region=intersection(a,b);}
 else {const gap=Math.max(ra.clearance,rb?.clearance||0),e=expand(a,gap);if(h&&reserve){type='clearance';region=intersection(a,b);}else if(gap>0&&overlaps(e,b)&&obbHit(e,b)){type='clearance';region=intersection(e,b);}}
 if(type){if(results.length>=20000)throw Error('Result budget exceeded; simplify routes or clearances');results.push({key,type,a:a.id,b:b.id,route:a.routeId,otherRoute:b.routeId||null,layer:b.layer,openingReview:type==='hard'&&b.layer==='raised'&&a.kind==='segment'&&a.axis===2,region,point:center(region),routeEnvelope:{min:a.min,max:a.max},otherEnvelope:{min:b.min,max:b.max},clearance:Math.max(ra.clearance,rb?.clearance||0),approximate:!!(a.shape==='round'||b.shape==='round'||a.kind==='bend'||b.kind==='bend'||b.obb)});}}
 // Index expanded route envelopes; query every obstacle independently of visibility.
 for(const [j,b] of obstacles.entries()){const found=new Set();cells(b,k=>{for(const i of grid.get(k)||[])found.add(i);});for(const i of found)check(parts[i],b,`o:${i}:${j}`);}
 for(const [j,b] of parts.entries()){const found=new Set();cells(expand(b,byId.get(b.routeId).clearance),k=>{for(const i of grid.get(k)||[])if(i<j)found.add(i);});for(const i of found)check(parts[i],b,`r:${i}:${j}`);}
 const priority={hard:0,clearance:1,junction:2,connection:3};results.sort((a,b)=>priority[a.type]-priority[b.type]);
 const counts={hard:0,clearance:0,junction:0,connection:0};for(const r of results)counts[r.type]++;
 return {size,results,counts,candidates,occupied:grid.size,parts:parts.length,invalid:routes.length-valid.length,grid};
}
export function resultVoxels(result,size,limit=300){const b=result.region,lo=b.min.map(v=>Math.floor(v/size)),hi=b.max.map(v=>Math.floor(v/size)),out=[];for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){if(out.length>=limit)return out;const min=[x,y,z].map(v=>v*size);out.push({min,max:min.map(v=>v+size),layer:'voxel-mark'});}return out;}

// Local envelope occupancy for teaching, clipped to a 7³ neighborhood about the selected result.
// A cell represents broad-phase occupancy, not a confirmed solid intersection.
export function localVoxelMap(result,size){
 const origin=result.point.map(v=>Math.floor(v/size)),out=[];
 const route=result.routeEnvelope,other=result.otherEnvelope,clear=expand(route,result.clearance);
 for(let x=origin[0]-3;x<=origin[0]+3;x++)for(let y=origin[1]-3;y<=origin[1]+3;y++)for(let z=origin[2]-3;z<=origin[2]+3;z++){
  const min=[x,y,z].map(v=>v*size),cell={min,max:min.map(v=>v+size)};
  const a=overlaps(cell,route),b=overlaps(cell,other),c=overlaps(cell,clear);
  const type=a&&b?'shared':a?'route':b?(result.layer==='ffu-service'?'reserve':'other'):c?'clearance':null;
  if(type)out.push({...cell,type});
 }return out;
}

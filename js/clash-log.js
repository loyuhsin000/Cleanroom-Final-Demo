// STEP 07 Revision 7: clash management workflow (status, resolved list, history, progress).
// Pure data functions, no DOM. Issues are grouped per route × component (not per envelope pair),
// so a clash keeps the same identity across reruns even when result keys/indices change.
export const ISSUE_TYPES=new Set(['hard','clearance']);
export const STRUCTURAL_LAYERS=new Set(['floor','deck','context']);
const strip=id=>String(id??'').replace(/(-cut-\d+)+$/,'');

export function issueSignature(r){
 if(r.otherRoute){const [a,b]=[r.route,r.otherRoute].sort();return `route:${a}|route:${b}`;}
 return `route:${r.route}|obj:${strip(r.b)}`;
}

export function createLog(){return {run:0,baseline:null,issues:new Map(),events:[],requests:[],requestSeq:0};}

// Group issue-type results (hard / clearance) by signature. The worst type wins.
export function groupIssues(results){
 const groups=new Map();
 for(const r of results){if(!ISSUE_TYPES.has(r.type))continue;const sig=issueSignature(r);let g=groups.get(sig);
  if(!g){g={sig,route:r.route,otherRoute:r.otherRoute||null,obstacle:r.otherRoute||strip(r.b),layer:r.otherRoute?'mep':r.layer,type:r.type,pairs:0,sample:r};groups.set(sig,g);}
  g.pairs++;if(r.type==='hard'&&g.type!=='hard'){g.type='hard';g.sample=r;}}
 return groups;
}

// Compare a fresh analysis with the tracked issues.
// ctx.action: 'repair' | 'opening' | 'undo' | 'recheck'; ctx.target: issue signature; ctx.method: {en, zh}
// ctx.routeIds: ids of routes that still exist (issues of deleted routes become 'removed').
export function reconcile(log,report,ctx={}){
 const {action=null,target=null,method=null,routeIds=null,time=Date.now()}=ctx;
 log.run++;const groups=groupIssues(report.results),first=log.baseline===null,pending=[];
 const out={resolved:[],introduced:[],reappeared:[],removed:[],target,targetStatus:null,first};
 for(const [sig,g] of groups){let it=log.issues.get(sig);
  if(!it){it={sig,route:g.route,otherRoute:g.otherRoute,obstacle:g.obstacle,layer:g.layer,type:g.type,pairs:g.pairs,sample:g.sample,
    status:'open',introduced:!first,firstRun:log.run,resolvedRun:null,resolvedTime:null,method:null,indirect:false,note:''};
   log.issues.set(sig,it);if(!first){out.introduced.push(it);pending.push({sig,action:'introduced',method});}}
  else{Object.assign(it,{type:g.type,pairs:g.pairs,sample:g.sample});
   if(it.status==='resolved'||it.status==='removed'){it.status='open';it.resolvedRun=null;it.resolvedTime=null;it.method=null;it.indirect=false;out.reappeared.push(it);pending.push({sig,action:'reappeared',method});}}
 }
 for(const it of log.issues.values()){
  if(it.status==='resolved'||it.status==='removed'||groups.has(it.sig))continue;
  if(routeIds&&(!routeIds.has(it.route)||(it.otherRoute&&!routeIds.has(it.otherRoute)))){it.status='removed';out.removed.push(it);pending.push({sig:it.sig,action:'removed',method:null});continue;}
  // A clash created by a change and then removed by Undo was never fixed: exclude it instead of counting it as resolved.
  if(action==='undo'&&it.introduced){it.status='removed';out.removed.push(it);pending.push({sig:it.sig,action:'reverted',method:null});continue;}
  it.status='resolved';it.resolvedRun=log.run;it.resolvedTime=time;it.indirect=it.sig!==target;it.method=method;
  out.resolved.push(it);pending.push({sig:it.sig,action:'resolved',method,indirect:it.indirect});
 }
 // A structural request is kept for the record, but closed when its clash disappears.
 for(const q of log.requests)if(q.status==='coordination'&&log.issues.get(q.sig)?.status!=='coordination')q.status='closed';
 if(first){log.baseline=groups.size;event(log,{sig:null,action:'baseline',count:groups.size,time});}
 else if(action&&(action!=='recheck'||pending.length))event(log,{sig:target,action,method,time});
 for(const e of pending)event(log,{...e,time});
 out.targetStatus=target?log.issues.get(target)?.status??null:null;
 return out;
}

function event(log,e){log.events.push({n:log.events.length+1,run:log.run,...e});}

// Manual status changes. Resolution is never set by hand: only a fresh analysis can resolve an issue.
export function setStatus(log,sig,status,{note='',time=Date.now()}={}){
 const it=log.issues.get(sig);if(!it)throw Error('Unknown issue');
 if(!['open','deferred','coordination'].includes(status))throw Error('Status must be open, deferred or coordination');
 if(it.status==='resolved'||it.status==='removed')throw Error('Issue is not active');
 if(it.status===status)return it;
 const prev=it.status;it.status=status;if(note)it.note=note;
 if(prev==='coordination')for(const q of log.requests)if(q.sig===sig&&q.status==='coordination')q.status='withdrawn';
 event(log,{sig,action:'status',from:prev,to:status,note,time});return it;
}

export function canRequestStructuralOpening(r){
 if(r.type!=='hard'||!STRUCTURAL_LAYERS.has(r.layer)||!/-segment-\d+$/.test(r.a))return false;
 const e=r.routeEnvelope,d=e.max.map((v,i)=>v-e.min[i]);return d[2]>d[0]+1e-9&&d[2]>d[1]+1e-9;
}

// Requested sleeve/opening footprint = route envelope + clearance + tolerance on each side,
// rounded up to the module. A coordination request only; the structural slab is never cut here.
export function structuralOpeningRequest(r,{tolerance=.05,module=.05}={}){
 if(!canRequestStructuralOpening(r))throw Error('Only vertical routes through a structural floor can request an opening');
 const e=r.routeEnvelope,s=r.otherEnvelope,pad=(r.clearance||0)+tolerance;
 const up=v=>Math.ceil(v/module-1e-9)*module;
 const size=[0,1].map(i=>up(e.max[i]-e.min[i]+2*pad)),center=[0,1].map(i=>(e.min[i]+e.max[i])/2);
 return {sig:issueSignature(r),route:r.route,slab:strip(r.b),center,size,z:[s.min[2],s.max[2]],tolerance,clearance:r.clearance||0};
}

export function addRequest(log,req,{time=Date.now()}={}){
 const it=log.issues.get(req.sig);if(!it)throw Error('Run clash detection before requesting an opening');
 for(const q of log.requests)if(q.sig===req.sig&&q.status==='coordination')q.status='superseded';
 const id='SO-'+String(++log.requestSeq).padStart(2,'0'),entry={...req,id,status:'coordination',time};log.requests.push(entry);
 const prev=it.status;it.status='coordination';it.note=id;
 event(log,{sig:req.sig,action:'opening-request',request:id,from:prev,to:'coordination',time});return entry;
}

export function withdrawRequest(log,id,{time=Date.now()}={}){
 const q=log.requests.find(x=>x.id===id);if(!q||q.status!=='coordination')throw Error('No active request');
 q.status='withdrawn';const it=log.issues.get(q.sig);
 if(it&&it.status==='coordination'){it.status='open';it.note='';}
 event(log,{sig:q.sig,action:'request-withdrawn',request:id,time});return q;
}

export function progress(log){
 const all=[...log.issues.values()].filter(i=>i.status!=='removed');
 const c={total:all.length,initial:all.filter(i=>!i.introduced).length,introduced:all.filter(i=>i.introduced).length,
  resolved:0,open:0,deferred:0,coordination:0};
 for(const i of all)c[i.status]++;
 c.percent=c.total?Math.round(100*c.resolved/c.total):0;return c;
}

// CSV with UTF-8 BOM so Excel opens Chinese text correctly. fmt(event) -> [item, action, detail].
export function historyCSV(log,fmt){
 const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const rows=[['#','Run','Time','Item','Action','Detail']];
 for(const e of log.events)rows.push([e.n,e.run,new Date(e.time).toISOString(),...fmt(e)]);
 return '﻿'+rows.map(r=>r.map(q).join(',')).join('\n');
}

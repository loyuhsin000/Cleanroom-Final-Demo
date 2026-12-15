import assert from 'node:assert/strict';
import {buildConnectedRoute} from '../js/mep-routing.js';
import {analyzeClashes} from '../js/clash-engine.js';
import {evaluateRepair} from '../js/clash-repair.js';
import {createLog,reconcile,issueSignature,setStatus,progress,canRequestStructuralOpening,structuralOpeningRequest,addRequest,withdrawRequest,historyCSV} from '../js/clash-log.js';

const model={length:12,width:8,height:8,penthouse:3,cleanSub:4,utilitySub:5,shaftWidth:3,members:[],boxes:[
 {id:'obstacle',layer:'structure',min:[5,3.8,2.8],max:[6,4.2,3.2]},
 {id:'slab-1',layer:'floor',min:[0,0,4.9],max:[12,8,5.1]}]};
const options={size:.25,ffuClearance:0};
const duct=buildConnectedRoute({id:'duct',system:'mau',shape:'rect',width:.4,height:.4,clearance:.1,start:[1,4,3],end:[11,4,3]},model);
const riser=buildConnectedRoute({id:'riser',system:'cws',shape:'round',width:.2,height:.2,clearance:.05,start:[2,1,1],end:[2,1,7]},model);
let routes=[duct,riser];
const ids=()=>new Set(routes.map(r=>r.id));

// 1. Baseline: two issues (duct × steel, riser × slab); grouped by route × component.
const log=createLog();let report=analyzeClashes(model,routes,options);
let out=reconcile(log,report,{routeIds:ids()});
assert.equal(out.first,true);assert.equal(log.baseline,2);
let p=progress(log);assert.deepEqual([p.total,p.initial,p.resolved,p.percent],[2,2,0,0]);
const ductSig='route:duct|obj:obstacle';assert.ok(log.issues.has(ductSig));

// 2. A detour repair resolves the target; the result is attributed to the method used.
const target=report.results.find(r=>r.route==='duct'&&r.type==='hard');assert.equal(issueSignature(target),ductSig);
const fix=evaluateRepair(model,routes,duct,target,2,1,options,report);assert.ok(fix.safe);
routes=[fix.next,riser];report=analyzeClashes(model,routes,options);
out=reconcile(log,report,{action:'repair',target:ductSig,method:{en:'Adjust elevation',zh:'調整管線標高'},routeIds:ids()});
assert.equal(out.targetStatus,'resolved');assert.equal(out.resolved.length,1);assert.equal(out.resolved[0].indirect,false);
assert.equal(log.issues.get(ductSig).method.zh,'調整管線標高');
p=progress(log);assert.deepEqual([p.total,p.resolved,p.percent],[2,1,50]);

// 3. Structural slab: request an opening (coordination), never resolved by hand.
const slabHit=report.results.find(r=>r.route==='riser'&&r.layer==='floor');assert.ok(slabHit&&canRequestStructuralOpening(slabHit));
const req=structuralOpeningRequest(slabHit);assert.equal(req.slab,'slab-1');assert.deepEqual(req.z,[4.9,5.1]);
assert.ok(req.size.every(v=>v>=.2+2*(.05+.05)-1e-9&&Math.abs(v/.05-Math.round(v/.05))<1e-9));
const entry=addRequest(log,req);assert.equal(entry.id,'SO-01');assert.equal(log.issues.get(req.sig).status,'coordination');
assert.throws(()=>setStatus(log,ductSig,'open'));                       // resolved issue cannot be edited
assert.throws(()=>canRequestStructuralOpening({...target,layer:'structure'})||structuralOpeningRequest({...target,layer:'structure'}));
p=progress(log);assert.equal(p.coordination,1);assert.equal(p.resolved,1);  // coordination is not counted as resolved
withdrawRequest(log,'SO-01');assert.equal(log.issues.get(req.sig).status,'open');
setStatus(log,req.sig,'deferred');assert.equal(progress(log).deferred,1);setStatus(log,req.sig,'open');

// 4. Undo brings the clash back: it reappears instead of being counted twice.
routes=[duct,riser];report=analyzeClashes(model,routes,options);
out=reconcile(log,report,{action:'undo',routeIds:ids()});assert.equal(out.reappeared.length,1);assert.equal(log.issues.get(ductSig).status,'open');
p=progress(log);assert.deepEqual([p.total,p.resolved],[2,0]);

// 5. A change that creates a new clash is listed separately and enlarges the denominator.
const blocked={...model,boxes:[...model.boxes,{id:'tray-support',layer:'structure',min:[8,3.7,2.7],max:[8.5,4.3,3.3]}]};
report=analyzeClashes(blocked,routes,options);out=reconcile(log,report,{action:'recheck',routeIds:ids()});
assert.equal(out.introduced.length,1);p=progress(log);assert.deepEqual([p.total,p.initial,p.introduced],[3,2,1]);

// 5b. Undoing that change does not count the created clash as solved.
const undoLog=createLog();reconcile(undoLog,analyzeClashes(model,routes,options),{routeIds:ids()});
reconcile(undoLog,analyzeClashes(blocked,routes,options),{action:'repair',target:ductSig,method:{en:'x',zh:'x'},routeIds:ids()});assert.equal(progress(undoLog).introduced,1);
out=reconcile(undoLog,analyzeClashes(model,routes,options),{action:'undo',routeIds:ids()});
assert.equal(out.resolved.length,0);assert.equal(out.removed.length,1);assert.equal(progress(undoLog).total,2);assert.equal(progress(undoLog).resolved,0);
// 6. Deleting a route removes its issues from the progress instead of counting them as solved.
routes=[duct];report=analyzeClashes(blocked,routes,options);out=reconcile(log,report,{action:'recheck',routeIds:ids()});
assert.equal(out.removed.length,1);assert.equal(out.resolved.length,0);p=progress(log);assert.equal(p.total,2);

// 7. Rechecking an unchanged model adds no noise to the history.
const before=log.events.length;reconcile(log,analyzeClashes(blocked,routes,options),{action:'recheck',routeIds:ids()});assert.equal(log.events.length,before);
const csv=historyCSV(log,e=>[e.sig||'',e.action,e.method?.zh||'']);assert.ok(csv.startsWith('﻿#,Run'));assert.ok(csv.includes('調整管線標高'));
console.log('PASS: clash log grouping, resolution attribution, structural requests, statuses, reappearance, introduced and removed issues');

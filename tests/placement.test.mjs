import assert from 'node:assert/strict';
import {createLayout,snapshotPlan} from '../js/ceiling-layout.js';
import {planPlacement,processGeometry} from '../js/placement-engine.js';
const room={length:40,width:25,height:4.5,targetACH:75};
const equipment={length_mm:575,width_mm:575,filter_length_mm:570,filter_width_mm:570,airflow_min_m3h:420,airflow_max_m3h:600};
const a=createLayout(room,equipment,662,510);
for(const key of ['single']){const s=snapshotPlan(a,key);assert.equal(s.count,693);assert.equal(s.capacity,693);assert.equal(s.autoChoice.mode,'joint');assert.equal(s.autoChoice.count,662);assert.ok(s.coverage.filterCoverage>=20&&s.coverage.filterCoverage<=30);assert.ok(s.coverage.nominalACH>=75&&s.coverage.nominalACH<=90);assert.equal(new Set(s.positions.map(p=>p.cellId)).size,s.count);assert.ok(s.positions.every(p=>p.x-p.length/2>=0&&p.y-p.width/2>=0&&p.x+p.length/2<=40&&p.y+p.width/2<=25));}
assert.ok([...a.plans.single.placed].every(id=>a.plans.single.allowed.has(id)));
assert.deepEqual(planPlacement([0,1,2,3],2,4),planPlacement([3,2,1,0],2,4));
const missing=createLayout(room,{...equipment,filter_length_mm:null},662,510);assert.equal(snapshotPlan(missing,'single').coverage.filterCoverage,null);assert.equal(snapshotPlan(missing,'single').count,693);
const impossible=createLayout({...room,targetACH:90},equipment,795,510);assert.equal(snapshotPlan(impossible,'single').autoChoice.mode,'airflow-fallback');
assert.equal(processGeometry(2,2).tools.length,0);assert.ok(processGeometry(40,25).tools.length>0);
console.log('PASS: spacing-limited count, coverage, nominal ACH, deterministic placement, bounds, missing data and fallback');

for(const key of ['single']){const groups=new Map();for(const id of a.plans[key].placed){const r=Math.floor(id/a.columns);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(id);}assert.ok([...groups.values()].every(ids=>{ids.sort((a,b)=>a-b);return ids.every((id,i)=>i===0||id-ids[i-1]>=2)}));const rs=[...groups.keys()].sort((a,b)=>a-b);assert.ok(rs.every((r,i)=>i===0||r-rs[i-1]>=2));}
const rectangular=createLayout(room,{...equipment,length_mm:1175},300,1100);assert.ok(Math.abs(rectangular.pitchX-1.2)<1e-9);assert.ok(Math.abs(rectangular.pitchY-.6)<1e-9);for(const p of snapshotPlan(rectangular,'single').positions)assert.ok(p.x-p.length/2>=0&&p.x+p.length/2<=40&&p.y-p.width/2>=0&&p.y+p.width/2<=25);
console.log('PASS: separated rows and cells, rectangular pitch and bounds');

assert.deepEqual(Object.keys(a.plans),['single']);
const d=snapshotPlan(a).distribution;
assert.equal(d.samples,4000);assert.ok(d.mean<=d.max&&d.p95<=d.max);
const {distributionMetrics}=await import('../js/placement-engine.js');
assert.deepEqual(distributionMetrics(1,1,[]),{mean:null,p95:null,max:null,samples:0});
assert.equal(distributionMetrics(1,1,[{x:.5,y:.5}]).mean,Math.sqrt(.125));
console.log('PASS: single layout and geometric distance sampling');

assert.equal(planPlacement(Array.from({length:24},(_,i)=>i),6,4).length,6);
assert.equal(planPlacement([0,1,2,3],2,0).length,0);
assert.equal(a.plans.single.placed.size,693);

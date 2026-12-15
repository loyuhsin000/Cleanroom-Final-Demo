import assert from 'node:assert/strict';
import {sizing, performance} from '../js/engineering.js';
import {createLayout,snapshotPlan} from '../js/ceiling-layout.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const args={volume:4000,targetACH:25,airflow:510,powerW:140};
const s=sizing(4000,25,510,140); assert.equal(s.quantity,197); assert.equal(s.requiredAirflow,100000); near(s.actualACH,25.1175); near(s.totalPowerKW,27.58);
const p=performance(args,196,{hours:24,rate:3.5}); assert.equal(p.meetsTarget,false); near(p.ach,24.99); near(p.dailyKWh,658.56); near(p.annualCost,841310.4);
assert.equal(performance(args,198).meetsTarget,true); assert.equal(performance(args,0).totalAirflow,0);
assert.equal(performance({...args,powerW:null},197,{hours:24,rate:3.5}).annualCost,null);
assert.equal(performance(args,197,{hours:25,rate:3.5}).dailyKWh,null);
assert.equal(performance(args,197,{hours:24,rate:-1}).annualCost,null);
assert.equal(performance(args,197,{hours:0,rate:0}).annualCost,0);
assert.equal(sizing(0,25,510),null);
const layout=createLayout({length:40,width:25},{length_mm:1200,width_mm:600},197);
for(const key of ['single']) { const snap=snapshotPlan(layout,key); assert.equal(snap.count,208); assert.equal(new Set(snap.positions.map(p=>p.cellId)).size,208); assert.ok(snap.positions.every(p=>p.x-p.length/2>=0&&p.y-p.width/2>=0&&p.x+p.length/2<=40&&p.y+p.width/2<=25)); }
const first=layout.plans.single.placed.values().next().value; layout.plans.single.placed.delete(first); assert.equal(snapshotPlan(layout).count,207); assert.equal(layout.plans.single.initial.size,208); layout.plans.single.placed.add(first); assert.equal(snapshotPlan(layout).count,208);
assert.equal(snapshotPlan(null,'a'),null); assert.equal(createLayout({length:1,width:1},{length_mm:1200,width_mm:600},197),null);
console.log('PASS: sizing, energy, thresholds, invalid inputs, plan snapshots, editable layout and preserved reset state');

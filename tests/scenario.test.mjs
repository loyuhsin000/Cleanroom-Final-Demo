import assert from 'node:assert/strict';
import {makeScenario,compareScenarios,scoreScenarios,criterionScores,loadScenarios,saveScenarios,nextName,STORAGE_KEY,MAX_SCENARIOS,distance} from '../js/scenario.js';

const state=(o={})=>({room:{length:40,width:25,height:4.5,targetACH:60,...o.room},energy:{hours:24,rate:4},geometry:{floorToFloor:12},
 equipment:{id:'ACDT-01',label:'ACDT ACDT-01'},layoutEdited:false,
 metrics:{required:300,count:300,ach:61.2,coverage:27,coverageBasis:'outer',totalAirflow:275400,powerKW:45,annualKWh:394200,annualCost:1576800,routes:35,clash:null,...o.metrics}});

// 1. Snapshot derives area, margin and intensity; rejects invalid input.
const a=makeScenario(state(),{id:'a',name:'方案 A',time:1});
assert.equal(a.metrics.area,1000);assert.ok(Math.abs(a.metrics.achMargin-2)<1e-9);assert.ok(Math.abs(a.metrics.kwhPerM2-394.2)<1e-9);
assert.equal(a.metrics.meetsTarget,true);assert.equal(a.metrics.clashAnalyzed,false);
assert.throws(()=>makeScenario(state({room:{length:0}})),/room/);
assert.throws(()=>makeScenario(state({metrics:{count:-1}})),/layout/);
assert.throws(()=>makeScenario(state({metrics:{count:2.5}})),/layout/);
assert.equal(makeScenario(state(),{name:'  '}).name,'Scenario');

// 2. Comparison: deltas vs baseline, best per metric, reference range flags.
const b=makeScenario(state({metrics:{count:260,ach:53,coverage:23.4,annualKWh:341640,annualCost:1366560,powerKW:39,clash:{hard:2,clearance:1,open:3,coordination:1,percent:50}}}),{id:'b',name:'方案 B',time:2});
const rows=compareScenarios([a,b],'a');
const energy=rows.find(r=>r.key==='annualKWh');assert.equal(energy.cells[0].delta,null);assert.equal(energy.cells[1].delta,341640-394200);
assert.ok(energy.cells[1].best&&!energy.cells[0].best);
const cov=rows.find(r=>r.key==='coverage');assert.equal(cov.cells[0].inRange,true);assert.equal(cov.cells[1].inRange,false);assert.ok(cov.cells[0].best);
const ach=rows.find(r=>r.key==='ach');assert.ok(ach.cells[0].best);                       // 61.2 is inside 60–90, 53 is not
const routes=rows.find(r=>r.key==='routes');assert.ok(routes.cells.every(c=>!c.best));   // information-only metric
const same=compareScenarios([a,{...a,id:'a2'}],'a');assert.ok(same.every(r=>r.cells.every(c=>!c.best))); // ties are not "best"
assert.equal(distance(27,[25,30]),0);assert.equal(distance(31,[25,30]),1);

// 3. Score: energy normalised, undersized ACH scores 0, missing clash data redistributes weight.
const c=criterionScores(b,[a,b]);assert.equal(c.energy,100);assert.equal(c.airflow,0);assert.equal(c.clash,50);
assert.equal(criterionScores(a,[a,b]).clash,undefined);
const scores=scoreScenarios([a,b],{energy:35,airflow:25,coverage:20,clash:20});
assert.deepEqual(scores.find(s=>s.id==='a').missing,['clash']);
assert.deepEqual(scores.used,['energy','airflow','coverage']);              // clash missing in A → excluded for everyone
assert.deepEqual(scores.excluded,[{key:'clash',missingIn:['a']}]);
const sa=scores.find(s=>s.id==='a'),ca=criterionScores(a,[a,b]);
assert.ok(Math.abs(sa.score-(35*ca.energy+25*ca.airflow+20*ca.coverage)/80)<1e-9);
const noPower=makeScenario(state({metrics:{powerKW:null,annualKWh:null,annualCost:null}}),{id:'np'});
const s2=scoreScenarios([a,noPower],{energy:35,airflow:25,coverage:20,clash:20});
assert.ok(!s2.used.includes('energy'));assert.ok(s2.every(r=>r.score===100||r.score===s2[0].score)); // no score from a criterion only one side has
assert.ok(scores.every(s=>s.rank>=1));assert.equal(scoreScenarios([a],{energy:0,airflow:0,coverage:0,clash:0})[0].score,null);

// 4. Persistence: round trip, corrupted / foreign data ignored, max 4.
const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
assert.deepEqual(loadScenarios(storage),{items:[],baseline:null});
saveScenarios(storage,[a,b],'b');const back=loadScenarios(storage);assert.equal(back.items.length,2);assert.equal(back.baseline,'b');
mem.set(STORAGE_KEY,'{not json');assert.deepEqual(loadScenarios(storage),{items:[],baseline:null});
mem.set(STORAGE_KEY,JSON.stringify({version:1,items:[a,{id:'x'},b,a,a,a],baseline:'zzz'}));const fixed=loadScenarios(storage);
assert.equal(fixed.items.length,MAX_SCENARIOS);assert.equal(fixed.baseline,'a');
assert.equal(saveScenarios({setItem(){throw Error('quota');}},[a],'a'),false);
assert.equal(nextName([a]),'方案 B');assert.equal(nextName([]),'方案 A');
console.log('PASS: scenario snapshot, comparison, scoring, persistence');

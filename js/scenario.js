// STEP 08: Scenario Comparison — pure data functions (no DOM).
// A scenario is a frozen snapshot of the inputs and the evaluated results of one design.
export const MAX_SCENARIOS=4;
export const STORAGE_KEY='cleanroom.scenarios.v1';
export const SCENARIO_COLORS=['#5a86c4','#b8704f','#00a888','#a9883b']; // muted slate blue, terracotta, green, ochre; validated on #101c25 (CVD 7.6 → names are always direct labels)
export const COURSE_REFERENCE={coverage:[25,30],ach:[60,90]};           // course slides: modern FOUP fab, FFU 25–30 %, 60–90 ACH

const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const pos=v=>{const n=num(v);return n!==null&&n>0?n:null;};

// Metric catalogue: better = 'low' | 'high' | 'range' (inside a reference band) | null (information only).
export const METRICS=[
 {key:'area',en:'Floor area',zh:'樓地板面積',unit:'m²',digits:0,better:null},
 {key:'targetACH',en:'Target ACH',zh:'目標換氣次數',unit:'1/h',digits:1,better:null},
 {key:'equipment',en:'FFU model',zh:'FFU 型號',unit:'',better:null,text:true},
 {key:'required',en:'Required FFUs',zh:'需求台數',unit:'',digits:0,better:'low'},
 {key:'count',en:'Placed FFUs',zh:'配置台數',unit:'',digits:0,better:'low'},
 {key:'ach',en:'Layout ACH',zh:'配置換氣次數',unit:'1/h',digits:1,better:'range',range:COURSE_REFERENCE.ach},
 {key:'achMargin',en:'ACH margin vs target',zh:'換氣次數餘裕',unit:'%',digits:1,better:null},
 {key:'coverage',en:'Filter coverage',zh:'濾網覆蓋率',unit:'%',digits:1,better:'range',range:COURSE_REFERENCE.coverage},
 {key:'totalAirflow',en:'Total airflow',zh:'總風量',unit:'m³/h',digits:0,better:null},
 {key:'powerKW',en:'Fan power',zh:'風機功率',unit:'kW',digits:2,better:'low'},
 {key:'annualKWh',en:'Annual energy',zh:'年耗電',unit:'kWh',digits:0,better:'low'},
 {key:'annualCost',en:'Annual cost',zh:'年電費',unit:'NT$',digits:0,better:'low'},
 {key:'kwhPerM2',en:'Energy intensity',zh:'單位面積年耗電',unit:'kWh/m²',digits:1,better:'low'},
 {key:'clashOpen',en:'Unresolved clash items',zh:'未解決碰撞（項）',unit:'',digits:0,better:'low'},
 {key:'clashPercent',en:'Clash items resolved',zh:'碰撞處理進度',unit:'%',digits:0,better:'high'},
 {key:'routes',en:'MEP routes',zh:'管線數量',unit:'',digits:0,better:null},
];

// Build a scenario from the live state collected by the app. Throws on unusable input.
export function makeScenario(state,{id,name,time=Date.now()}={}){
 const r=state?.room||{},m=state?.metrics||{};
 const room={length:pos(r.length),width:pos(r.width),height:pos(r.height),targetACH:pos(r.targetACH)};
 if(Object.values(room).some(v=>v===null))throw Error('room');
 const count=num(m.count);if(count===null||count<0||!Number.isInteger(count))throw Error('layout');
 const area=room.length*room.width,volume=area*room.height;
 const ach=num(m.ach),annualKWh=num(m.annualKWh),clash=m.clash||null;
 const metrics={area,volume,targetACH:room.targetACH,equipment:state.equipment?.label||'—',required:num(m.required),count,ach,
  achMargin:ach===null?null:100*(ach-room.targetACH)/room.targetACH,coverage:num(m.coverage),coverageBasis:m.coverageBasis||null,
  totalAirflow:num(m.totalAirflow),powerKW:num(m.powerKW),annualKWh,annualCost:num(m.annualCost),kwhPerM2:annualKWh===null?null:annualKWh/area,
  meetsTarget:ach!==null&&ach>=room.targetACH-1e-9,
  clashAnalyzed:!!clash,clashHard:clash?num(clash.hard):null,clashClearance:clash?num(clash.clearance):null,
  clashOpen:clash?num(clash.open):null,clashCoordination:clash?num(clash.coordination):null,clashPercent:clash?num(clash.percent):null,
  routes:num(m.routes)};
 return {id:id||'S'+time.toString(36)+Math.random().toString(36).slice(2,6),name:String(name||'').trim().slice(0,40)||'Scenario',createdAt:time,
  inputs:{room,geometry:{...(state.geometry||{})},energy:{hours:num(state.energy?.hours),rate:num(state.energy?.rate)},
   equipment:{id:state.equipment?.id??null,label:state.equipment?.label||'—',custom:!!state.equipment?.custom}},
  metrics,layoutEdited:!!state.layoutEdited};
}

export function nextName(list){const used=new Set(list.map(s=>s.name));for(const c of 'ABCD'){const n='方案 '+c;if(!used.has(n))return n;}return '方案 '+(list.length+1);}

// Baseline deltas and the best value per metric (ties all marked).
export function compareScenarios(list,baselineId){
 const base=list.find(s=>s.id===baselineId)||list[0];
 return METRICS.map(def=>{
  const values=list.map(s=>s.metrics[def.key]);
  let best=new Set();
  const nums=values.map((v,i)=>[v,i]).filter(([v])=>typeof v==='number'&&Number.isFinite(v));
  if(def.better&&nums.length>=2){
   const score=v=>def.better==='low'?-v:def.better==='high'?v:-distance(v,def.range);
   const top=Math.max(...nums.map(([v])=>score(v)));
   const all=nums.every(([v])=>Math.abs(score(v)-top)<1e-9);
   if(!all)best=new Set(nums.filter(([v])=>Math.abs(score(v)-top)<1e-9).map(([,i])=>list[i].id));
  }
  const cells=list.map((s,i)=>{const v=values[i],b=base?.metrics[def.key];
   const delta=!def.text&&typeof v==='number'&&typeof b==='number'&&s.id!==base.id?v-b:null;
   const pct=delta!==null&&b!==0&&def.unit!=='%'?100*delta/Math.abs(b):null; // a % metric changes in percentage points, not %
   return {id:s.id,value:v,delta,pct,best:best.has(s.id),inRange:def.range&&typeof v==='number'?v>=def.range[0]&&v<=def.range[1]:null};});
  return {...def,cells};
 });
}
export function distance(v,[lo,hi]){return v<lo?lo-v:v>hi?v-hi:0;}

// Decision-support score (0–100). Criteria without data are skipped and their weight is redistributed.
export const CRITERIA=[
 {key:'energy',en:'Annual energy (lower)',zh:'年耗電（越低越好）',weight:35},
 {key:'airflow',en:'ACH meets target, not oversized',zh:'換氣次數達標且不過度設計',weight:25},
 {key:'coverage',en:'Coverage in reference range 25–30 %',zh:'覆蓋率符合參考範圍 25–30%',weight:20},
 {key:'clash',en:'Clash items resolved',zh:'碰撞處理進度',weight:20},
];
export function criterionScores(s,list){
 const m=s.metrics,out={};
 const e=list.map(x=>x.metrics.annualKWh).filter(v=>typeof v==='number');
 if(typeof m.annualKWh==='number'&&e.length){const lo=Math.min(...e),hi=Math.max(...e);out.energy=hi-lo<1e-9?100:100*(hi-m.annualKWh)/(hi-lo);}
 if(typeof m.ach==='number'){const margin=(m.ach-m.targetACH)/m.targetACH;out.airflow=margin<-1e-9?0:margin<=.10?100:Math.max(0,100-(margin-.10)*400);} // >35 % over target → 0
 if(typeof m.coverage==='number')out.coverage=Math.max(0,100-10*distance(m.coverage,COURSE_REFERENCE.coverage));              // 10 points per % outside band
 if(m.clashAnalyzed&&typeof m.clashPercent==='number')out.clash=m.clashPercent;
 return out;
}
// Scores are only comparable on a common basis: a criterion is used only when every scenario has data for it.
export function scoreScenarios(list,weights){
 const per=list.map(s=>criterionScores(s,list));
 const used=CRITERIA.filter(k=>Math.max(0,Number(weights?.[k.key]??k.weight))>0&&per.every(c=>c[k.key]!==undefined)).map(k=>k.key);
 const excluded=CRITERIA.filter(k=>Math.max(0,Number(weights?.[k.key]??k.weight))>0&&!used.includes(k.key)).map(k=>({key:k.key,missingIn:list.filter((s,i)=>per[i][k.key]===undefined).map(s=>s.id)}));
 const rows=list.map((s,i)=>{let sum=0,w=0;for(const key of used){const wt=Math.max(0,Number(weights?.[key]??CRITERIA.find(c=>c.key===key).weight));sum+=wt*per[i][key];w+=wt;}
  return {id:s.id,criteria:per[i],score:w>0?sum/w:null,missing:CRITERIA.filter(k=>per[i][k.key]===undefined).map(k=>k.key)};});
 const ranked=rows.map(r=>({...r,rank:r.score===null?null:1+rows.filter(o=>o.score!==null&&o.score>r.score+1e-9).length}));
 ranked.used=used;ranked.excluded=excluded;return ranked;
}

// Persistence with validation: corrupted or foreign data is ignored, never thrown at the user.
export function loadScenarios(storage){
 try{const raw=JSON.parse(storage.getItem(STORAGE_KEY)||'null');if(!raw||raw.version!==1||!Array.isArray(raw.items))return {items:[],baseline:null};
  const items=raw.items.filter(validScenario).slice(0,MAX_SCENARIOS);return {items,baseline:items.some(s=>s.id===raw.baseline)?raw.baseline:items[0]?.id??null};}
 catch{return {items:[],baseline:null};}
}
export function saveScenarios(storage,items,baseline){try{storage.setItem(STORAGE_KEY,JSON.stringify({version:1,items,baseline}));return true;}catch{return false;}}
export function validScenario(s){return !!s&&typeof s.id==='string'&&typeof s.name==='string'&&s.inputs?.room&&['length','width','height','targetACH'].every(k=>Number(s.inputs.room[k])>0)&&s.metrics&&Number.isInteger(s.metrics.count);}

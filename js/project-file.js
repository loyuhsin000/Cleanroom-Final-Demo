// STEP 09: project file (JSON) and CSV builders — pure functions, no DOM.
import {METRICS,validScenario,MAX_SCENARIOS} from './scenario.js';
export const PROJECT_FORMAT='cleanroom-design-project',PROJECT_VERSION=1;

export function csv(rows){const q=v=>{if(v===null||v===undefined)return '';const s=typeof v==='number'?(Number.isFinite(v)?String(+v.toFixed(6)):''):String(v);return /[",\n\r]/.test(s)||/^[=+\-@]/.test(s)&&typeof v!=='number'?'"'+s.replace(/"/g,'""')+'"':s;};
 return '﻿'+rows.map(r=>r.map(q).join(',')).join('\r\n')+'\r\n';} // UTF-8 BOM for Excel; formula-like text is quoted

export function ffuCSV(snapshot,{ceilingZ=null,ffuHeight=null}={}){
 const rows=[['ffu_id','grid_cell','x_center_m','y_center_m','length_m','width_m','z_bottom_m','height_m']];
 for(const p of snapshot?.positions||[])rows.push([p.id,p.cellId,p.x,p.y,p.length,p.width,ceilingZ,ffuHeight]);return csv(rows);}

export function routesCSV(routes,systemName=k=>k){
 const rows=[['route_id','system_key','system_name','shape','width_m','height_m','clearance_m','length_m','segments','start_xyz','end_xyz','node_points_xyz']];
 const xyz=p=>p.map(v=>+v.toFixed(3)).join(' ');
 for(const r of routes||[])rows.push([r.id,r.system,systemName(r.system),r.shape,r.width,r.height,r.clearance,r.length,(r.points?.length||1)-1,xyz(r.start),xyz(r.end),(r.points||[]).map(xyz).join(' | ')]);
 return csv(rows);}

export function scenariosCSV(items,baseline,lang='en'){
 const head=['metric','unit',...(items||[]).map(s=>s.name+(s.id===baseline?(lang==='zh'?'（基準）':' (baseline)'):''))];
 const rows=[head,['saved_at','',...items.map(s=>new Date(s.createdAt).toISOString())]];
 for(const m of METRICS)rows.push([lang==='zh'?m.zh:m.en,m.unit,...items.map(s=>s.metrics[m.key])]);
 return csv(rows);}

// Project snapshot. Inputs restore at level A (geometry, ACH, energy, FFU model); layout cells and routes are
// recorded for documentation and for the planned level-B restore.
export function buildProject(d){
 return {format:PROJECT_FORMAT,version:PROJECT_VERSION,app:'Cleanroom Layout & Energy Decision Support System',exportedAt:new Date(d.time||Date.now()).toISOString(),language:d.lang||'en',
  units:{length:'m',airflow:'m3/h',power:'kW',energy:'kWh/year',cost:'NT$/year',coordinates:'X = length, Y = width, Z = up; Z = 0 at the lower structural datum'},
  inputs:{geometry:d.geometry,targetACH:d.targetACH,energy:d.energy,equipment:{id:d.equipment.id,label:d.equipment.label,record:d.equipment.record||null}},
  results:d.metrics||null,
  layout:d.snapshot?{columns:d.snapshot.columns,rows:d.snapshot.rows,pitchX:d.snapshot.pitchX,pitchY:d.snapshot.pitchY,required:d.snapshot.required,count:d.snapshot.count,edited:!!d.snapshot.edited,cells:(d.snapshot.positions||[]).map(p=>p.cellId)}:null,
  mep:{routes:(d.routes||[]).map(r=>({id:r.id,system:r.system,order:r.order,shape:r.shape,start:r.start,end:r.end,width:r.width,height:r.height,clearance:r.clearance,waypoints:r.waypoints??null,anchor:r.anchor??null,length:r.length}))},
  clash:d.clash||null,scenarios:{items:d.scenarios||[],baseline:d.baseline||null}};
}

// Validation for import. Returns {ok, errors:[code], project}. Never throws.
export function validateProject(raw){
 const errors=[];let p=raw;
 if(typeof raw==='string'){try{p=JSON.parse(raw);}catch{return {ok:false,errors:['json'],project:null};}}
 if(!p||typeof p!=='object')return {ok:false,errors:['json'],project:null};
 if(p.format!==PROJECT_FORMAT)return {ok:false,errors:['format'],project:null};
 if(p.version!==PROJECT_VERSION)return {ok:false,errors:['version'],project:null};   // other checks would only repeat the version mismatch
 const g=p.inputs?.geometry;
 if(!g||typeof g!=='object'||!['roomLength','roomWidth','roomHeight'].every(k=>Number(g[k])>0))errors.push('geometry');
 if(!(Number(p.inputs?.targetACH)>0))errors.push('ach');
 const e=p.inputs?.energy;if(e&&((e.hours!==null&&e.hours!==undefined&&!(Number(e.hours)>=0&&Number(e.hours)<=24))||(e.rate!==null&&e.rate!==undefined&&!(Number(e.rate)>=0))))errors.push('energy');
 if(!p.inputs?.equipment||typeof p.inputs.equipment.id!=='string')errors.push('equipment');
 const sc=p.scenarios;if(sc&&(!Array.isArray(sc.items)||sc.items.length>MAX_SCENARIOS||!sc.items.every(validScenario)))errors.push('scenarios');
 return {ok:errors.length===0,errors,project:errors.length?null:p};
}
export const IMPORT_ERRORS={json:['The file is not valid JSON.','檔案不是有效的 JSON。'],format:['Not a Cleanroom project file.','這不是本 App 的專案檔。'],version:['Unsupported project file version.','不支援此專案檔版本。'],
 geometry:['Room geometry is missing or not positive.','空間尺寸缺漏或不是正數。'],ach:['Target ACH must be positive.','目標換氣次數必須為正數。'],energy:['Operating hours must be 0–24 and the rate non-negative.','運轉時數須為 0–24，電價不可為負。'],
 equipment:['FFU model is missing.','缺少 FFU 型號。'],scenarios:['Scenario list is invalid (maximum 4).','方案資料無效（最多 4 個）。']};

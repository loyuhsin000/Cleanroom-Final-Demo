// STEP 09: Results & Export page (page 6) — one ZIP with JSON, CSV, IFC, OBJ and PNG files; project import; print report.
import {createZip} from './zip.js';
import {buildIFC,buildOBJ} from './model-export.js';
import {buildProject,validateProject,IMPORT_ERRORS,ffuCSV,routesCSV,scenariosCSV} from './project-file.js';
import {METRICS} from './scenario.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STYLE_PROPS=['vector-effect','stroke-linecap','stroke-linejoin','fill','stroke','stroke-width','stroke-dasharray','opacity','fill-opacity','stroke-opacity','font-size','font-family','font-weight','text-anchor','dominant-baseline','paint-order'];

// SVG drawn with CSS classes → standalone PNG (computed styles inlined so the file renders outside the page).
export async function svgToPngBytes(svg,{width=2400,background='#101c25'}={}){
 const vb=svg.viewBox?.baseVal,w=vb&&vb.width?vb.width:svg.clientWidth||800,h=vb&&vb.height?vb.height:svg.clientHeight||500;
 const clone=svg.cloneNode(true),src=[svg,...svg.querySelectorAll('*')],dst=[clone,...clone.querySelectorAll('*')];
 const hidden=[];
 src.forEach((el,i)=>{const cs=getComputedStyle(el);
  if(i&&(cs.display==='none'||cs.visibility==='hidden')){hidden.push(dst[i]);return;}   // layers switched off in the app stay off in the PNG
  dst[i].removeAttribute('class');dst[i].setAttribute('style',STYLE_PROPS.map(p=>`${p}:${cs.getPropertyValue(p)}`).join(';'));});
 hidden.forEach(n=>n.remove());
 clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',width);clone.setAttribute('height',Math.round(width*h/w));
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
 try{const img=new Image();await new Promise((ok,bad)=>{img.onload=ok;img.onerror=()=>bad(Error('svg'));img.src=url;});
  const c=document.createElement('canvas');c.width=width;c.height=Math.round(width*h/w);const x=c.getContext('2d');x.fillStyle=background;x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return canvasBytes(c);}
 finally{URL.revokeObjectURL(url);}
}
export async function canvasBytes(canvas){const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error('png');return new Uint8Array(await blob.arrayBuffer());}
function download(name,data,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
const stamp=d=>`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}`;

export function setupExportUI(root,{gather,importProject}){
 let lang='en',notice='',busy=false;const selected=new Set();let known=null;
 const tr=(en,zh)=>lang==='zh'?zh:en;
 const fmt=(v,d=0)=>v===null||v===undefined||!Number.isFinite(v)?'—':new Intl.NumberFormat(lang==='zh'?'zh-TW':'en-US',{maximumFractionDigits:d,minimumFractionDigits:d}).format(v);

 // File catalogue: availability is checked against the current design each time the page renders.
 function catalogue(g){
  const has3d=!!g.canvas3d;
  return [
   {key:'json',name:'project.json',zh:'完整專案資料，可再匯入 App',en:'Complete project data; can be imported back',ok:true},
   {key:'scen',name:'scenarios.csv',zh:'方案比較表（STEP 08）',en:'Scenario comparison (STEP 08)',ok:g.scenarios.length>0,why:tr('No saved scenarios.','尚未儲存方案。')},
   {key:'ffu',name:'ffu-layout.csv',zh:'每台 FFU 的座標與尺寸',en:'Coordinates and size of every FFU',ok:(g.snapshot?.positions?.length||0)>0,why:tr('No FFUs placed.','尚未配置 FFU。')},
   {key:'mep',name:'mep-routes.csv',zh:'管線清單：系統、尺寸、長度、節點',en:'MEP routes: system, size, length, nodes',ok:g.routes.length>0,why:tr('No MEP routes yet (page 4).','尚未建立管線（第 4 頁）。')},
   {key:'clash',name:'clash-history.csv',zh:'碰撞處理歷程（STEP 07）',en:'Clash management history (STEP 07)',ok:!!g.clashCSV,why:tr('Run clash detection first (page 4).','請先在第 4 頁執行碰撞檢查。')},
   {key:'ifc',name:'model.ifc',zh:'3D 模型 IFC2x3（Revit 開啟／連結、Navisworks）',en:'3D model IFC2x3 (Revit open/link, Navisworks)',ok:true},
   {key:'obj',name:'model.obj + model.mtl',zh:'3D 模型 OBJ 備用格式',en:'3D model OBJ fallback',ok:true},
   {key:'plan',name:'ceiling-layout.png',zh:'2D 天花板 FFU 配置圖',en:'2D ceiling FFU layout',ok:!!g.layoutSvg,why:tr('Layout drawing unavailable.','配置圖無法取得。')},
   {key:'view',name:'3d-view.png',zh:'3D 視圖（目前視角）',en:'3D view (current camera)',ok:has3d,why:tr('Open page 4 once to render the 3D view.','請先開啟第 4 頁產生 3D 視圖。')},
   {key:'readme',name:'README.txt',zh:'檔案說明、座標系統與限制',en:'File guide, coordinates and limits',ok:true,fixed:true},
  ];
 }

 function readme(g,list,time){
  const L=[`Cleanroom Layout & Energy Decision Support System — export package`,`Exported: ${time.toISOString()}`,`Design: ${g.label}`,'',
   'FILES'];
  for(const f of list)L.push(`- ${f.name}: ${f.en}${f.zh?' / '+f.zh:''}`);
  L.push('','COORDINATES AND UNITS','- Metres. X = length, Y = width, Z = up; Z = 0 at the lower structural datum (top of the lower structural floor).',
   '- IFC: IFC2x3, Z up, one storey "FAB coordination model". Elements: slabs, coverings (raised floor, ceiling panels), members (trusses, pedestals),',
   '  flow terminals (FFU), flow segments/fittings (MEP, grouped as IfcSystem, Pset_CleanroomApp_Route), building element proxies (MAU/DCC, tools, FOUP, clash markers).',
   '- Revit: File > Open > IFC, or Insert > Link IFC (recommended; Revit treats IFC as reference geometry, not native editable families).',
   '- Navisworks: open or append model.ifc directly; model.obj is a fallback.',
   '- SketchUp Pro: File > Import, file type IFC (model.ifc). SketchUp does not import OBJ without an extension.',
   '- OBJ: Y-up convention (OBJ x, y, z = model x, z, -y). If a viewer shows the model lying on its side, choose a Z-up import option.',
   '- CSV files are UTF-8 with BOM (Excel-compatible).','',
   'LIMITS','- Schematic coordination geometry only: no CFD, hydraulic, structural or code verification. Equipment, tools and MEP routes are illustrative.',
   '- Round pipes are exported as circular extrusions; rectangular ducts, bends and equipment as boxes. Raised-floor openings are included as cut panels.',
   '- Energy covers FFU fans only, from catalog airflow/power estimates.',
   '- project.json restores inputs and FFU model (level A). FFU cell edits and MEP routes are recorded in the file but not restored in this version.');
  return L.join('\r\n')+'\r\n';
 }

 async function buildFile(key,g,time){
  switch(key){
   case 'json':return [{name:'project.json',data:JSON.stringify(g.project(time),null,2)}];
   case 'scen':return [{name:'scenarios.csv',data:scenariosCSV(g.scenarios,g.baseline,lang)}];
   case 'ffu':return [{name:'ffu-layout.csv',data:ffuCSV(g.snapshot,{ceilingZ:g.model?.ceiling??null,ffuHeight:g.model?.ffuHeight??null})}];
   case 'mep':return [{name:'mep-routes.csv',data:routesCSV(g.routes,g.systemName)}];
   case 'clash':return [{name:'clash-history.csv',data:g.clashCSV}];
   case 'ifc':return [{name:'model.ifc',data:buildIFC(g.model,g.routes,{name:g.label,time,clashMarkers:g.clashMarkers,systemLabel:g.systemName}).text}];
   case 'obj':{const o=buildOBJ(g.model,g.routes,{clashMarkers:g.clashMarkers});return [{name:'model.obj',data:o.obj},{name:'model.mtl',data:o.mtl}];}
   case 'plan':return [{name:'ceiling-layout.png',data:await svgToPngBytes(g.layoutSvg)}];
   case 'view':return [{name:'3d-view.png',data:await canvasBytes(g.canvas3d)}];
  }
  return [];
 }

 async function exportZip(){
  const g=gather();if(g.error){notice=tr(g.error.en,g.error.zh);return render();}
  const list=catalogue(g).filter(f=>f.ok&&(f.fixed||selected.has(f.key)));
  busy=true;notice=tr('Building the package…','正在產生壓縮包…');render();
  const time=new Date(),files=[],failed=[];
  for(const f of list){if(f.key==='readme')continue;try{files.push(...await buildFile(f.key,g,time));}catch(e){failed.push(f.name);console.warn(f.name,e);}}
  files.push({name:'README.txt',data:readme(g,list.filter(f=>!failed.includes(f.name)),time)});
  try{const zip=createZip(files,time);download(`cleanroom-export-${stamp(time)}.zip`,zip,'application/zip');
   notice=tr(`Downloaded ${files.length} files (${(zip.length/1048576).toFixed(1)} MB).`,`已下載 ${files.length} 個檔案（${(zip.length/1048576).toFixed(1)} MB）。`)+(failed.length?tr(` Skipped: ${failed.join(', ')}.`,` 未包含：${failed.join('、')}。`):'');}
  catch(e){notice=tr('The package could not be created: ','無法產生壓縮包：')+e.message;}
  busy=false;render();
 }
 async function exportOne(key){const g=gather();if(g.error)return;try{const time=new Date();for(const f of await buildFile(key,g,time)){const type=f.name.endsWith('.png')?'image/png':f.name.endsWith('.json')?'application/json':f.name.endsWith('.csv')?'text/csv;charset=utf-8':'text/plain;charset=utf-8';download(f.name,f.data,type);}}catch(e){notice=tr('Export failed: ','匯出失敗：')+e.message;render();}}

 async function importFile(file){
  if(!file)return;if(file.size>20*1048576){notice=tr('File is larger than 20 MB.','檔案超過 20 MB。');return render();}
  const v=validateProject(await file.text());
  if(!v.ok){notice=tr('Import rejected: ','無法匯入：')+(v.errors.find(e=>e==='json'||e==='format')?[v.errors.find(e=>e==='json'||e==='format')]:v.errors).map(e=>tr(...IMPORT_ERRORS[e])).join(' ');return render();}
  const r=importProject(v.project);notice=r?tr(r.en,r.zh):'';render();
 }

 function summary(g){
  if(g.error)return `<p class="scenario-notice">${esc(tr(g.error.en,g.error.zh))}</p>`;
  const m=g.metrics,cell=(k,v)=>`<div class="fab-metric"><span>${k}</span><strong>${v}</strong></div>`;
  return `<div class="fab-metrics export-metrics">${[
   cell(tr('Room (L × W × H)','空間（長 × 寬 × 高）'),`${fmt(g.room.length,1)} × ${fmt(g.room.width,1)} × ${fmt(g.room.height,2)} m`),
   cell(tr('FFU model','FFU 型號'),esc(g.label)),cell(tr('Placed / required','配置／需求台數'),`${fmt(m.count)} / ${fmt(m.required)}`),
   cell(tr('Layout ACH','配置換氣次數'),fmt(m.ach,1)),cell(tr('Filter coverage','濾網覆蓋率'),m.coverage==null?'—':fmt(m.coverage,1)+' %'),
   cell(tr('Annual energy','年耗電'),m.annualKWh==null?'—':fmt(m.annualKWh)+' kWh'),cell(tr('Annual cost','年電費'),m.annualCost==null?'—':'NT$ '+fmt(m.annualCost)),
   cell(tr('MEP routes','管線數量'),fmt(g.routes.length)),cell(tr('Unresolved clash items','未解決碰撞（項）'),m.clashOpen==null?'—':fmt(m.clashOpen)),cell(tr('Saved scenarios','已存方案'),fmt(g.scenarios.length))].join('')}</div>`;
 }

 function render(){
  const g=gather(),list=g.error?[]:catalogue(g);
  if(!known&&!g.error){known=new Set(list.map(f=>f.key));for(const f of list)if(f.ok)selected.add(f.key);}
  else if(!g.error)for(const f of list)if(!known.has(f.key)){known.add(f.key);if(f.ok)selected.add(f.key);}
  root.innerHTML=`<header class="scenario-head"><div><h3>${tr('Results & Export','成果與匯出')}</h3><p class="fab-note">${tr('Download the whole design as one ZIP package, save the project for later, or print a summary report.','將整個設計下載成一個壓縮包、保存專案檔以便之後繼續，或列印摘要報告。')}</p></div>
   <div class="spatial-controls"><button type="button" class="layout-reset" data-x="print" ${g.error?'disabled':''}>${tr('Print / save as PDF','列印／另存 PDF')}</button></div></header>
   <p class="scenario-notice" role="status" aria-live="polite">${esc(notice)}</p>
   <section class="scenario-block export-report"><h4>${tr('Design summary','設計摘要')}</h4>${summary(g)}</section>
   <section class="scenario-block"><h4>${tr('Export package','成果壓縮包')}</h4>
    <div class="mep-table"><table><thead><tr><th></th><th>${tr('File','檔案')}</th><th>${tr('Content','內容')}</th><th>${tr('Status','狀態')}</th><th></th></tr></thead><tbody>${list.map(f=>`<tr>
     <td><input type="checkbox" data-pick="${f.key}" ${f.ok&&(f.fixed||selected.has(f.key))?'checked':''} ${!f.ok||f.fixed?'disabled':''} aria-label="${esc(f.name)}"></td>
     <td><code>${esc(f.name)}</code></td><td>${esc(tr(f.en,f.zh))}</td>
     <td>${f.ok?`<span class="scenario-in">✓ ${tr('Ready','可匯出')}</span>`:`<span class="scenario-out">${esc(f.why)}</span>`}</td>
     <td>${f.ok&&!f.fixed?`<button type="button" class="layout-reset" data-one="${f.key}">${tr('Download','單獨下載')}</button>`:''}</td></tr>`).join('')}</tbody></table></div>
    <div class="scenario-actions"><button type="button" class="primary-button" data-x="zip" ${g.error||busy?'disabled':''}>${busy?tr('Building…','產生中…'):tr('Download export package (ZIP)','下載成果壓縮包（ZIP）')}</button></div>
    <p class="fab-note">${tr('Use model.ifc: Revit Open IFC or Link IFC (reference geometry), Navisworks opens it directly, SketchUp Pro: File > Import, file type IFC. Unresolved clashes are exported as red marker cubes.','請使用 model.ifc：Revit 以「開啟 IFC」或「連結 IFC」使用（作為參考幾何），Navisworks 可直接開啟；SketchUp Pro 以「檔案 → 匯入」並將檔案類型選為 IFC。未解決的碰撞會以紅色標記方塊一併匯出。')}</p></section>
   <section class="scenario-block"><h4>${tr('Save and reopen','保存與匯入')}</h4>
    <p class="fab-note">${tr('Import a project.json exported by this app. It restores the geometry, target ACH, energy inputs, FFU model and saved scenarios, then recalculates. FFU cell edits and MEP routes are not restored in this version.','匯入本 App 匯出的 project.json，會還原空間尺寸、目標換氣次數、電費參數、FFU 型號與已存方案，並重新計算。本版本不還原手動 FFU 配置與管線。')}</p>
    <label class="layout-reset export-import"><input type="file" accept=".json,application/json" data-x="import" hidden>${tr('Import project file (JSON)','匯入專案檔（JSON）')}</label></section>`;
  root.querySelector('[data-x=zip]')?.addEventListener('click',exportZip);
  root.querySelector('[data-x=print]')?.addEventListener('click',()=>window.print());
  root.querySelector('[data-x=import]').addEventListener('change',e=>{importFile(e.target.files[0]);e.target.value='';});
  for(const c of root.querySelectorAll('[data-pick]'))c.addEventListener('change',e=>{e.target.checked?selected.add(e.target.dataset.pick):selected.delete(e.target.dataset.pick);});
  for(const b of root.querySelectorAll('[data-one]'))b.addEventListener('click',()=>exportOne(b.dataset.one));
 }
 render();
 return {refresh(l){if(l)lang=l;render();},exportZip};
}

// STEP 08: Scenario Comparison page (page 5).
import {MAX_SCENARIOS,SCENARIO_COLORS,REFERENCE_RANGES,METRICS,CRITERIA,makeScenario,nextName,compareScenarios,scoreScenarios,loadScenarios,saveScenarios,validScenario} from './scenario.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function setupScenarioUI(root,{collect,apply,storage=window.localStorage}){
 let lang='en',{items,baseline}=loadScenarios(storage),notice='',weights=Object.fromEntries(CRITERIA.map(c=>[c.key,c.weight]));
 const tr=(en,zh)=>lang==='zh'?zh:en;
 const persist=()=>{if(!saveScenarios(storage,items,baseline))notice=tr('Browser storage is unavailable; scenarios are kept until the page is closed.','瀏覽器儲存空間無法使用；方案只保留到關閉頁面為止。');};
 const fmt=(v,d=0)=>v===null||v===undefined||!Number.isFinite(v)?'—':new Intl.NumberFormat(lang==='zh'?'zh-TW':'en-US',{maximumFractionDigits:d,minimumFractionDigits:d}).format(v);
 const color=s=>SCENARIO_COLORS[items.indexOf(s)%SCENARIO_COLORS.length];

 function saveCurrent(){
  if(items.length>=MAX_SCENARIOS)return msg(tr(`Up to ${MAX_SCENARIOS} scenarios. Delete one first.`,`最多 ${MAX_SCENARIOS} 個方案，請先刪除一個。`),false);
  const got=collect();if(got.error)return msg(tr(got.error.en,got.error.zh),false);
  let s;try{s=makeScenario(got.state,{name:nextName(items)});}catch{return msg(tr('The current design is incomplete; calculate performance first.','目前設計資料不完整，請先完成效能計算。'),false);}
  items.push(s);if(!baseline)baseline=s.id;persist();render();
  return msg(tr(`Saved as “${s.name}”.`,`已儲存為「${s.name}」。`),true);
 }
 function msg(text,ok){notice=text;render();return {ok,message:text};}

 function render(){
  const can=collect(),full=items.length>=MAX_SCENARIOS;
  root.innerHTML=`<header class="scenario-head"><div><h3>${tr('Scenario Comparison','設計方案比較')}</h3>
   <p class="fab-note">${tr('Save the current design (inputs and evaluated results) as a scenario, then compare up to four scenarios side by side. Values are a frozen snapshot taken when saved.','將目前設計（輸入參數與評估結果）儲存為方案，最多並排比較四個方案。數值為儲存當下的快照。')}</p></div>
   <div class="spatial-controls"><button type="button" class="primary-button" data-sc="save" ${can.error||full?'disabled':''}>${tr('Save current design as scenario','儲存目前設計為方案')}</button>
   <span class="scenario-count">${items.length} / ${MAX_SCENARIOS}</span></div></header>
   <p class="scenario-notice" role="status" aria-live="polite">${esc(notice||(can.error?tr(can.error.en,can.error.zh):full?tr('Scenario limit reached.','已達方案數量上限。'):''))}</p>`;
  if(!items.length){root.insertAdjacentHTML('beforeend',`<div class="scenario-empty"><p>${tr('No scenarios yet.','尚未儲存任何方案。')}</p><ol><li>${tr('Calculate performance (page 1) and adjust the layout (page 2).','完成效能計算（第 1 頁），並調整 FFU 配置（第 2 頁）。')}</li><li>${tr('Optionally run MEP routing and clash detection (page 4).','可選：在第 4 頁執行管線配置與碰撞檢查。')}</li><li>${tr('Click “Save current design as scenario”. Change inputs and save again to create scenario B, C, D.','按「儲存目前設計為方案」。修改參數後再次儲存，即可建立方案 B、C、D。')}</li></ol></div>`);bind();return;}
  root.insertAdjacentHTML('beforeend',cards()+table()+charts()+scores()+`<p class="fab-note scenario-foot">${tr('Reference ranges: FFU coverage 20–30 %, 60–90 air changes per hour. Energy covers FFU fans only, from catalog airflow/power estimates. Loading a scenario restores its inputs and FFU model and recalculates; manual FFU edits, MEP routes and openings are not restored in this version.','參考範圍：FFU 覆蓋率 20–30%、換氣次數 60–90 次／小時。耗能僅含 FFU 風機，依型錄風量及功率估算。載入方案會還原輸入參數與 FFU 型號並重新計算；本版本不還原手動 FFU 編輯、管線及開孔。')}</p>`);
  bind();
 }

 function cards(){return `<div class="scenario-cards">${items.map(s=>{const base=s.id===baseline;return `<article class="scenario-card${base?' is-baseline':''}" data-id="${s.id}">
  <div class="scenario-card-top"><span class="scenario-swatch" style="background:${color(s)}" aria-hidden="true"></span><input class="scenario-name" value="${esc(s.name)}" maxlength="40" aria-label="${tr('Scenario name','方案名稱')}">${base?`<span class="clash-chip clash-chip-resolved">${tr('Baseline','基準')}</span>`:''}</div>
  <p>${esc(s.inputs.equipment.label)} · ${fmt(s.inputs.room.length,1)} × ${fmt(s.inputs.room.width,1)} × ${fmt(s.inputs.room.height,2)} m · ACH ${fmt(s.inputs.room.targetACH,0)}</p>
  <p class="fab-note">${new Date(s.createdAt).toLocaleString(lang==='zh'?'zh-TW':'en-US',{hour12:false})}${s.layoutEdited?' · '+tr('includes manual FFU edits','含手動 FFU 配置編輯'):''}${s.metrics.clashAnalyzed?'':' · '+tr('no clash analysis','未執行碰撞檢查')}</p>
  <div class="spatial-controls">${base?'':`<button type="button" class="layout-reset" data-sc="baseline">${tr('Set as baseline','設為基準')}</button>`}<button type="button" class="layout-reset" data-sc="load">${tr('Load inputs','載入參數')}</button><button type="button" class="layout-reset" data-sc="delete">${tr('Delete','刪除')}</button></div></article>`;}).join('')}</div>`;}

 function table(){
  const rows=compareScenarios(items,baseline);
  const head=items.map(s=>`<th><span class="scenario-swatch" style="background:${color(s)}" aria-hidden="true"></span>${esc(s.name)}${s.id===baseline?` <small>(${tr('baseline','基準')})</small>`:''}</th>`).join('');
  const body=rows.map(r=>`<tr><th scope="row">${tr(r.en,r.zh)}${r.unit?` <small>(${r.unit})</small>`:''}${r.range?`<br><small class="fab-note">${tr('reference','參考')} ${r.range[0]}–${r.range[1]}</small>`:''}</th>${r.cells.map(c=>{
   const v=r.text?esc(c.value):fmt(c.value,r.digits);
   const d=c.delta===null?'':Math.abs(c.delta)<1e-9?`<small class="scenario-delta">Δ ±0</small>`:`<small class="scenario-delta">Δ ${c.delta>0?'+':''}${fmt(c.delta,r.digits)}${r.unit==='%'?' '+tr('pts','個百分點'):''}${c.pct===null?'':` (${c.pct>0?'+':''}${fmt(c.pct,1)}%)`}</small>`;
   const flag=c.inRange===null?'':c.inRange?`<small class="scenario-in">✓ ${tr('in range','符合')}</small>`:`<small class="scenario-out">✗ ${tr('outside','未符合')}</small>`;
   return `<td class="${c.best?'scenario-best':''}">${v}${c.best?` <span class="scenario-star" title="${tr('Best among scenarios','各方案中最佳')}">★</span>`:''}${d}${flag}</td>`;}).join('')}</tr>`).join('');
  return `<section class="scenario-block"><h4>${tr('Comparison table','比較表')}</h4><p class="fab-note">${tr('Δ = difference from the baseline. ★ = best value among scenarios for metrics with a clear direction (lower energy, values inside the reference range, more clash items resolved). Ties are not marked.','Δ＝與基準方案的差值。★＝在有明確優劣方向的指標中（耗能較低、落在參考範圍內、碰撞處理較多）為各方案最佳；數值相同不標示。')}</p><div class="mep-table scenario-table"><table><thead><tr><th>${tr('Metric','指標')}</th>${head}</tr></thead><tbody>${body}</tbody></table></div></section>`;
 }

 // Small-multiple horizontal bars: one chart per metric, one bar per scenario, names as direct labels.
 function bars(def,band){
  const vals=items.map(s=>s.metrics[def.key]);const known=vals.filter(v=>typeof v==='number'&&Number.isFinite(v));
  if(!known.length)return '';
  const max=Math.max(...known,band?band[1]*1.1:0)*1.08||1,W=440,L=92,R=74,bw=W-L-R,rowH=26,H=items.length*rowH+30,x=v=>L+bw*Math.max(0,v)/max;
  let g=band?`<rect x="${x(band[0])}" y="4" width="${x(band[1])-x(band[0])}" height="${H-26}" fill="#76d8c8" opacity=".10"/><text x="${(x(band[0])+x(band[1]))/2}" y="${H-8}" text-anchor="middle" class="scenario-axis">${tr('reference','參考')} ${band[0]}–${band[1]}</text>`:'';
  g+=`<line x1="${L}" x2="${L}" y1="4" y2="${H-22}" stroke="#4b6573"/>`;
  items.forEach((s,i)=>{const v=vals[i],y=8+i*rowH,h=14;
   g+=`<text x="${L-8}" y="${y+h-3}" text-anchor="end" class="scenario-label">${esc(s.name)}</text>`;
   if(typeof v!=='number'||!Number.isFinite(v)){g+=`<text x="${L+6}" y="${y+h-3}" class="scenario-value">—</text>`;return;}
   const x1=x(v),r=Math.min(4,Math.max(0,x1-L)/2);
   g+=`<g class="scenario-bar"><title>${esc(s.name)} · ${tr(def.en,def.zh)}: ${fmt(v,def.digits)} ${def.unit}</title><rect x="${L}" y="${y-4}" width="${bw+R}" height="${h+8}" fill="transparent"/><path d="M${L},${y} H${x1-r} Q${x1},${y} ${x1},${y+r} V${y+h-r} Q${x1},${y+h} ${x1-r},${y+h} H${L} Z" fill="${color(s)}"/></g><text x="${x1+6}" y="${y+h-3}" class="scenario-value">${fmt(v,def.digits)}</text>`;});
  return `<figure class="scenario-chart"><figcaption>${tr(def.en,def.zh)}${def.unit?` (${def.unit})`:''}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${tr(def.en,def.zh)}">${g}</svg></figure>`;
 }
 function charts(){
  const pick=k=>METRICS.find(m=>m.key===k);
  const list=[bars(pick('annualKWh')),bars(pick('annualCost')),bars(pick('coverage'),REFERENCE_RANGES.coverage),bars(pick('ach'),REFERENCE_RANGES.ach)];
  if(items.some(s=>s.metrics.clashAnalyzed))list.push(bars(pick('clashOpen')));
  return `<section class="scenario-block"><h4>${tr('Charts','圖表')}</h4><p class="fab-note">${tr('Shaded band = reference range. Hover a bar for its value; the table above holds every value.','淺色帶＝參考範圍。滑鼠移到長條上可看數值；上方表格列出全部數值。')}</p><div class="scenario-charts">${list.join('')}</div></section>`;
 }

 function scores(){
  if(items.length<2)return `<section class="scenario-block"><h4>${tr('Weighted score','加權評分')}</h4><p class="fab-note">${tr('Save at least two scenarios to score them.','至少儲存兩個方案才能評分。')}</p></section>`;
  const res=scoreScenarios(items,weights),total=Object.values(weights).reduce((a,b)=>a+b,0),cname=k=>{const c=CRITERIA.find(x=>x.key===k);return tr(c.en,c.zh);};
  const basis=res.used.length?tr('Scored on: ','計分準則：')+res.used.map(cname).join('、'):tr('No criterion has data for every scenario, so no score is given.','沒有任何準則在所有方案中都有資料，因此不計分。');
  const excl=res.excluded.map(e=>`${cname(e.key)}（${tr('no data in','無資料：')} ${e.missingIn.map(id=>esc(items.find(s=>s.id===id).name)).join('、')}）`).join('；');
  const sliders=CRITERIA.map(c=>`<label class="scenario-weight"><span>${tr(c.en,c.zh)}</span><input type="range" min="0" max="100" step="5" value="${weights[c.key]}" data-w="${c.key}"><output>${weights[c.key]}</output></label>`).join('');
  const rows=[...res].sort((a,b)=>(a.rank??99)-(b.rank??99)).map(r=>{const s=items.find(x=>x.id===r.id);return `<tr><td>${r.rank??'—'}</td><th scope="row"><span class="scenario-swatch" style="background:${color(s)}" aria-hidden="true"></span>${esc(s.name)}</th><td><strong>${fmt(r.score,1)}</strong></td>${CRITERIA.map(c=>`<td>${r.criteria[c.key]===undefined?'—':fmt(r.criteria[c.key],0)}</td>`).join('')}</tr>`;}).join('');
  return `<section class="scenario-block"><h4>${tr('Weighted score (decision support)','加權評分（決策輔助）')}</h4>
   <p class="fab-note">${tr('Each criterion is scored 0–100: energy is scaled between the lowest (100) and highest (0) scenario; ACH scores 100 when it meets the target with ≤10 % margin and falls to 0 at 35 % oversizing (0 if below target); coverage loses 10 points per percentage point outside 20–30 %; clash = share of tracked clash items resolved. Only criteria with data for every scenario are scored, so scores stay comparable; the remaining weights are rescaled. This ranks the saved options only; it is not a design approval.','各準則 0–100 分：年耗電以各方案最低者 100、最高者 0 線性換算；換氣次數達標且餘裕 ≤10% 為 100，超出 35% 降為 0（未達標為 0）；覆蓋率每偏離 20–30% 一個百分點扣 10 分；碰撞＝已解決項目比例。只採用所有方案都有資料的準則，確保分數可互相比較；其餘權重依比例重新分配。此排序僅比較已儲存方案，不代表設計核可。')}</p>
   <div class="scenario-weights">${sliders}<span class="fab-note">${tr('Weight total','權重合計')}: ${total}</span></div>
   <p class="scenario-basis">${basis}${excl?`<br><span class="scenario-out">${tr('Excluded for all scenarios (comparable basis): ','為維持可比較性，以下準則對所有方案皆不計分：')}${excl}</span>`:''}</p>
   <div class="mep-table"><table><thead><tr><th>#</th><th>${tr('Scenario','方案')}</th><th>${tr('Score','總分')}</th>${CRITERIA.map(c=>`<th>${tr(c.en,c.zh)}${res.used.includes(c.key)?'':' <small>('+tr('not scored','不計分')+')</small>'}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
 }

 function bind(){
  root.querySelector('[data-sc=save]')?.addEventListener('click',saveCurrent);
  for(const card of root.querySelectorAll('.scenario-card')){const s=items.find(x=>x.id===card.dataset.id);
   card.querySelector('.scenario-name').addEventListener('change',e=>{s.name=e.target.value.trim().slice(0,40)||s.name;persist();render();});
   card.querySelector('[data-sc=baseline]')?.addEventListener('click',()=>{baseline=s.id;persist();notice=tr(`“${s.name}” is the baseline.`,`「${s.name}」設為基準方案。`);render();});
   card.querySelector('[data-sc=delete]').addEventListener('click',()=>{if(!confirm(tr(`Delete “${s.name}”?`,`確定刪除「${s.name}」？`)))return;items=items.filter(x=>x!==s);if(baseline===s.id)baseline=items[0]?.id??null;persist();notice=tr('Scenario deleted.','方案已刪除。');render();});
   card.querySelector('[data-sc=load]').addEventListener('click',()=>{const r=apply(s);if(r?.message){notice=tr(r.message.en,r.message.zh);render();}});}
  for(const input of root.querySelectorAll('[data-w]'))input.addEventListener('input',e=>{weights[e.target.dataset.w]=Number(e.target.value);render();root.querySelector(`[data-w="${e.target.dataset.w}"]`)?.focus();});
 }

 render();
 return {refresh(l){if(l)lang=l;notice='';render();},saveCurrent,getItems:()=>items,getBaseline:()=>baseline,
  // STEP 09: replace the list from an imported project file
  replace(list,base){items=(list||[]).filter(validScenario).slice(0,MAX_SCENARIOS);baseline=items.some(s=>s.id===base)?base:items[0]?.id??null;persist();render();return items.length;}};
}

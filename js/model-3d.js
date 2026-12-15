import {setupClashUI} from './clash-ui.js';
import {SYSTEMS} from './mep-routing.js';
import {setupEquipmentEditor} from './equipment-editor.js';
import {setupMEP} from './mep-ui.js';
import {createSpatialRenderer} from './spatial-renderer.js';
// STEP 05: shared world coordinates in metres, Z=0 structural floor.
// Schematic envelopes only; no collision certification or duct routing here.
export function buildSpatialModel(g, layout, equipment, options={}) {
 const boxes=[], members=[];
 const box=(id,layer,x,y,z,l,w,h)=>{if([x,y,z,l,w,h].every(Number.isFinite)&&l>0&&w>0&&h>0)boxes.push({id,layer,min:[x,y,z],max:[x+l,y+w,z+h]});};
 const member=(id,layer,a,b,size)=>members.push({id,layer,a,b,size});
 const H=Number(equipment?.height_mm)/1000, assumed=!(H>0&&Number.isFinite(H)), height=assumed ? .35 : H;
 const {length:L,width:W,z}=g;
 const dim=(v,d)=>Number.isFinite(Number(v))&&Number(v)>=2&&Number(v)<=20?Number(v):d;
 const pent=dim(options.penthouse,5),clean=dim(options.cleanSub,4.5),utility=dim(options.utilitySub,6);
 const floorZ=z.finishedFloor, floorT=Math.min(.04,g.raisedFloor), ribDepth=.65;
 // Raised floor modules: schematic alternating perforated bands, not free-area calculations.
 const tile=Math.max(.6,Math.sqrt(L*W/3200));
 for(let ix=0;ix<Math.ceil(L/tile);ix++)for(let iy=0;iy<Math.ceil(W/tile);iy++){
  const x=ix*tile,y=iy*tile,l=Math.min(tile,L-x),w=Math.min(tile,W-y),gap=Math.min(.012,l/8,w/8);
  const perforated=iy%5===2;
  if(perforated&&l>.15&&w>.15){
   // Three solid strips separated by visible slots; schematic only.
   for(let k=0;k<3;k++)box(`rf-${ix}-${iy}-${k}`,'raised',x+gap,y+k*w/3+gap,floorZ-floorT,l-2*gap,w/3-2*gap-Math.min(.025,w/12),floorT);
  }else box(`rf-${ix}-${iy}`,'raised',x+gap,y+gap,floorZ-floorT,l-2*gap,w-2*gap,floorT);
  if(ix%2===0&&iy%2===0)box(`ped-${ix}-${iy}`,'pedestals',x,y,0,Math.min(.065,l),Math.min(.065,w),floorZ-floorT);
 }
 // Open waffle grill: no continuous solid plate blocking the return openings.
 const ribPitch=Math.max(2.5,Math.max(L,W)/100);
 for(let x=0;x<L;x+=ribPitch)box('ribX'+x,'floor',x,0,-ribDepth,Math.min(.25,L-x),W,ribDepth);
 for(let y=0;y<W;y+=ribPitch)box('ribY'+y,'floor',0,y,-ribDepth,L,Math.min(.25,W-y),ribDepth);
 // Context floors and equipment are schematic, not sized HVAC systems.
 box('clean-base','context',0,0,-clean-.15,L,W,.15);
 box('utility-base','context',0,0,-clean-utility-.15,L,W,.15);
 for(const x of [0,L*.5,L-.35])for(const y of [0,W-.35])box(`sub-post-${x}-${y}`,'context',x,y,-clean-utility,.35,.35,clean+utility);
 const shaftW=Number(options.shaftWidth)>=.5&&Number(options.shaftWidth)<=10?Number(options.shaftWidth):3,shaftT=.12;
 for(const y of [-shaftW,W]){
  const outer=y<0?y:y+shaftW-shaftT;
  box('shaft-wall-'+y,'chaseWalls',0,outer,-clean,L,shaftT,g.floorToFloor+clean);
  box('shaft-base-'+y,'return',0,y,-clean-.15,L,shaftW,.15);
  box('shaft-end-a-'+y,'chaseWalls',0,y,-clean,shaftT,shaftW,g.floorToFloor+clean);
  box('shaft-end-b-'+y,'chaseWalls',L-shaftT,y,-clean,shaftT,shaftW,g.floorToFloor+clean);
  box('dcc-'+(y<0?'left':'right'),'hvac',L*.05,y<0?-.45:W,z.ceiling+.4,L*.90,.45,Math.min(1.8,Math.max(.2,g.overhead-.5)));
 }
 // Centered MAU with a lateral outlet; no default downward penetration.
 const phL=L*.42,phW=W*.32,phX=(L-phL)/2,phY=(W-phW)/2;
 const ml=phL*.62,mw=phW*.65,mx=(L-ml)/2,my=(W-mw)/2;
 box('pent-platform','context',phX,phY,g.floorToFloor,phL,phW,.15);
 box('pent-roof','contextRoof',phX,phY,g.floorToFloor+pent-.15,phL,phW,.15);
 box('pent-wall','contextRoof',phX,phY,g.floorToFloor+.15,phL,Math.min(.12,phW/5),pent-.3);
 box('mau-example','hvac',mx,my,g.floorToFloor+.15,ml,mw,Math.min(2,pent-.4));
 for(let i=0;i<3;i++){
  box('pump-'+i,'utility',L*(.15+i*.28),W*.22,-clean-utility,L*.10,W*.13,Math.min(1.3,utility*.4));
  box('scrubber-'+i,'utility',L*(.15+i*.28),W*.62,-clean-utility,L*.08,W*.12,Math.min(2.6,utility*.65));
 }
 box('deck','deck',0,0,z.deckBottom,L,W,g.deckThickness);
 for(const [i,r] of g.trussPositions.entries()){
  const point=(s,h)=>g.spanAxis==='X'?[s,r,h]:[r,s,h];
  const bottom=z.trussBottom+g.chordHeight/2,top=z.trussTop-g.chordHeight/2;
  for(const [j,h] of [bottom,top].entries()){
   const a=point(0,h),b=point(g.span,h);member(`chord-${i}-${j}`,'structure',a,b,g.chordWidth);
  }
  for(let j=0;j<g.panels;j++){const a=g.panelPositions[j],b=g.panelPositions[j+1];member(`web-${i}-${j}`,'structure',point(a,j%2?top:bottom),point(b,j%2?bottom:top),g.webSize);}
  for(const s of [0,g.span])member(`post-${i}-${s}`,'structure',point(s,0),point(s,z.trussTop),g.chordWidth);
 }
 const xo=(L-layout.columns*layout.pitchX)/2,yo=(W-layout.rows*layout.pitchY)/2;
 for(let i=0;i<=layout.columns;i++)member('gx'+i,'grid',[xo+i*layout.pitchX,yo,z.ceiling],[xo+i*layout.pitchX,W-yo,z.ceiling],.035);
 for(let i=0;i<=layout.rows;i++)member('gy'+i,'grid',[xo,yo+i*layout.pitchY,z.ceiling],[L-xo,yo+i*layout.pitchY,z.ceiling],.035);
 // Occupied cells get FFUs; all other cells get metal ceiling panels.
 const occupied=new Set(layout.positions.map(p=>Number.isInteger(p.cellId)?p.cellId:Math.floor((p.y-yo)/layout.pitchY)*layout.columns+Math.floor((p.x-xo)/layout.pitchX)));
 for(let r=0;r<layout.rows;r++)for(let c=0;c<layout.columns;c++){
  const id=r*layout.columns+c;if(occupied.has(id))continue;
  const gap=Math.min(.018,layout.pitchX/8,layout.pitchY/8);
  box('panel-'+id,'panels',xo+c*layout.pitchX+gap,yo+r*layout.pitchY+gap,z.ceiling-.025,layout.pitchX-2*gap,layout.pitchY-2*gap,.025);
 }
 // Close perimeter strips outside the modular grid.
 if(xo>1e-6){box('panel-edge-l','panels',0,0,z.ceiling-.025,xo,W,.025);box('panel-edge-r','panels',L-xo,0,z.ceiling-.025,xo,W,.025);}
 if(yo>1e-6){box('panel-edge-b','panels',xo,0,z.ceiling-.025,L-2*xo,yo,.025);box('panel-edge-t','panels',xo,W-yo,z.ceiling-.025,L-2*xo,yo,.025);}
 for(const p of layout.positions)box(p.id,'ffu',p.x-p.length/2,p.y-p.width/2,z.ceiling,p.length,p.width,height);
 for(const [i,t] of (layout.process?.tools||[]).entries()){
  box('tool-'+i,'tools',t.x,t.y,z.finishedFloor,t.length,t.width,2.2);
  box('efem-'+i,'tools',t.efem.x,t.efem.y,z.finishedFloor,t.efem.length,t.efem.width,1.8);
  box('foup-'+i,'foup',t.foup.x,t.foup.y,z.finishedFloor+1.35,t.foup.length,t.foup.width,.35);
 }
 for(const b of boxes.filter(b=>b.layer==='hvac')){b.equipmentType=b.id.startsWith('mau')?'MAU':'DCC';b.outlet=b.equipmentType==='MAU'?'+Y':b.id==='dcc-left'?'+Y':'-Y';b.rotation=0;}
 if(options.equipmentOverrides){for(let i=boxes.length-1;i>=0;i--)if(boxes[i].layer==='hvac')boxes.splice(i,1);boxes.push(...options.equipmentOverrides);}
 const schematicCounts={mau:boxes.filter(b=>b.equipmentType==='MAU').length,dcc:boxes.filter(b=>b.equipmentType==='DCC').length,pumps:boxes.filter(b=>b.id.startsWith('pump-')).length,scrubbers:boxes.filter(b=>b.id.startsWith('scrubber-')).length};
 return {boxes,members,schematicCounts,length:L,width:W,height:g.floorToFloor,ffuHeight:height,assumedHeight:assumed,ffuCount:layout.positions.length,ceiling:z.ceiling,belowTruss:g.belowTruss, penthouse:pent,cleanSub:clean,utilitySub:utility,shaftWidth:shaftW};
}
export function sliceBoxes(model,axis,at){const a=axis==='X'?0:1;return model.boxes.filter(b=>b.min[a]<=at&&b.max[a]>=at);}
const palette={raised:'#a9bbc1',pedestals:'#78929e',panels:'#aabdc4',context:'#657e8c',contextRoof:'#8197a0',return:'#486c79',chaseWalls:'#486c79',hvac:'#bca16b',utility:'#718ba4',floor:'#607b89',deck:'#8299a7',structure:'#9bb5c4',grid:'#527581',ffu:'#65d3c0',tools:'#56758b',foup:'#d8ad63'};
const labels={raised:['Raised floor panels','高架地板面板'],pedestals:['Raised floor supports','高架地板支撐腳'],panels:['Metal ceiling panels','金屬天花板面板'],context:['Sub-FAB / penthouse structure','上下層結構'],contextRoof:['Penthouse roof / wall','屋突屋頂／牆'],return:['Return chase base','回風夾道底板'],chaseWalls:['Chase walls','回風夾道牆面'],hvac:['MAU / DCC (schematic)','MAU／DCC（示意）'],utility:['Utility equipment (schematic)','下層廠務設備（示意）'],floor:['Floor / waffle ribs','地板／格子樑示意'],deck:['Upper deck','上方樓板'],structure:['Steel truss','鋼構桁架'],grid:['Ceiling grid','天花板骨架'],ffu:['FFU','FFU'],tools:['Tools / EFEM','製程機台／EFEM'],foup:['FOUP','FOUP']};
for(const [key,s] of Object.entries(SYSTEMS)){palette['mep-'+key]=s.color;labels['mep-'+key]=s.name;}
export function setupSpatialView(root,getState){
 const $=id=>root.querySelector('#'+id), canvas=$('spatialCanvas'), section=$('spatialSection'), sc=section.getContext('2d');
 let renderer=null,meshKey=null;try{renderer=createSpatialRenderer(canvas);}catch(e){console.warn(e);}
 let marker=null;
 let model=null,lang='en',yaw=-.65,pitch=.55,zoom=1,drag=null,focus=null,pan=[0,0];
 const presets={full:['floor','raised','pedestals','panels','structure','grid','ffu','tools','foup','context','return','hvac','utility'],detail:['floor','raised','pedestals','panels','structure','grid','ffu','tools','foup'],mep:['structure','grid','ffu','hvac'],ceiling:['panels','grid','ffu'],subfab:['mep-cws','mep-cwr','mep-exhaust','mep-fire','mep-tray']};
 const mepLayers=Object.keys(SYSTEMS).map(k=>'mep-'+k);presets.full.push(...mepLayers);presets.mep.push(...mepLayers);presets.detail.push(...mepLayers);presets.subfab.push(...mepLayers.filter(k=>!presets.subfab.includes(k)));
 const active=new Set(presets.full);
 let overrides=null,geometryKey=null,clashStateKey=null,raisedOverride=null;
 const analysisKey=()=>JSON.stringify([model.boxes,model.members,mep.getRoutes().map(r=>[r.id,r.system,r.clearance,r.anchor,!!r.invalid])]);
 const mep=setupMEP(root,routes=>{if(!model)return;model.boxes=model.boxes.filter(b=>!b.routeId).concat(routes.flatMap(r=>r.boxes));meshKey=null;clashStateKey=analysisKey();clash.invalidate();});
 const equipmentEditor=setupEquipmentEditor(root,items=>{overrides=items;refresh(lang);});
 const clash=setupClashUI(root,()=>model,mep.getRoutes,(value,jump)=>{marker=value;if(!model)return;if(jump&&value){focus=[...value.result.point];pan=[0,0];zoom=8;$('spatialMode').value='full';for(const k of presets.full)active.add(k);syncRange();$('sectionAxis').value='X';syncRange();$('sectionPosition').value=value.result.point[0];$('spatialCanvas').scrollIntoView({block:'center',behavior:'smooth'});}draw();},mep.editRoute,mep.replaceRoute, panels=>{raisedOverride=panels;model.boxes=model.boxes.filter(b=>b.layer!=='raised').concat(panels);meshKey=null;clashStateKey=analysisKey();clash.invalidate();});
 const full=()=>$('spatialMode').value==='full';
 const subfab=()=>$('spatialMode').value==='subfab';
 const bounds=()=>subfab()?[-model.cleanSub-model.utilitySub-.15,0]:full()?[-model.cleanSub-model.utilitySub-.15,model.height+model.penthouse]:[-.65,model.height];
 const inView=b=>(subfab()?b.min[2]<0:full()||(!['context','contextRoof','utility','return','chaseWalls'].includes(b.layer)&&b.min[2]<model.height&&b.max[2]>=-.65));
 const visible=b=>active.has(b.layer)&&inView(b);
 function syncLegend(){const available=new Set(model.boxes.filter(inView).map(b=>b.layer));for(const m of model.members)if(!subfab()||Math.min(m.a[2],m.b[2])<0)available.add(m.layer);for(const el of $('spatialLayers').querySelectorAll('input')){const key=el.dataset.key,exists=available.has(key);el.disabled=!exists;el.checked=exists&&active.has(key);el.closest('label').classList.toggle('legend-unavailable',!exists);el.closest('label').title=exists?'':tr('No geometry in this view','目前視圖尚無此構件或管線');}}
 function applyPreset(){active.clear();for(const k of presets[$('spatialMode').value])active.add(k);for(const el of $('spatialLayers').querySelectorAll('input'))el.checked=active.has(el.dataset.key);zoom=1;focus=null;pan=[0,0];if($('spatialMode').value==='ceiling')pitch=.95;if(subfab())pitch=-.65;draw();}
 $('spatialMode').addEventListener('change',applyPreset);
 for(const id of ['pentHeight','cleanSubHeight','utilitySubHeight','shaftWidth'])$(id).addEventListener('change',()=>refresh(lang));
 const tr=(a,b)=>lang==='zh'?b:a;
 for(const key of Object.keys(labels)){const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');input.type='checkbox';input.dataset.key=key;input.checked=active.has(key);span.dataset.layer=key;const swatch=document.createElement('i');swatch.className='spatial-swatch';swatch.style.backgroundColor=palette[key];swatch.setAttribute('aria-hidden','true');label.append(input,swatch,span);$(key.startsWith('mep-')?'legendMEP':'legendStructure').append(label);input.addEventListener('change',()=>{input.checked?active.add(key):active.delete(key);draw();});}
 const axis=()=>$('sectionAxis').value;
 function syncRange(reset=false){const max=axis()==='X'?model.length:model.width;const s=$('sectionPosition');s.min=axis()==='Y'?-model.shaftWidth:0;s.max=max+(axis()==='Y'?model.shaftWidth:0);if(reset)s.value=max/2;else s.value=Math.max(Number(s.min),Math.min(Number(s.max),Number(s.value)));}
 function paint(c,w,h){c.fillStyle='#101c25';c.fillRect(0,0,w,h);}
 function draw(){if(!model)return;syncLegend();const {length:L,width:W}=model;const [lo,hi]=bounds();
  const at=Number($('sectionPosition').value),a=axis()==='X'?0:1;
  const cut=a===0?[[at,-model.shaftWidth,lo],[at,W+model.shaftWidth,lo],[at,W+model.shaftWidth,hi],[at,-model.shaftWidth,hi]]:[[0,at,lo],[L,at,lo],[L,at,hi],[0,at,hi]];
  if(renderer){const key=$('spatialMode').value+':'+[...active].sort().join(',');if(meshKey!==key){renderer.upload(model.boxes.filter(visible),model.members.filter(m=>active.has(m.layer)&&(!subfab()||Math.min(m.a[2],m.b[2])<0)),palette);meshKey=key;}const ceilingOnly=$('spatialMode').value==='ceiling'&&[...active].every(k=>['panels','grid','ffu'].includes(k));
   renderer.draw({L,W,lo:ceilingOnly?model.ceiling-.05:lo,hi:ceilingOnly?model.ceiling+model.ffuHeight:hi,yaw,pitch,zoom,shaftWidth:ceilingOnly?0:model.shaftWidth,cut:ceilingOnly?null:cut,marker,focus,pan});}
  drawSection(at,a);$('sectionValue').textContent=`${axis()} = ${at.toFixed(2)} m`;
 }
 function drawSection(at,a){const w=section.width,h=section.height;paint(sc,w,h);const span=a===0?model.width:model.length,other=1-a,[lo,hi]=bounds(),s=Math.min((w-180)/(span+2*model.shaftWidth),(h-70)/(hi-lo));const x=v=>45+(w-180-span*s)/2+v*s,y=v=>h-38-(v-lo)*s;sc.strokeStyle='#8ba6b5';sc.strokeRect(x(0),y(hi),span*s,(hi-lo)*s);sc.fillStyle='#c1d6e0';sc.font='13px sans-serif';sc.fillText(`${span.toFixed(2)} m`,x(span/2)-20,h-10);sc.fillText('Z = 0',5,y(0));
  for(const b of sliceBoxes(model,axis(),at)){if(!visible(b))continue;sc.fillStyle=palette[b.layer];sc.fillRect(x(b.min[other]),y(b.max[2]),(b.max[other]-b.min[other])*s,(b.max[2]-b.min[2])*s);}
  for(const m of model.members){if(!active.has(m.layer)||(subfab()&&Math.min(m.a[2],m.b[2])>=0))continue;const d=m.b[a]-m.a[a];sc.strokeStyle=palette[m.layer];sc.fillStyle=palette[m.layer];sc.lineWidth=Math.max(1,m.size*s);if(Math.abs(d)<1e-9){if(Math.abs(at-m.a[a])<=m.size/2){sc.beginPath();sc.moveTo(x(m.a[other]),y(m.a[2]));sc.lineTo(x(m.b[other]),y(m.b[2]));sc.stroke();}}else{const t=(at-m.a[a])/d;if(t>=0&&t<=1){const u=m.a[other]+t*(m.b[other]-m.a[other]),z=m.a[2]+t*(m.b[2]-m.a[2]);sc.fillRect(x(u)-sc.lineWidth/2,y(z)-sc.lineWidth/2,sc.lineWidth,sc.lineWidth);}}}
  if(!subfab()){sc.setLineDash([5,4]);sc.strokeStyle='#6edac7';sc.lineWidth=1;sc.beginPath();sc.moveTo(x(0),y(model.ceiling));sc.lineTo(x(span),y(model.ceiling));sc.stroke();sc.setLineDash([]);sc.fillStyle='#c1d6e0';sc.fillText(`Z = ${model.ceiling.toFixed(2)} m`,x(0),y(model.ceiling)-7);}
  if(marker&&Math.abs(at-marker.result.point[a])<=Math.max(.06,Math.abs(marker.result.region.max[a]-marker.result.region.min[a])/2+.05)){const p=marker.result.point;sc.strokeStyle=marker.color;sc.lineWidth=2;sc.strokeRect(x(p[other])-8,y(p[2])-8,16,16);}
  // Labels occupy a separate right-hand margin, away from cut geometry.
  const bands=subfab()?[[ -model.cleanSub,0,tr('CLEAN SUB-FAB','潔淨回風層')],[lo,-model.cleanSub,tr('UTILITY SUB-FAB','廠務層')]]:full()?[[model.height,hi,tr('PENTHOUSE','屋突機房')],[model.ceiling,model.height,tr('MEZZ.','機電夾層')],[0,model.ceiling,'FAB'],[-model.cleanSub,0,tr('CLEAN SUB-FAB','潔淨回風層')],[lo,-model.cleanSub,tr('UTILITY SUB-FAB','廠務層')]]:[[model.ceiling,model.height,tr('MEZZ.','機電夾層')],[0,model.ceiling,'FAB']];
  sc.font='11px sans-serif';for(const [bottom,top,label] of bands){sc.fillStyle='#b9d2dc';sc.fillText(label,x(span)+model.shaftWidth*s+8,y((bottom+top)/2));}

 }
 function refresh(language){lang=language;const state=getState();if(!state)return;const key=JSON.stringify([state[0].length,state[0].width,state[0].floorToFloor,state[0].z.ceiling,Number($('pentHeight').value),Number($('cleanSubHeight').value),Number($('utilitySubHeight').value),Number($('shaftWidth').value)]);if(geometryKey!==null&&geometryKey!==key){overrides=null;raisedOverride=null;}geometryKey=key;model=buildSpatialModel(...state,{penthouse:$('pentHeight').value,cleanSub:$('cleanSubHeight').value,utilitySub:$('utilitySubHeight').value,shaftWidth:$('shaftWidth').value,equipmentOverrides:overrides});if(raisedOverride)model.boxes=model.boxes.filter(b=>b.layer!=='raised').concat(raisedOverride);for(const id of ['pentHeight','cleanSubHeight','utilitySubHeight'])$(id).value=model[{pentHeight:'penthouse',cleanSubHeight:'cleanSub',utilitySubHeight:'utilitySub'}[id]];for(const span of root.querySelectorAll('[data-layer]'))span.textContent=tr(...labels[span.dataset.layer]);for(const el of root.querySelectorAll('[data-spatial-en]'))el.textContent=tr(el.dataset.spatialEn,el.dataset.spatialZh);$('spatialInfo').textContent=tr(`${model.ffuCount} FFUs · casing height ${model.ffuHeight.toFixed(3)} m (${model.assumedHeight?'assumed':'catalog'}) · ceiling Z ${model.ceiling.toFixed(2)} m · schematic only`,`${model.ffuCount} 台 FFU · 本體高度 ${model.ffuHeight.toFixed(3)} m（${model.assumedHeight?'假設':'型錄'}）· 天花板標高 ${model.ceiling.toFixed(2)} m · 示意模型`);$('shaftWidth').value=model.shaftWidth;$('chaseInfo').textContent=tr(`FAB net width ${model.width.toFixed(2)} m · two ${model.shaftWidth.toFixed(2)} m return chases · total width ${(model.width+2*model.shaftWidth).toFixed(2)} m.`, `FAB 淨寬 ${model.width.toFixed(2)} m・兩側各 ${model.shaftWidth.toFixed(2)} m 回風夾道・總寬 ${(model.width+2*model.shaftWidth).toFixed(2)} m。`);const n=model.schematicCounts;$('schematicEquipmentInfo').textContent=tr(`Illustrative equipment in full model (not sized): MAU ${n.mau}, DCC ${n.dcc}, vacuum pumps ${n.pumps}, scrubbers ${n.scrubbers}. Counts and dimensions are schematic only; not a capacity or redundancy calculation. Only the FFU count follows the actual layout.`,`完整模型的示意設備（未選型計算）：MAU ${n.mau} 台、DCC ${n.dcc} 組、真空泵 ${n.pumps} 台、洗滌設備 ${n.scrubbers} 台。數量與尺寸僅為示意，未驗證容量或備援；僅 FFU 台數依實際配置。`);model.boxes.push(...mep.refresh(model,lang).flatMap(r=>r.boxes));meshKey=null;if(!renderer)$('spatialInfo').textContent+=tr(' · WebGL unavailable; section remains usable.',' · WebGL 無法使用；仍可查看剖面。');syncRange();equipmentEditor.refresh(model,lang);clash.refresh(lang);const nextAnalysisKey=analysisKey();if(clashStateKey!==nextAnalysisKey){clashStateKey=nextAnalysisKey;clash.invalidate();}else draw();}
 $('sectionAxis').addEventListener('change',()=>{if(model){syncRange(true);draw();}});$('sectionPosition').addEventListener('input',draw);
 for(const [id,fn] of [['rotateLeft',()=>yaw-=.25],['rotateRight',()=>yaw+=.25],['tiltUp',()=>pitch=Math.min(1.55,pitch+.15)],['tiltDown',()=>pitch=Math.max(-1.55,pitch-.15)],['zoomIn',()=>zoom=Math.min(40,zoom*1.15)],['zoomOut',()=>zoom=Math.max(.5,zoom/1.15)],['resetView',()=>{yaw=-.65;pitch=.55;zoom=1;focus=null;pan=[0,0];}]])$(id).addEventListener('click',()=>{fn();draw();});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.2,Math.min(40,zoom*Math.exp(-e.deltaY*.001)));draw();},{passive:false});
 canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,e.button===1||e.button===2||e.shiftKey||$('cameraPan').checked];canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(drag[2]){pan[0]+=2*dx/canvas.clientWidth;pan[1]-=2*dy/canvas.clientHeight;}else{yaw+=dx*.008;pitch=Math.max(-1.55,Math.min(1.55,pitch+dy*.008));}drag=[e.clientX,e.clientY,drag[2]];draw();});for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);

 return {refresh,getModel:()=>model,getRoutes:mep.getRoutes,getClashReport:clash.getReport,getClashRecord:()=>clash.getRecord(),getClashHistoryCSV:()=>clash.getHistoryCSV(),getOpenClashes:()=>clash.getOpenIssues(),getCanvas:()=>canvas};
}

// STEP 06: orthogonal centreline routing; all dimensions in metres.
export const SYSTEMS={mau:{name:['Make-up air duct','MAU 補風管'],shape:'rect',size:[.8,.5],color:'#45c5b0'},exhaust:{name:['Process exhaust','製程排氣管'],shape:'rect',size:[.6,.4],color:'#b79ae8'},cws:{name:['Chilled water supply','冰水供水'],shape:'round',size:[.2,.2],color:'#528ee5'},cwr:{name:['Chilled water return','冰水回水'],shape:'round',size:[.2,.2],color:'#8ecdf6'},fire:{name:['Fire protection','消防管線'],shape:'round',size:[.12,.12],color:'#e66b70'},tray:{name:['Cable tray','電纜架'],shape:'rect',size:[.45,.15],color:'#d5ac65'}};
// Additional systems are illustrative, not hydraulic or process design sizes.
Object.assign(SYSTEMS,{
 chw5s:{name:['5°C CHW supply','5°C 冰水供水'],shape:'round',size:[.18,.18],color:'#375cb8'},
 chw5r:{name:['5°C CHW return','5°C 冰水回水'],shape:'round',size:[.18,.18],color:'#617bd2'},
 warms:{name:['35°C warm water supply','35°C 溫水供水'],shape:'round',size:[.12,.12],color:'#e69a53'},
 warmr:{name:['Warm water return','溫水回水'],shape:'round',size:[.12,.12],color:'#c27a42'},
 pcws:{name:['PCW supply','製程冷卻水供水'],shape:'round',size:[.22,.22],color:'#59c4ef'},
 pcwr:{name:['PCW return','製程冷卻水回水'],shape:'round',size:[.22,.22],color:'#93d9ee'},
 upw:{name:['UPW distribution','超純水分配'],shape:'round',size:[.14,.14],color:'#38a9c6'},
 gas:{name:['Process gas (schematic)','製程氣體（示意）'],shape:'round',size:[.08,.08],color:'#e3d35e'},
 vacuum:{name:['Vacuum piping','真空管線'],shape:'round',size:[.18,.18],color:'#8063ad'},
 drain:{name:['Process drainage','製程排水'],shape:'round',size:[.25,.25],color:'#af896a'},
 utilitywater:{name:['Utility water main','公用水主幹'],shape:'round',size:[.45,.45],color:'#3c9a9e'}
});
SYSTEMS.cws.name=['12°C CHW supply','12°C 冰水供水'];SYSTEMS.cwr.name=['12°C CHW return','12°C 冰水回水'];
export function buildRoute(input,bounds){
 const {id,system,order='XY',shape=SYSTEMS[system]?.shape}=input;
 if(!SYSTEMS[system]||!['XY','YX'].includes(order)||!['rect','round'].includes(shape))throw Error('Invalid route type');
 const number=v=>v===''||v==null?NaN:Number(v), start=input.start.map(number),end=input.end.map(number),w=number(input.width),h=shape==='round'?w:number(input.height),clearance=number(input.clearance);
 if(start.length!==3||end.length!==3||![...start,...end,w,h,clearance].every(Number.isFinite)||w<=0||h<=0||clearance<0)throw Error('Enter finite coordinates, positive dimensions and nonnegative clearance');
 // Horizontal legs at start elevation, then vertical riser at destination.
 const points=[start],cursor=[...start];
 const manual=input.waypoints!=null;
 if(manual){if(!Array.isArray(input.waypoints)||input.waypoints.length>100)throw Error('Maximum 100 intermediate nodes');for(const raw of [...input.waypoints,end]){const p=raw.map(number);if(p.length!==3||!p.every(Number.isFinite))throw Error('Invalid waypoint');const changes=p.filter((v,j)=>Math.abs(v-cursor[j])>1e-8).length;if(changes!==1)throw Error('Each manual segment must change exactly one coordinate');for(let j=0;j<3;j++)if(Math.abs(p[j]-cursor[j])<=1e-8)p[j]=cursor[j];points.push(p);cursor.splice(0,3,...p);}}
 else for(const axis of [...order.split('').map(x=>x==='X'?0:1),2]){if(Math.abs(cursor[axis]-end[axis])>1e-8){cursor[axis]=end[axis];points.push([...cursor]);}}
 if(points.length<2)throw Error('Start and end must differ');
 let length=0;const boxes=[];
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],axis=a.findIndex((v,j)=>v!==b[j]);length+=Math.abs(b[axis]-a[axis]);const cross=axis===0?[0,w/2,h/2]:axis===1?[w/2,0,h/2]:[w/2,h/2,0];const min=a.map((v,j)=>Math.min(v,b[j])-cross[j]),max=a.map((v,j)=>Math.max(v,b[j])+cross[j]);
 // Conservative square elbow envelope at internal junctions; no hydraulic fitting sizing.
 if(min.some((v,j)=>v<bounds.min[j]-1e-8||max[j]>bounds.max[j]+1e-8))throw Error('Route envelope exceeds model limits');
 boxes.push({id:`${id}-segment-${i}`,routeId:id,layer:'mep-'+system,min,max,shape,axis,kind:'segment'});
 if(i<points.length-1){const r=Math.max(w,h)/2, p=b, mn=p.map(v=>v-r),mx=p.map(v=>v+r);if(mn.some((v,j)=>v<bounds.min[j]-1e-8||mx[j]>bounds.max[j]+1e-8))throw Error('Bend envelope exceeds model limits');boxes.push({id:`${id}-bend-${i}`,routeId:id,layer:'mep-'+system,min:mn,max:mx,shape:'rect',kind:'bend'});}
 }
 return {id,system,order,shape,start,end,width:w,height:h,clearance,length,points,boxes,waypoints:manual?points.slice(1,-1):null,anchor:input.anchor||null};
}
export function routeBounds(model){return {min:[0,-(model.shaftWidth||0),-model.cleanSub-model.utilitySub],max:[model.length,model.width+(model.shaftWidth||0),model.height+model.penthouse]};}
// Anchor the illustrative supply duct on the actual generated MAU casing face.
// The terminal is an open discharge into the return shaft, not a connection to every FFU.
const waterPorts={cws:.15,cwr:.29,chw5s:.43,chw5r:.57,warms:.71,warmr:.85};
function portSide(b,system){const side=b.outlet||'-Y';return system in waterPorts?(side.endsWith('Z')?'+Y':(side.startsWith('-')?'+':'-')+side.slice(1)):side;}
const portAxis=side=>'XYZ'.indexOf(side.at(-1));
export function outlet(b,system='mau'){const p=b.min.map((v,i)=>(v+b.max[i])/2);const side=portSide(b,system),axis=portAxis(side);p[axis]=side.startsWith('-')?b.min[axis]:b.max[axis];if(system in waterPorts)p[1-axis]=b.min[1-axis]+(b.max[1-axis]-b.min[1-axis])*waterPorts[system];return p;}
export function anchoredInput(input,model){if(!input.anchor)return input;const b=model.boxes.find(b=>b.id===input.anchor&&b.layer==='hvac');if(!b)throw Error('Connected equipment is missing');const start=outlet(b,input.system),end=input.end.map(Number);const side=portSide(b,input.system),axis=portAxis(side),sign=side.startsWith('-')?-1:1;if(input.waypoints!=null)return {...input,start};const delta=end.map((v,i)=>v-start[i]);if(input.system==='mau'&&axis<2&&delta[axis]*sign>0&&Math.abs(delta[1-axis])<1e-8&&delta[2]<-1e-8)return {...input,start,waypoints:[[end[0],end[1],start[2]]]};if(delta[axis]*sign>0&&delta.every((v,i)=>i===axis||Math.abs(v)<1e-8))return {...input,start,waypoints:[]};const lead=[...start];lead[axis]+=sign*Math.max(Number(input.width),Number(input.height)||Number(input.width),.3);if(input.system==='mau'&&side==='-Z'&&Number.isFinite(model.belowTruss)){const corridorZ=model.ceiling+model.belowTruss*.65;if(corridorZ<lead[2]&&corridorZ>end[2]+Math.max(Number(input.width),Number(input.height)))lead[2]=corridorZ;}const points=[lead],cursor=[...lead];for(const a of (axis===2?[0,1,2]:[axis,1-axis,2])){if(Math.abs(cursor[a]-end[a])>1e-8){cursor[a]=end[a];points.push([...cursor]);}}return {...input,start,waypoints:points.slice(0,-1)};}
export function buildConnectedRoute(input,model){const r=buildRoute(anchoredInput(input,model),routeBounds(model));if(input.anchor){const b=model.boxes.find(b=>b.id===input.anchor),side=portSide(b,input.system),axis=portAxis(side),sign=side.startsWith('-')?-1:1;const d=r.points[1].map((v,i)=>v-r.start[i]);if(d[axis]*sign<=0||d.some((v,i)=>i!==axis&&Math.abs(v)>1e-8))throw Error('First segment must leave the equipment port outward');const transverse=[0,1,2].filter(i=>i!==axis);const dims=[r.width,r.height];if(transverse.some((i,j)=>r.start[i]-dims[j]/2<b.min[i]-1e-8||r.start[i]+dims[j]/2>b.max[i]+1e-8))throw Error('Duct exceeds port face');}if(input.waypoints==null)r.waypoints=null;return r;}
export function demoMAURoute(model){const b=model.boxes.find(b=>b.layer==='hvac'&&b.equipmentType==='MAU');if(!b)throw Error('MAU outlet unavailable');const start=outlet(b),shaft=model.shaftWidth;const left=start[1]<model.width/2;const targetY=start[1]<0||start[1]>model.width?start[1]:left?-shaft/2:model.width+shaft/2;return {id:'demo-mau',system:'mau',shape:'rect',order:'YX',anchor:b.id,start,end:[start[0],targetY,model.ceiling+Math.min(.8,(model.height-model.ceiling)*.22)],width:Math.min(.8,shaft*.4,b.max[0]-b.min[0],b.max[1]-b.min[1]),height:Math.min(.5,shaft*.4,b.max[2]-b.min[2],b.max[1]-b.min[1]),clearance:.15};}
// Floor-specific demonstration: geometry only, no flow/pressure/sizing claim.
export function demoRoutes(model,dense=false){
 const L=model.length,W=model.width,z=model.ceiling,gap=model.height-z,C=model.cleanSub,U=model.utilitySub;
 const result=[];
 const route=(id,system,points,extra={})=>{const s=SYSTEMS[system],size=Math.min(s.size[0],L*.035,W*.035,gap*.12,C*.12,U*.12);const h=s.shape==='round'?size:Math.min(s.size[1],gap*.12,C*.12,U*.12);const clean=points.filter((p,i)=>!i||p.some((v,j)=>Math.abs(v-points[i-1][j])>1e-8));result.push({id:'demo-'+id,system,shape:s.shape,order:'XY',width:size,height:h,clearance:.15,start:clean[0],end:clean.at(-1),waypoints:clean.slice(1,-1),...extra});};
 const first=demoMAURoute(model);result.push(first);

 // Penthouse: separate water circuits at illustrative ports of MAU.
 const mau=model.boxes.find(b=>b.id===first.anchor);
 const water=(b,system,id,targetZ)=>{const start=outlet(b,system),side=portSide(b,system),axis=side.endsWith('X')?0:1,sign=side.startsWith('-')?-1:1;const end=[...start];end[axis]=sign>0?(axis===0?L*.94:W+model.shaftWidth*.65):(axis===0?L*.06:-model.shaftWidth*.65);if(!dense&&b.equipmentType==='MAU')end[axis]=start[axis]+sign*.65;end[2]=targetZ;const s=SYSTEMS[system],size=Math.min(s.size[0],(b.max[1-axis]-b.min[1-axis])*.2,b.max[2]-b.min[2],gap*.1);result.push({id:'demo-'+id,system,shape:'round',order:'XY',width:size,height:size,clearance:.15,start,end,anchor:b.id});};
 for(const [i,sys] of ['cws','cwr','chw5s','chw5r','warms','warmr'].entries())water(mau,sys,'pent-'+sys,model.height+model.penthouse*(.45+i*.055));
 // Mezzanine: DCC water circuits, overhead fire main and cable tray.
 for(const b of model.boxes.filter(b=>b.equipmentType==='DCC'))for(const [i,sys] of ['cws','cwr'].entries())water(b,sys,'mezz-'+b.id+'-'+sys,z+gap*(.43+i*.13));
 const mz=z+gap*.30, tz=z+gap*.66;
 route('mezz-fire-main','fire',[[L*.08,W*.18,mz],[L*.92,W*.18,mz],[L*.92,W*.80,mz]]);
 for(const x of [.28,.58,.78])route('mezz-fire-branch-'+x,'fire',[[L*x,W*.18,mz],[L*x,W*.76,mz]]);
 route('mezz-tray','tray',[[L*.1,W*.82,(dense?tz:z+gap*.48)],[L*.86,W*.82,(dense?tz:z+gap*.48)],[L*.86,W*.55,(dense?tz:z+gap*.48)]]);
 // Clean Sub-FAB: differentiated distribution headers just below waffle ribs.
 const headers=[['pcws',dense?.16:.12,.27],['pcwr',.22,.35],['upw',.32,.22],['gas',.42,dense?.18:.25],['vacuum',.58,.40],['exhaust',.68,.52],['drain',.79,.68],['tray',.88,.25]];
 const headerMap={};for(const [sys,y,f] of headers){const h=-Math.max(.78,C*f);headerMap[sys]={y:W*y,z:h};route('clean-'+sys+'-main',sys,[[L*.06,W*y,h],[L*.93,W*y,h]]);}
 // Three representative tool-service takeoffs, where tools exist; terminate at their base.
 const tools=model.boxes.filter(b=>/^tool-/.test(b.id));const selected=tools.length?[tools[0],tools[Math.floor(tools.length/2)],tools.at(-1)].filter((b,i,a)=>a.indexOf(b)===i):[];
 for(const [i,b] of (dense?selected:selected.slice(0,1)).entries()){const x=(b.min[0]+b.max[0])/2,y=(b.min[1]+b.max[1])/2;for(const [j,sys] of (dense?['pcws','pcwr','exhaust']:['pcws']).entries()){const h=headerMap[sys],xx=Math.min(L*.92,Math.max(L*.08,x+(j-1)*Math.min(.35,L*.01)));route('clean-tool-'+i+'-'+sys,sys,[[xx,h.y,h.z],[xx,y,h.z],[xx,y,b.min[2]]]);}}
 // Utility: larger headers and risers, not copies of upper-floor branches.
 const uz=-C-U*.42, exz=-C-U*.22, dz=-C-U*.68;
 route('utility-vacuum-main','vacuum',[[L*.08,W*.22,uz],[L*.92,W*.22,uz]]);
 route('utility-water-main','utilitywater',[[L*.07,W*.13,(dense?uz:uz-.6)],[L*.92,W*.13,(dense?uz:uz-.6)],[L*.92,W*.48,(dense?uz:uz-.6)]]);
 route('utility-exhaust-main','exhaust',[[L*.08,W*.76,exz],[L*.92,W*.76,exz]],{width:Math.min(1.2,L*.035,W*.035),height:Math.min(.7,U*.18)});
 route('utility-drain-main','drain',[[L*.08,W*.84,dz],[L*.92,W*.84,dz],[L*.92,W*.60,dz]],{width:Math.min(.45,W*.025,L*.025)});
 route('utility-tray','tray',[[L*.15,W*.45,-C-U*.16],[L*.85,W*.45,-C-U*.16],[L*.85,W*.22,-C-U*.16]]);
 for(const [sys,x,target] of [['vacuum',.19,uz],['exhaust',.38,exz],['drain',.65,dz]]){const h=headerMap[sys];route('riser-'+sys,sys,[[L*x,h.y,h.z],[L*x,h.y,target],[L*x,sys==='exhaust'?W*.76:sys==='drain'?W*.84:W*.22,target]]);}
 // Illustrative equipment-side connections; no process-gas network or treatment capacity is implied.
 for(const b of model.boxes.filter(b=>/^scrubber-|^pump-/.test(b.id)&&(dense||b.id.endsWith('-0')))){const x=(b.min[0]+b.max[0])/2,y=(b.min[1]+b.max[1])/2,sys=b.id.startsWith('pump')?'vacuum':'exhaust',h=sys==='vacuum'?uz:exz;route('utility-'+b.id,sys,[[x,sys==='vacuum'?W*.22:W*.76,h],[x,y,h],[x,y,b.max[2]]]);}
 return result;
}

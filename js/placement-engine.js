// Select a regular lattice: one empty cell along each row and one empty row between rows.
// Compare the four parity phases using capacity first, then target-band proximity.
export function spacedCandidates(allowed, columns, options = {}) {
    const {pitchY=1,yOffset=0,bands=[],width=0,desired=Infinity}=options;
    const distance=r=>{const y=yOffset+(r+.5)*pitchY;return bands.length?Math.min(...bands.map(b=>Math.abs(y-b))):Math.abs(y-width/2);};
    const phases=[];
    for(let ry=0;ry<2;ry++) for(let cx=0;cx<2;cx++) {
        const ids=[...allowed].filter(id=>Math.floor(id/columns)%2===ry && (id%columns)%2===cx);
        const ranked=ids.slice().sort((a,b)=>distance(Math.floor(a/columns))-distance(Math.floor(b/columns))||a-b);
        const n=Math.min(desired,ranked.length);
        const score=n?ranked.slice(0,n).reduce((sum,id)=>sum+distance(Math.floor(id/columns)),0)/n:Infinity;
        phases.push({ids,usable:n,score});
    }
    phases.sort((a,b)=>b.usable-a.usable||a.score-b.score||b.ids.length-a.ids.length);
    return phases[0].ids;
}
export function planPlacement(allowed, columns, count, options = {}) {
    const {pitchY=1,yOffset=0,bands=[],width=0}=options;
    const rows=new Map();
    for(const id of spacedCandidates(allowed,columns,{...options,desired:count})) {const r=Math.floor(id/columns);if(!rows.has(r))rows.set(r,[]);rows.get(r).push(id);}
    const distance=r=>{const y=yOffset+(r+.5)*pitchY;return bands.length?Math.min(...bands.map(b=>Math.abs(y-b))):Math.abs(y-width/2);};
    const order=[...rows.keys()].sort((a,b)=>distance(a)-distance(b)||a-b);
    const result=[];
    for(const r of order){const ids=rows.get(r).sort((a,b)=>a-b);if(result.length>=count)break;result.push(...ids);if(result.length>=count)break;}
    return result;
}
export function coverageMetrics(layout,count) {
    const {length,width,height,targetACH,ffuLength,ffuWidth,columns,rows,equipment,designAirflow}=layout;
    const area=length*width;
    const fl=Number(equipment.filter_length_mm)/1000, fw=Number(equipment.filter_width_mm)/1000;
    const outerArea=fl>0&&fw>0&&fl<=ffuLength+1e-8&&fw<=ffuWidth+1e-8?fl*fw:null;
    const effective=Number(equipment.effective_filter_area_m2);
    const filterArea=effective>0&&effective<=(outerArea??ffuLength*ffuWidth)+1e-8?effective:outerArea;
    const coverageBasis=filterArea===null?null:effective>0&&filterArea===effective?"effective":"outer";
    const volume=area*height;
    const requiredUnitFlow=count>0&&volume>0&&targetACH>0?volume*targetACH/count:null;
    const min=Number(equipment.catalog_airflow_min_m3h??equipment.airflow_min_m3h),max=Number(equipment.catalog_airflow_max_m3h??equipment.airflow_max_m3h);
    const validRange=min>0&&max>=min;
    return {coverageBasis,occupancy:100*count/(columns*rows),casing:100*count*ffuLength*ffuWidth/area,
      filterTotal:filterArea===null?null:count*filterArea,filterCoverage:filterArea===null?null:100*count*filterArea/area,
      requiredUnitFlow,requiredVelocity:requiredUnitFlow===null||filterArea===null?null:requiredUnitFlow/(3600*filterArea),
      nominalACH:volume>0&&designAirflow>0?count*designAirflow/volume:null,flowMin:validRange?min:null,flowMax:validRange?max:null};
}
// Hypothetical tool rows, not actual project equipment or obstruction data; metres.
export function processGeometry(length,width) {
    const tools=[],rails=[],equipmentBands=[],aisleBands=[];
    for(let y=3;y+3<width;y+=6){
      if(length<5) continue;
      equipmentBands.push(y+.9);
      rails.push({x1:1,x2:length-1,y:y-.7});
      for(let x=2;x+3<length;x+=5){tools.push({x,y,length:2.6,width:1.8,efem:{x,y:y-.65,length:1.1,width:.65},foup:{x:x+.3,y:y-1.05,length:.5,width:.4}});}
    }
    for(let i=0;i<equipmentBands.length;i++){const left=i===0?0:equipmentBands[i-1]+.9;const right=equipmentBands[i]-.9;aisleBands.push((left+right)/2);}
    if(equipmentBands.length) aisleBands.push((equipmentBands.at(-1)+.9+width)/2);
    return {tools,rails,equipmentBands,aisleBands};
}
// Choose the smallest count satisfying both nominal design references, if feasible.
// No invented variable-speed operating points: fallback preserves airflow sizing.
export function selectCount(layout, required, capacity) {
    const m=coverageMetrics(layout,1);
    const fallback={count:Math.min(required,capacity),mode:'airflow-fallback'};
    if(!(m.filterCoverage>0 && m.nominalACH>0 && layout.targetACH>=60 && layout.targetACH<=90)) return fallback;
    const lower=Math.max(required,Math.ceil(20/m.filterCoverage-1e-9));
    const upper=Math.min(capacity,Math.floor(30/m.filterCoverage+1e-9),Math.floor(90/m.nominalACH+1e-9));
    if(lower<=upper) return {count:lower,mode:'joint'};
    return fallback;
}

// Uniform area sampling; bounded sample count, no fluid simulation.
export function distributionMetrics(length,width,positions) {
    if (!(length>0 && width>0) || !positions.length) return {mean:null,p95:null,max:null,samples:0};
    let nx=Math.min(10000,Math.ceil(length/.5)), ny=Math.min(10000,Math.ceil(width/.5));
    if(nx*ny>10000){const scale=Math.sqrt(10000/(nx*ny));nx=Math.max(1,Math.floor(nx*scale));ny=Math.max(1,Math.floor(ny*scale)); if(nx*ny>10000) {if(nx>=ny) nx=Math.floor(10000/ny); else ny=Math.floor(10000/nx);}}
    const distances=[];
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) {
        const x=(i+.5)*length/nx,y=(j+.5)*width/ny;
        let min=Infinity;
        for(const p of positions){const d=(x-p.x)**2+(y-p.y)**2;if(d<min)min=d;}
        distances.push(Math.sqrt(min));
    }
    distances.sort((a,b)=>a-b);
    return {mean:distances.reduce((a,b)=>a+b,0)/distances.length,p95:distances[Math.ceil(.95*distances.length)-1],max:distances.at(-1),samples:distances.length};
}

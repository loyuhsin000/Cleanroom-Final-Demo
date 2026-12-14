/* STEP 01: FAB geometry only. All dimensions are metres.
   Engineering coordinates: X=room length, Y=room width, Z=vertical.
   Structural dimensions are editable schematic envelopes, not engineered sections. */
export const FAB_DEFAULTS = Object.freeze({
    roomLength: 40, roomWidth: 25, roomHeight: 4, floorToFloor: 8,
    raisedFloor: 0.9, deckThickness: 0.15, spanDirection: "short",
    trussSpacing: 8, trussDepth: 1.5, chordWidth: 0.30,
    chordHeight: 0.30, webSize: 0.20, panelLength: 2.5
});
const MAX_BAYS = 100;
const EPS = 1e-9;

export function calculateFABGeometry(input) {
    const positive = ["roomLength", "roomWidth", "roomHeight", "floorToFloor", "trussSpacing",
        "trussDepth", "chordWidth", "chordHeight", "webSize", "panelLength"];
    const nonnegative = ["raisedFloor", "deckThickness"];
    const finite = value => typeof value === "number" && Number.isFinite(value);
    const errors = [];
    if (!positive.every(key => finite(input[key]) && input[key] > 0) ||
        !nonnegative.every(key => finite(input[key]) && input[key] >= 0) ||
        !["short", "long"].includes(input.spanDirection)) return { valid: false, errors: ["dimensions"] };
    const {roomLength: length, roomWidth: width, roomHeight: clearHeight, floorToFloor,
        raisedFloor, deckThickness, spanDirection, trussSpacing, trussDepth,
        chordWidth, chordHeight, webSize, panelLength} = input;
    const spanAxis = (spanDirection === "short" ? length <= width : length >= width) ? "X" : "Y";
    const span = spanAxis === "X" ? length : width;
    const run = spanAxis === "X" ? width : length;
    const bayCount = Math.ceil(run / trussSpacing);
    const panelCount = Math.ceil(span / panelLength);
    const ceilingZ = raisedFloor + clearHeight;
    const deckBottomZ = floorToFloor - deckThickness;
    const trussBottomZ = deckBottomZ - trussDepth;
    const area = length * width, volume = area * clearHeight;
    if (![area, volume, ceilingZ, deckBottomZ, trussBottomZ].every(Number.isFinite) || area <= 0 || volume <= 0) errors.push("dimensions");
    if (trussBottomZ < ceilingZ - EPS) errors.push("height");
    if (2 * chordHeight >= trussDepth - EPS || webSize > trussDepth - 2 * chordHeight + EPS) errors.push("members");
    if (!Number.isSafeInteger(bayCount) || !Number.isSafeInteger(panelCount) || bayCount < 1 || panelCount < 1 || bayCount > MAX_BAYS || panelCount > MAX_BAYS) errors.push("limit");
    if (errors.length) return { valid: false, errors };
    const spacing = run / bayCount, actualPanel = span / panelCount;
    if (chordWidth > spacing + EPS || webSize > spacing + EPS || webSize > actualPanel + EPS) return { valid: false, errors: ["members"] };
    const geometry = {
        length, width, clearHeight, floorToFloor, raisedFloor, deckThickness, spanDirection,
        spanAxis, span, run, targetSpacing: trussSpacing, spacing, bayCount, count: bayCount + 1,
        trussDepth, chordWidth, chordHeight, webSize, targetPanelLength: panelLength,
        panels: panelCount, actualPanel, area, volume, overhead: floorToFloor - ceilingZ,
        belowDeck: deckBottomZ - ceilingZ, belowTruss: Math.max(0, trussBottomZ - ceilingZ),
        trussPositions: Array.from({ length: bayCount + 1 }, (_, i) => run * i / bayCount),
        panelPositions: Array.from({ length: panelCount + 1 }, (_, i) => span * i / panelCount),
        z: { structuralFloor: 0, finishedFloor: raisedFloor, ceiling: ceilingZ,
            trussBottom: trussBottomZ, trussTop: deckBottomZ, deckBottom: deckBottomZ, upperDatum: floorToFloor }
    };
    const warnings = [];
    if (span < 25 || span > 50) warnings.push("spanWarning");
    if (geometry.belowTruss <= EPS) warnings.push("zeroClearance");
    return { valid: true, geometry, warnings };
}

const copy = {
    en: {
        structure: "Structural Configuration · Steel Truss", geometry: "Calculated Geometry",
        floorToFloor: "Floor-to-Floor Height (m)", raisedFloor: "Raised Floor Height (m)",
        direction: "Truss Span Direction", short: "Short Direction", long: "Long Direction",
        deckThickness: "Upper Deck Thickness (m)", trussSpacing: "Target Truss Spacing (m)",
        trussDepth: "Truss Overall Depth (m)", chordWidth: "Chord Envelope Width (m)",
        chordHeight: "Chord Envelope Height (m)", webSize: "Web Member Envelope Size (m)", panelLength: "Target Panel Length (m)",
        area: "Room Area", volume: "Clear Room Volume", overhead: "Services & Structure Zone", belowDeck: "Clearance Below Deck",
        belowTruss: "Clearance Below Truss", span: "Truss Span", spacing: "Actual Truss Spacing", count: "Truss Count", panels: "Panels per Truss", actualPanel: "Actual Panel Length",
        assumptions: "FAB-level schematic with perimeter supports. Member sizes, spacing and deck thickness are editable modeling assumptions, not structural design values.",
        reference: "Reference: 2019 high-tech semiconductor fab structural design article, 46(6), pp. 30–31 (DOI in README). Typical cited truss span: 25–50 m. No structural, vibration or load verification is performed.",
        plan: "FAB Structural Plan · Schematic", section: "FAB Vertical Section · Schematic", reset: "Reset Geometry Defaults",
        valid: "Geometry inputs are consistent. FFU installation and duct clearance are not yet verified.",
        dimensions: "Enter finite positive dimensions; raised floor and deck thickness may be zero.", height: "The truss extends below the cleanroom ceiling. Check vertical dimensions.",
        members: "Member envelopes do not fit within the truss depth, spacing or panel length.", limit: "Maximum 100 bays and 100 panels per truss for this prototype.",
        spanWarning: "Span is outside the 25–50 m literature reference range; project-specific verification is required.", zeroClearance: "No continuous clearance below the truss.",
        deck: "Upper deck", truss: "Steel truss", free: "Clearance below truss", clean: "Cleanroom clear height", raised: "Raised floor", perimeter: "Perimeter supports assumed", figureNote: "Illustrative geometry · not a construction detail"
    },
    zh: {
        structure: "結構設定 · 鋼構桁架", geometry: "幾何計算結果",
        floorToFloor: "樓層高度 (m)", raisedFloor: "高架地板高度 (m)", direction: "桁架跨度方向", short: "短向", long: "長向",
        deckThickness: "上方樓板厚度 (m)", trussSpacing: "目標桁架間距 (m)", trussDepth: "桁架總深度 (m)", chordWidth: "弦桿外包寬度 (m)", chordHeight: "弦桿外包高度 (m)", webSize: "腹桿外包尺寸 (m)", panelLength: "目標節間長度 (m)",
        area: "室內面積", volume: "室內有效體積", overhead: "設備與結構空間", belowDeck: "樓板下方淨高", belowTruss: "桁架下方淨高", span: "桁架跨度", spacing: "實際桁架間距", count: "桁架數量", panels: "每組桁架節間數", actualPanel: "實際節間長度",
        assumptions: "FAB 生產層概念模型，假設外圍支承。構件尺寸、間距與樓板厚度均為可修改的幾何建模假設，並非結構設計值。",
        reference: "參考：栗正暐、黃宣諭（2019），高科技半導體廠結構設計之關鍵考量，46(6)，第 30–31 頁。文獻所述常見桁架跨度 25–50 m。未驗證結構、振動或載重。",
        plan: "桁架平面 · 示意", section: "垂直剖面 · 示意", reset: "恢復預設空間參數",
        valid: "幾何輸入一致；尚未驗證 FFU 安裝及風管淨空。", dimensions: "請輸入有限的正數尺寸，高架地板與樓板厚度可為零。", height: "桁架底部低於無塵室天花板，請確認垂直尺寸。", members: "構件外包尺寸超出桁架深度、間距或節間長度。", limit: "本原型每方向最多 100 跨、每組桁架最多 100 節間。",
        spanWarning: "跨度超出文獻參考範圍 25–50 m，需依個案驗證。", zeroClearance: "桁架下方沒有連續淨空。",
        deck: "上方樓板", truss: "鋼構桁架", free: "桁架下方淨高", clean: "無塵室淨高", raised: "高架地板", perimeter: "假設外圍支承", figureNote: "初步幾何示意 · 非施工詳圖"
    }
};

const ns = "http://www.w3.org/2000/svg";
function node(tag, attrs, text) {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
    if (text !== undefined) el.textContent = text;
    return el;
}
// Style B-Dark: shared figure language; illustration only, no engineering state changes.
const ink = { light: '#d8e7ed', muted: '#9cb2bf', line: '#7693a3', teal: '#76d8c8', steel: '#9eb7c8', amber: '#e3b77e' };
const dim = n => `${Number(n.toFixed(2))} m`;
function add(svg, tag, attrs, text) { svg.append(node(tag, attrs, text)); }
function line(svg,x1,y1,x2,y2,attrs={}) { add(svg,'line',{x1,y1,x2,y2,stroke:ink.line,'stroke-width':.8,...attrs}); }
function label(svg,x,y,text,attrs={}) { add(svg,'text',{x,y,fill:ink.light,'font-size':12,...attrs},text); }
function defs(svg, prefix) {
    const d=node('defs',{});
    for(const [name,a,b] of [['steel','#9db6c6','#3b5669'],['clean','#224d50','#142c36'],['space','#493b32','#292d31'],['floor','#3a4b58','#1d2c36'],['plan','#1a3541','#13232e']]) {
        const grad=node('linearGradient',{id:`${prefix}-${name}`,x1:'0%',y1:'0%',x2:'0%',y2:'100%'});
        grad.append(node('stop',{offset:'0%','stop-color':a}),node('stop',{offset:'100%','stop-color':b})); d.append(grad);
    }
    svg.append(d);
}
function dimension(svg,x1,y1,x2,y2,text,vertical=false) {
    line(svg,x1,y1,x2,y2,{stroke:ink.muted});
    const tick=vertical?[[x1-4,y1,x1+4,y1],[x2-4,y2,x2+4,y2]]:[[x1,y1-4,x1,y1+4],[x2,y2-4,x2,y2+4]];
    tick.forEach(a=>line(svg,...a,{stroke:ink.muted}));
    const x=(x1+x2)/2,y=(y1+y2)/2;
    label(svg,vertical?x-7:x,vertical?y:y-7,text,{'font-size':13,fill:ink.muted,'text-anchor':'middle',...(vertical?{transform:`rotate(-90 ${x-7} ${y})`}:{})});
}
function drawPlan(svg, g, t) {
    svg.setAttribute('viewBox','0 0 520 410');
    svg.replaceChildren(node('title',{id:'fabPlanTitle'},t.plan)); defs(svg,'fabp');
    const k=Math.min(432/g.length,270/g.width), w=g.length*k,h=g.width*k,x=(520-w)/2,y=44+(270-h)/2;
    add(svg,'rect',{x,y,width:w,height:h,rx:1,fill:'url(#fabp-plan)',stroke:ink.line,'stroke-width':1});
    // True plan positions and projected chord widths; perimeter support marks are schematic.
    for(const pos of g.trussPositions) {
        const p=pos*k, alongX=g.spanAxis==='X', b=g.chordWidth*k;
        const r=alongX?{x,y:y+p-b/2,width:w,height:b}:{x:x+p-b/2,y,width:b,height:h};
        add(svg,'rect',{...r,fill:'url(#fabp-steel)',stroke:'#b1c8d4','stroke-width':.45});
        const ends=alongX?[[x,y+p],[x+w,y+p]]:[[x+p,y],[x+p,y+h]];
        for(const [ex,ey] of ends) add(svg,'rect',{x:ex-2.7,y:ey-2.7,width:5.4,height:5.4,rx:.7,fill:'#adc2d0',stroke:'#172630','stroke-width':.6});
    }
    // Overall dimensions on independent dimension lines, no labels over the equipment.
    line(svg,x,y-5,x,y-18); line(svg,x+w,y-5,x+w,y-18); dimension(svg,x,y-15,x+w,y-15,dim(g.length));
    line(svg,x-5,y,x-18,y); line(svg,x-5,y+h,x-18,y+h); dimension(svg,x-15,y,x-15,y+h,dim(g.width),true);
    label(svg,260,337,`${t.span}: ${dim(g.span)} · ${g.spanAxis}`,{'text-anchor':'middle','font-size':17,'font-weight':600,fill:ink.teal});
    label(svg,260,359,`${t.spacing}: ${dim(g.spacing)}  ·  ${t.count}: ${g.count}`,{'text-anchor':'middle','font-size':13,fill:ink.muted});
    line(svg,28,374,492,374,{stroke:'#304650'});
    add(svg,'rect',{x:42,y:386,width:20,height:6,rx:1,fill:'url(#fabp-steel)'}); label(svg,70,393,t.truss,{'font-size':12,fill:ink.muted});
    add(svg,'rect',{x:225,y:385,width:9,height:9,rx:1,fill:'#adc2d0'}); label(svg,242,393,t.perimeter,{'font-size':12,fill:ink.muted});
}
// STEP 01-3 — one parametric SVG for all geometries and both languages.
// No raster image is loaded. The vertical datum and all layer boundaries use metres.
function drawSection(svg,g,t,language) {
    const zh=language==='zh', fg='#f2f5f8', sub='#b5e1e2', aqua='#72d9d1';
    svg.dataset.sectionMode='parametric';
    svg.setAttribute('viewBox','0 0 1200 800');
    svg.replaceChildren(node('title',{id:'fabSectionTitle'},zh?'FAB 垂直剖面圖':'FAB Vertical Section'));
    svg.append(node('desc',{},zh?'各層高度依照輸入尺寸等比例顯示；水平尺度與構造細節為示意。':'Vertical dimensions are proportional to the current inputs. Horizontal scale and construction symbols are schematic.'));
    const d=node('defs',{});
    const prefix='fabsv';
    const gradient=(id,stops,xy={x1:'0%',y1:'0%',x2:'0%',y2:'100%'},radial=false)=>{
        const gr=node(radial?'radialGradient':'linearGradient',{id:`${prefix}-${id}`,...xy});
        stops.forEach(([o,c,op])=>gr.append(node('stop',{offset:o,'stop-color':c,...(op===undefined?{}:{'stop-opacity':op})})));d.append(gr);
    };
    gradient('bg',[['0%','#163544'],['50%','#0e2632'],['100%','#0a1e29']],{cx:'38%',cy:'49%',r:'78%'},true);
    gradient('steel',[['0%','#e1edf2'],['19%','#bcced8'],['54%','#7496aa'],['86%','#b7cfdb'],['100%','#e0e9ee']]);
    gradient('post',[['0%','#d8e6ed'],['22%','#a7c0d0'],['56%','#65889b'],['90%','#bdd1db'],['100%','#d8e6ed']],{x1:'0%',y1:'0%',x2:'100%',y2:'0%'});
    gradient('truss',[['0%','#1b3543'],['55%','#456b7a'],['100%','#537d8b']]);
    gradient('space',[['0%','#76674f'],['17%','#bba47c'],['80%','#e2c99f'],['100%','#eddbb7']]);
    gradient('clean',[['0%','#2e7777'],['46%','#479b96'],['80%','#68bcb0'],['100%','#a2e0d2']]);
    gradient('wall',[['0%','#14383f',.44],['100%','#14383f',0]],{x1:'0%',y1:'0%',x2:'100%',y2:'0%'});
    gradient('floor',[['0%','#142d3b'],['60%','#315a6b'],['100%','#507f90']]);
    gradient('air',[['0%','#72e8d3',0],['38%','#82e8d8',.45],['100%','#aef8e9',.98]]);
    gradient('boxSteel',[['0%','#304b59'],['100%','#1b3442']]);
    gradient('boxTruss',[['0%','#2b596a'],['100%','#1e4151']]);
    gradient('boxSpace',[['0%','#6b624c'],['100%','#354040']]);
    gradient('boxClean',[['0%','#235d62'],['100%','#153c46']]);
    const shadow=node('filter',{id:`${prefix}-shadow`,x:'-20%',y:'-15%',width:'140%',height:'145%','color-interpolation-filters':'sRGB'});
    shadow.append(node('feDropShadow',{dx:0,dy:8,stdDeviation:10,'flood-color':'#020d15','flood-opacity':.55}));d.append(shadow);
    svg.append(d);
    const rect=(x,y,width,height,fill,extra={})=>add(svg,'rect',{x,y,width,height,fill,...extra});
    const text=(x,y,s,extra={})=>label(svg,x,y,s,{fill:fg,'font-size':20,...extra});
    const ln=(a,b,c,e,extra={})=>line(svg,a,b,c,e,{stroke:'#e2eef2','stroke-width':1.45,...extra});
    const path=(data,attrs={})=>add(svg,'path',{d:data,fill:'none',...attrs});
    const fill=id=>`url(#${prefix}-${id})`;
    rect(0,0,1200,800,fill('bg'),{rx:7});
    rect(54,24,10,71,aqua);
    text(88,60,zh?'FAB 垂直剖面圖':'FAB Vertical Section',{'font-size':48,'font-weight':750,'letter-spacing':-.9});
    text(90,94,zh?'機電空間協調示意':'Illustrative section for spatial coordination',{'font-size':26,'font-style':'italic',fill:sub});
    // Vertical heights are true to scale, including a zero-height deck/floor/clearance.
    // Horizontal width is deliberately schematic. Boundary posts, finish lines, pedestals and airflow symbols are not engineering geometry.
    const x=181,w=478,right=x+w,top=174,base=625,sy=(base-top)/g.floorToFloor;
    const y=z=>top+(g.floorToFloor-z)*sy;
    const deck=y(g.z.deckBottom),truss=y(g.z.trussBottom),ceiling=y(g.z.ceiling),floor=y(g.z.finishedFloor);
    const outline='#b9d1de';
    rect(x-11,top,w+22,base-top, '#102b36',{filter:fill('shadow')});
    const zone=(a,b,tone)=>{if(b>a+EPS)rect(x,y(b),w,y(a)-y(b),fill(tone),{stroke:'#537380','stroke-width':.85});};
    zone(0,g.z.finishedFloor,'floor');zone(g.z.finishedFloor,g.z.ceiling,'clean');zone(g.z.ceiling,g.z.trussBottom,'space');zone(g.z.trussBottom,g.z.trussTop,'truss');zone(g.z.deckBottom,g.z.upperDatum,'steel');
    const clip=node('clipPath',{id:`${prefix}-trussClip`});clip.append(node('rect',{x,y:deck,width:w,height:Math.max(0,truss-deck)}));d.append(clip);
    const group=node('g',{'clip-path':fill('trussClip')});
    const ch=g.chordHeight*sy, web=g.webSize*sy;
    // Render the actual panel count; diagonal endpoints use engineering panel positions, scaled to the schematic width.
    for(let i=0;i<g.panels;i++){
        const a=x+w*g.panelPositions[i]/g.span,b=x+w*g.panelPositions[i+1]/g.span;
        const ya=i%2?truss-ch/2:deck+ch/2,yb=i%2?deck+ch/2:truss-ch/2;
        const member={x1:a,y1:ya,x2:b,y2:yb,'stroke-linecap':'butt'};
        group.append(node('line',{...member,stroke:'#213e50','stroke-width':web+2.2}));
        group.append(node('line',{...member,stroke:'#b8d4e0','stroke-width':web}));
        group.append(node('line',{...member,stroke:'#e0edf2','stroke-width':Math.min(1.5,web*.22),opacity:.7,transform:'translate(-.65 -.65)'}));
    }
    for(const yy of [deck,truss-ch]){
        group.append(node('rect',{x,y:yy,width:w,height:ch,fill:fill('steel'),stroke:'#a2c6d9','stroke-width':.85}));
        group.append(node('line',{x1:x,y1:yy+Math.min(1.2,ch/2),x2:right,y2:yy+Math.min(1.2,ch/2),stroke:'#f0f8fa','stroke-width':.7}));
    }
    svg.append(group);
    // Cleanroom perspective shading and arrows remain illustrative, not airflow simulation.
    const cr=floor-ceiling;
    if(cr>0){
        const side=Math.min(24,cr*.13);
        path(`M ${x} ${ceiling} L ${x+side} ${ceiling+side*.42} V ${floor-side*.32} L ${x} ${floor} Z`,{fill:'#214b53','fill-opacity':.20,stroke:'#b4dad7','stroke-opacity':.30,'stroke-width':.7});
        path(`M ${right} ${ceiling} L ${right-side} ${ceiling+side*.42} V ${floor-side*.32} L ${right} ${floor} Z`,{fill:'#214b53','fill-opacity':.20,stroke:'#b4dad7','stroke-opacity':.30,'stroke-width':.7});
        if(cr>48)text(x+w/2,ceiling+cr*.39,zh?'無塵室（FAB）':'Cleanroom (FAB)',{'font-size':Math.min(27,cr*.21),'font-weight':700,'text-anchor':'middle'});
        if(cr>65)for(const xx of [x+w*.21,x+w*.50,x+w*.79]){
            const ay=ceiling+cr*.50, ah=cr*.32, aw=Math.min(17,ah*.32);
            path(`M ${xx-aw*.48} ${ay} H ${xx+aw*.48} V ${ay+ah*.64} H ${xx+aw} L ${xx} ${ay+ah} L ${xx-aw} ${ay+ah*.64} H ${xx-aw*.48} Z`,{fill:fill('air')});
        }
    }
    // Thin floor and ceiling finish lines. Raised-floor symbols scale to the actual height and disappear at zero.
    ln(x,ceiling,right,ceiling,{stroke:'#d2ebe6','stroke-width':1.3});
    if(g.raisedFloor>EPS){
        const hh=base-floor, cap=Math.min(5,hh*.17),shaft=Math.max(0,hh-2*cap);
        for(let i=1;i<=5;i++){
            const xx=x+w*i/6;
            rect(xx-10,floor,20,cap,fill('steel'),{stroke:outline,'stroke-width':.35});
            if(shaft>0)rect(xx-4.2,floor+cap,8.4,shaft,fill('post'),{stroke:'#c4d9e4','stroke-width':.45});
            rect(xx-10,base-cap,20,cap,fill('steel'),{stroke:outline,'stroke-width':.35});
        }
        rect(x,floor-Math.min(2.2,cr*.03),w,Math.min(4.4,hh*.24,cr*.06),fill('steel'),{stroke:outline,'stroke-width':.65});
    }
    ln(x,floor,right,floor,{stroke:'#e1f0f0','stroke-width':1.4});
    rect(x-11,top,11,base-top,fill('post'),{stroke:outline,'stroke-width':1});
    rect(right,top,11,base-top,fill('post'),{stroke:outline,'stroke-width':1});
    rect(x-18,base,w+36,9,fill('steel'),{stroke:outline,'stroke-width':.9});
    // Dimensions are outside the name-only boxes. Exact layer edges are marked; crowded labels are separated.
    const arrow=(xx,yy,dir,s=5.5)=>path(`M ${xx} ${yy} l ${-s} ${dir*s*1.65} h ${2*s} Z`,{fill:fg});
    const fmt=v=>`${Math.abs(v)<EPS?'0.00':Number(v.toFixed(2)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false})} m`;
    const zones=[[g.z.upperDatum,g.z.deckBottom,zh?'上方樓板':'Upper Deck',g.deckThickness,'boxSteel','#8eafc1'],[g.z.trussTop,g.z.trussBottom,zh?'鋼構桁架':'Steel Truss',g.trussDepth,'boxTruss','#8bcbdc'],[g.z.trussBottom,g.z.ceiling,zh?'桁架下方淨高':'Clearance Below Truss',g.belowTruss,'boxSpace','#e6d09c'],[g.z.ceiling,g.z.finishedFloor,zh?'無塵室淨高':'Cleanroom Clear Height',g.clearHeight,'boxClean','#75d9cc'],[g.z.finishedFloor,0,zh?'高架地板':'Raised Floor',g.raisedFloor,'boxSteel','#8eafc1']];
    const slots=zones.map(([a,b])=>(y(a)+y(b))/2), gap=72;
    slots[0]=Math.max(162,slots[0]);for(let i=1;i<slots.length;i++)slots[i]=Math.max(slots[i],slots[i-1]+gap);
    if(slots[4]>628){slots[4]=628;for(let i=3;i>=0;i--)slots[i]=Math.min(slots[i],slots[i+1]-gap);}
    const dx=722,edgeX=733;
    // Shared extension lines at boundaries, including coincident zero-thickness layers.
    const drawn=[];
    for(const z of [g.z.upperDatum,g.z.deckBottom,g.z.trussBottom,g.z.ceiling,g.z.finishedFloor,0]){
        const yy=y(z);if(drawn.some(v=>Math.abs(v-yy)<.25))continue;drawn.push(yy);
        ln(right+11,yy,edgeX,yy,{'stroke-width':1.15});
        ln(dx-12,yy,edgeX,yy,{'stroke-width':1.3});
    }
    zones.forEach(([a,b,name,value,tone,edge],i)=>{
        const aY=y(a),bY=y(b),mid=(aY+bY)/2,cy=slots[i],h=Math.max(0,bY-aY);
        if(h>=20){ln(dx,aY+1,dx,bY-1);arrow(dx,aY+1,1);arrow(dx,bY-1,-1);}
        else if(h>EPS){ln(dx,aY,dx,bY); if(h>=5){arrow(dx,aY,1,Math.min(4,h/3.7));arrow(dx,bY,-1,Math.min(4,h/3.7));}}
        else add(svg,'circle',{cx:dx,cy:mid,r:2.1,fill:fg});
        path(`M ${dx} ${mid} H 735 L 745 ${cy}`,{stroke:'#dbe7eb','stroke-width':.85});
        text(750,cy+7,fmt(value),{'font-size':21,'font-weight':700,'data-section-dimension':i});
        ln(843,cy,867,cy);
        rect(867,cy-23,307,46,fill(tone),{rx:14,stroke:edge,'stroke-width':1.25});
        text(884,cy+7,name,{'font-size':21,'font-weight':500,'data-section-label':i});
    });
    const lx=104,my=(top+base)/2;
    ln(lx,top,x-12,top,{'stroke-dasharray':'7 5'});ln(lx,base,x-12,base,{'stroke-dasharray':'7 5'});
    ln(lx,top,lx,my-44);ln(lx,my+45,lx,base);arrow(lx,top,1);arrow(lx,base,-1);
    const elevation=v=>Number(v.toFixed(6)).toString();
    text(35,top-20,`Z = ${elevation(g.floorToFloor)} m`,{'font-weight':700,'font-size':22});
    text(35,base+28,'Z = 0 m',{'font-weight':700,'font-size':22});
    text(lx,my-7,fmt(g.floorToFloor),{'text-anchor':'middle','font-weight':700,'font-size':22});
    text(lx,my+13,zh?'樓層高度':'Floor-to-Floor',{'text-anchor':'middle','font-size':15,'font-style':'italic'});
    if(!zh)text(lx,my+30,'Height',{'text-anchor':'middle','font-size':15,'font-style':'italic'});
    ln(36,721,1165,721,{stroke:aqua,'stroke-width':1.4});
    text(36,749,zh?'初步幾何示意；數值為可調整的空間協調建模假設。':'Preliminary geometry only. Values are editable modeling assumptions for layout coordination.',{'font-size':18,'font-style':'italic'});
    text(36,773,zh?'垂直等比例；水平尺度及構造、氣流符號僅示意。':'Vertical scale is proportional; horizontal scale, construction details and airflow symbols are schematic.',{'font-size':13,fill:'#9eb8c5'});
}
export function setupFABGeometry(section, onChange) {
    let language = "en";
    const fields = Object.keys(FAB_DEFAULTS).map(id => section.querySelector(`#${id}`));
    const status = section.querySelector("#fabStatus"), preview = section.querySelector("#fabPreview");
    const metricKeys = ["area","volume","overhead","belowDeck","belowTruss","span","spacing","count","panels","actualPanel"];
    function getGeometry() {
        return calculateFABGeometry(Object.fromEntries(fields.map(el => [el.id, el.id === "spanDirection" ? el.value : el.value.trim() === "" ? null : Number(el.value)])));
    }
    function render() {
        const t = copy[language], result = getGeometry();
        const fmt = new Intl.NumberFormat(language === "zh" ? "zh-TW" : "en-US", {maximumFractionDigits: 2});
        metricKeys.forEach(key => {
            const unit = key === "area" ? " m²" : key === "volume" ? " m³" : ["count","panels"].includes(key) ? "" : " m";
            section.querySelector(`#fab-${key}`).textContent = result.valid ? fmt.format(result.geometry[key])+unit : "—";
        });
        preview.hidden = !result.valid;
        status.dataset.state = !result.valid ? "error" : result.warnings.length ? "warning" : "valid";
        status.textContent = !result.valid ? result.errors.map(key => t[key]).join(" ") : [t.valid,...result.warnings.map(key => t[key])].join(" ");
        if (result.valid) {
            drawPlan(section.querySelector("#fabPlan"),result.geometry,t);
            drawSection(section.querySelector("#fabSection"),result.geometry,t,language);
        }
    }
    function setLanguage(value) {
        language = value === "zh" ? "zh" : "en";
        const t = copy[language];
        section.querySelectorAll("[data-fab-copy]").forEach(el => el.textContent = t[el.dataset.fabCopy]);
        for (const id of ["floorToFloor","raisedFloor"]) section.querySelector(`label[for="${id}"]`).textContent = t[id];
        render();
    }
    function changed() { render(); onChange(); }
    fields.forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", changed));
    section.querySelector("#fabReset").addEventListener("click", () => { fields.forEach(el => el.value = FAB_DEFAULTS[el.id]); changed(); });
    setLanguage("en");
    return { getGeometry, setLanguage };
}

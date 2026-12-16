import { planPlacement, coverageMetrics, processGeometry, selectCount, spacedCandidates, distributionMetrics } from "./placement-engine.js";
const svgNS = "http://www.w3.org/2000/svg";
const maxCells = 10000;
// Manual edits use geometric grid eligibility, not the automatic spacing heuristic.
export function editCells(plan, ids, mode='toggle') {
    let changed=false;
    for(const id of new Set(ids)) {
        if(!plan.allowed.has(id)) continue;
        const before=plan.placed.has(id), after=mode==='add'?true:mode==='remove'?false:!before;
        if(before===after) continue;
        if(after) plan.placed.add(id); else plan.placed.delete(id);
        changed=true;
    }
    return changed;
}
export function createEditHistory(limit=50) {
    const past=[], future=[];
    return {record(before){past.push(new Set(before));if(past.length>limit)past.shift();future.length=0;},
        undo(current){if(!past.length)return null;future.push(new Set(current));return past.pop();},
        redo(current){if(!future.length)return null;past.push(new Set(current));return future.pop();},
        clear(){past.length=0;future.length=0;},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;}};
}

const copy = {
    en: {
        tools:"Process tools (schematic projection)", foup:"EFEM + FOUP", oht:"OHT rails", coverageNote:"Reference range: 20–30% filter coverage; 60–90 ACH. Catalog filter dimensions are outer dimensions, not verified active media. Tool positions are hypothetical. Energy remains at catalog estimate, not the calculated required flow.", title: "2D Ceiling Layout", schematic: "PRELIMINARY LAYOUT",
        generate: "Generate FFU layout",
        reset: "Reset layout", missing: "Calculate performance to generate the ceiling layouts.",
        unsupported: "This room and FFU combination is outside the supported grid size or lacks FFU dimensions.",
        hints: "Any valid cell can be edited. Toggle: click; Add/Remove: click or drag. Arrow keys navigate; Enter or Space edits. Automatic spacing is a recommendation only.",
        placed: "Placed / required FFUs", available: "Spaced capacity", grid: "Ceiling grid",
        occupied: "FFU", empty: "Solid ceiling panel", corridor: "Reserved duct corridor",
        plan: "Ceiling plan", cell: "Row {row}, column {column}",
        compact: "There is no room for this corridor and FFU layout together.",
        shortage: "The layout has fewer available cells than the required FFU count.",
        below: "Below the required FFU count.", above: "Above the required FFU count.",
        matched: "The layout matches the required FFU count.",
        rule: "Ceiling rows are ranked by distance to hypothetical aisle centerlines. Leave one empty cell between FFUs and one empty row between occupied rows. Complete the final row, even if the minimum count is exceeded; reassess ACH and coverage. If spacing limits capacity, report the shortfall. Rectangular modules are estimated from casing dimensions; verify actual grid specifications. Tool positions are schematic; this is not CFD."
    },
    zh: {
        tools:"製程機台（示意投影）", foup:"EFEM + FOUP", oht:"OHT 軌道", coverageNote:"參考範圍：濾網覆蓋率 20–30%、換氣次數 60–90 次／小時。型錄濾網尺寸為外框，非已驗證有效面積；機台位置為假設配置。耗能仍按型錄估算，非所需風量工況。", title: "2D 天花板配置", schematic: "初步配置",
        generate: "自動生成 FFU 配置",
        reset: "重設配置", missing: "請先完成效能計算，再生成天花板配置。",
        unsupported: "空間與 FFU 的組合超出格網支援範圍，或資料庫缺少 FFU 尺寸。",
        hints: "所有有效格位均可編輯。切換模式：點擊；新增／移除模式：點擊或拖曳。方向鍵移動，Enter 或空白鍵修改。自動間隔僅為建議。",
        placed: "已配置／需求 FFU 台數", available: "間隔配置容量", grid: "天花板格網",
        occupied: "FFU", empty: "封閉天花板", corridor: "風管預留走廊",
        plan: "天花板平面", cell: "第 {row} 列、第 {column} 欄",
        compact: "目前空間無法同時容納預留走廊與 FFU 配置。",
        shortage: "此配置的可用格位少於需求台數。",
        below: "目前配置少於需求台數。", above: "目前配置超過需求台數。",
        matched: "配置台數符合需求。",
        rule: "依示意操作走道中心線距離排序天花板列。同列 FFU 間保留一格，配置列之間保留一整列；末列完整填滿，即使超過最低需求台數；重新評估 ACH 與覆蓋率。若間隔限制容量，顯示不足警告。矩形模矩依外框推估，須核對實際骨架。機台位置為示意，非 CFD。"
    }
};

function svgElement(tag, attributes) {
    const element = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }
    return element;
}

export function createLayout({ length, width, height, targetACH }, equipment, required, designAirflow = null) {
    const ffuLength = Number(equipment.length_mm) / 1000;
    const ffuWidth = Number(equipment.width_mm) / 1000;
    const modulePitch = d => Math.ceil((d + 0.025) / 0.05 - 1e-9) * 0.05;
    const pitchX = modulePitch(ffuLength), pitchY = modulePitch(ffuWidth);
    const columns = Math.floor(length / pitchX + 1e-9);
    const rows = Math.floor(width / pitchY + 1e-9);

    if (!(ffuLength > 0 && ffuWidth > 0 && columns > 0 && rows > 0) ||
        columns * rows > maxCells || !Number.isSafeInteger(required) || required < 1) {
        return null;
    }

    const process = processGeometry(length,width);
    const plans = Object.fromEntries(["single"].map(key => {
        const allowed = new Set(Array.from({length:columns*rows},(_,i)=>i));
        const opts={pitchY,yOffset:(width-rows*pitchY)/2,width,bands:process.aisleBands};
        const spacedCapacity=spacedCandidates(allowed,columns,opts).length;
        const choice = selectCount({length,width,height,targetACH,ffuLength,ffuWidth,columns,rows,equipment,designAirflow}, required, spacedCapacity);
        const initial = new Set(planPlacement(allowed, columns, choice.count, opts));
        return [key, { allowed, initial, placed: new Set(initial), choice, spacedCapacity }];
    }));
    return { length, width, pitchX,pitchY, columns, rows, ffuLength, ffuWidth,
        required, plans, height, targetACH, designAirflow, equipment, process };
}

// Snapshot uses metres; origin at room corner. No DOM or mutable Set in output.
export function snapshotPlan(layout, key = "single") {
    if (!layout || !layout.plans[key]) return null;
    const {columns, rows, pitchX,pitchY, length, width, ffuLength, ffuWidth, required} = layout;
    const plan = layout.plans[key];
    const xOffset = (length-columns*pitchX)/2, yOffset = (width-rows*pitchY)/2;
    const positions = [...plan.placed].sort((a,b)=>a-b).map(id=>({id:`FFU-${id}`, cellId:id, x:xOffset+(id%columns+.5)*pitchX, y:yOffset+(Math.floor(id/columns)+.5)*pitchY, length:ffuLength, width:ffuWidth}));
    return {plan:key, required, count:plan.placed.size, capacity:plan.spacedCapacity, columns, rows, pitchX,pitchY,
        autoChoice:plan.choice, edited:plan.placed.size!==plan.initial.size||[...plan.placed].some(id=>!plan.initial.has(id)), coverage:coverageMetrics(layout, plan.placed.size), process:layout.process, positions, distribution:distributionMetrics(length,width,positions)};
}

export function setupCeilingLayout(section, onChange = () => {}) {
    const generate = section.querySelector("#generateLayout");
    const reset = section.querySelector("#resetLayout");
    const workspace = section.querySelector("#layoutWorkspace");
    const message = section.querySelector("#layoutMessage");
    const summary = section.querySelector("#layoutSummary");
    const drawing = section.querySelector("#layoutDrawing");
    let language = "en";
    let layout = null;
    let hasCalculation = false;
    let focusIndex = null;
    let buttons = new Map();
    const history=createEditHistory();
    const mode=section.querySelector('#layoutEditMode');
    const undo=section.querySelector('#layoutUndo'), redo=section.querySelector('#layoutRedo');
    const clear=section.querySelector('#layoutClear');
    let stroke=null;
    function syncHistory(){undo.disabled=!history.canUndo;redo.disabled=!history.canRedo;}
    function applyEdit(ids, operation){
        const plan=layout?.plans.single;if(!plan)return;
        const before=new Set(plan.placed);
        if(!editCells(plan,ids,operation))return;
        history.record(before);for(const id of ids)if(buttons.has(id))updateCell(id);
        updateSummary();syncHistory();
    }
    function replacePlaced(next, record=true){
        const plan=layout?.plans.single;if(!plan||!next)return;
        if(record){if(next.size===plan.placed.size&&[...next].every(id=>plan.placed.has(id)))return;history.record(plan.placed);}
        plan.placed=new Set(next);render();
    }

    function updateCell(id) {
        const g = buttons.get(id);
        const placed = layout.plans["single"].placed.has(id);
        const t = copy[language];
        const row = Math.floor(id / layout.columns) + 1;
        const column = id % layout.columns + 1;
        const cell = t.cell.replace("{row}", row).replace("{column}", column);
        g.setAttribute("aria-label", cell);
        g.setAttribute("aria-pressed", String(placed));
    }

    function updateSummary() {
        const t = copy[language];
        const { placed, spacedCapacity } = layout.plans["single"];
        const number = new Intl.NumberFormat(language === "zh" ? "zh-TW" : "en");
        section.querySelector("#layoutCount").textContent =
            `${number.format(placed.size)} / ${number.format(layout.required)}`;
        section.querySelector("#layoutCapacity").textContent = number.format(spacedCapacity);
        section.querySelector("#layoutSize").textContent =
            `${layout.columns} × ${layout.rows} · ${layout.pitchX.toFixed(2)} × ${layout.pitchY.toFixed(2)} m`;
        const status = layout.plans.single.allowed.size < layout.required ? "shortage" :
            placed.size < layout.required ? "below" : placed.size > layout.required ? "above" : "matched";
        summary.textContent = t[status];
        summary.dataset.status = status;
        const snap = snapshotPlan(layout, "single");
        const m = snap.coverage, zh = language === "zh";
        const effective=m.coverageBasis==="effective";
        const tr = (a,b) => zh ? b : a;
        const fmt = (v,unit="") => v == null ? "—" : `${v.toFixed(2)}${unit}`;
        section.querySelector("#coverageMetrics").innerHTML = [
          [tr("Grid occupancy","格位占用率"),fmt(m.occupancy,"%")],
          [tr("FFU casing coverage","設備外框覆蓋率"),fmt(m.casing,"%")],
          [effective?tr("Effective filter area (user)","有效出風總面積（自訂）"):tr("Filter outer area","濾網外框總面積"),fmt(m.filterTotal," m²")],
          [effective?tr("Effective coverage (user)","有效面積覆蓋率（自訂）"):tr("Filter outer coverage (proxy)","濾網外框覆蓋率（代理值）"),fmt(m.filterCoverage,"%")],
          [tr("Required flow / unit at current count","目前台數所需單台風量"),fmt(m.requiredUnitFlow," m³/h")],
          [effective?tr("Required face velocity (user area)","所需面風速（自訂面積）"):tr("Required face velocity (outer-area proxy)","所需面風速（外框代理值）"),fmt(m.requiredVelocity," m/s")],
          [tr("Nominal ACH at catalog estimate","型錄估算 ACH"),fmt(m.nominalACH)],
          [tr("Catalog airflow / unit","型錄單台風量範圍"),m.flowMin == null ? "—" : `${m.flowMin}–${m.flowMax} m³/h`]
        ].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
        const statusEl=section.querySelector("#coverageStatus");
        const range=m.filterCoverage==null?tr("Filter area unavailable; coverage cannot be assessed.","缺少濾網面積，無法評估覆蓋率。"):
          m.filterCoverage<20?tr("Below 20% reference (outer-area proxy).","低於 20% 參考值（外框代理值）。"):m.filterCoverage>30?tr("Above 30% reference (outer-area proxy).","高於 30% 參考值（外框代理值）。"):tr("Within 20–30% reference (outer-area proxy only).","位於 20–30% 參考範圍（僅外框代理值）。");
        const flow=m.requiredUnitFlow==null||m.flowMin==null?tr("Operating point unverified.","運轉點未確認。") : m.requiredUnitFlow>=m.flowMin-1e-8&&m.requiredUnitFlow<=m.flowMax+1e-8?tr("Required unit flow falls inside catalog range; power at that point is unverified.","所需單台風量位於型錄範圍，該工況功率未確認。"):tr("Required unit flow outside catalog range; change count/model or target.","所需單台風量超出型錄範圍，請調整台數、型號或目標。");
        const rowNote=snap.count>snap.autoChoice.count?tr(` Current layout has ${snap.count-snap.autoChoice.count} units above the automatic target; current metrics govern.`,` 目前配置比自動目標多 ${snap.count-snap.autoChoice.count} 台；以目前配置數據為準。`):"";
        const coverageCapacity = m.filterTotal != null && snap.count > 0 ? m.filterTotal / snap.count * snap.capacity / (layout.length * layout.width) * 100 : null;
        const spacingNote=coverageCapacity!=null && coverageCapacity<20?tr(` Automatic spacing limits filter outer coverage to ${coverageCapacity.toFixed(2)}%; manual edits may exceed this automatic limit.`,` 自動間隔配置的濾網外框覆蓋率上限為 ${coverageCapacity.toFixed(2)}%；手動配置可超過此自動限制。`):"";
        statusEl.textContent=(snap.autoChoice.mode==="joint"?tr("Minimum automatic count selected to satisfy both reference ranges before full-row rounding. ","完整列進位前的最低自動台數符合兩項參考範圍。 "):tr("No jointly feasible nominal count (or missing data); using airflow-based fallback. ","無同時符合條件的名目台數（或資料不足），改採風量需求台數。 "))+range+" "+flow+rowNote+spacingNote+" "+(layout.targetACH>=60&&layout.targetACH<=90?"":tr("Target outside 60–90 ACH reference.","目標超出 60–90 ACH 參考範圍。"));
        if(effective) statusEl.textContent=statusEl.textContent.replaceAll("outer-area proxy only","user-entered effective area").replaceAll("outer-area proxy","user-entered effective area").replaceAll("filter outer coverage","effective coverage").replaceAll("僅外框代理值","自訂有效面積").replaceAll("外框代理值","自訂有效面積").replaceAll("濾網外框覆蓋率","有效面積覆蓋率");
        statusEl.dataset.state=m.filterCoverage==null?"neutral":m.filterCoverage>=25&&m.filterCoverage<=30&&m.requiredUnitFlow>=m.flowMin&&m.requiredUnitFlow<=m.flowMax&&m.nominalACH>=layout.targetACH&&m.nominalACH<=90&&layout.targetACH>=60&&layout.targetACH<=90?"ok":"warning";
        const d=snap.distribution;
        section.querySelector("#distributionTitle").textContent=tr("Geometric distribution assessment","幾何配置分布評估");
        section.querySelector("#distributionMetrics").innerHTML=[
          [tr("Mean nearest FFU distance","平均最近 FFU 距離"),fmt(d.mean," m")],
          [tr("95th percentile distance","第 95 百分位距離"),fmt(d.p95," m")],
          [tr("Maximum sampled distance","最大取樣距離"),fmt(d.max," m")],
          [tr("Sample points","取樣點數"),String(d.samples)],
          [tr("Occupied rows","已配置列數"),String(new Set(snap.positions.map(p=>Math.floor(p.cellId/snap.columns))).size)]
        ].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
        section.querySelector("#distributionNote").textContent=tr("Distances from uniformly spaced room sample centers to the nearest FFU center in plan. Sampling spacing at most 0.5 m unless capped at 10,000 points; not airflow velocity, CFD, or cleanliness verification. Maximum is sampled, not an exact continuous maximum.","以室內均勻取樣點至最近 FFU 平面中心的距離評估。取樣間距原則上不超過 0.5 m，最多 10,000 點；非風速、CFD 或潔淨度驗證。最大值僅為取樣結果。");
        onChange(snap);
        syncHistory();
    }

    function render() {
        const t = copy[language];
        section.querySelectorAll("[data-layout-copy]").forEach(element => {
            element.textContent = t[element.dataset.layoutCopy];
        });
        const zh=language==='zh';
        section.querySelector('#layoutModeLabel').textContent=zh?'編輯模式':'Edit mode';
        for(const [v,en,cn] of [['toggle','Toggle','切換'],['add','Add','新增'],['remove','Remove','移除']])mode.querySelector(`option[value="${v}"]`).textContent=zh?cn:en;
        undo.textContent=zh?'復原':'Undo';redo.textContent=zh?'重做':'Redo';clear.textContent=zh?'清除全部':'Clear all';
        syncHistory();
        drawing.replaceChildren();
        buttons = new Map();
        message.hidden = Boolean(layout);
        workspace.hidden = !layout;
        if (!layout) {
            message.textContent = t[hasCalculation ? "unsupported" : "missing"];
            return;
        }

        const { length, width, pitchX,pitchY, columns, rows, plans } = layout;
        const plan = plans["single"];
        const xOffset = (length - columns * pitchX) / 2;
        const yOffset = (width - rows * pitchY) / 2;
        const pad = Math.min(pitchX,pitchY) * 0.12;
        const font = Math.min(length, width) * 0.036;
        const margin = Math.max(pad, font * 2.5);
        drawing.setAttribute("viewBox", `${-margin} ${-margin} ${length + 2 * margin} ${width + 2 * margin}`);
        drawing.setAttribute("aria-label", t.plan);
        const defs = svgElement("defs", {});
        for (const [id, from, to] of [["layout-room-tone", "#1c3643", "#12242e"], ["layout-ffu-tone", "#9de6d9", "#39998f"], ["layout-corridor-tone", "#624c38", "#3e332c"]]) {
            const gradient = svgElement("linearGradient", {id, x1:"0%", y1:"0%", x2:"0%", y2:"100%"});
            gradient.append(svgElement("stop", {offset:"0%", "stop-color":from}), svgElement("stop", {offset:"100%", "stop-color":to}));
            defs.append(gradient);
        }
        drawing.append(defs, svgElement("rect", { width: length, height: width, class: "layout-room" }));
        const dimension = (x1,y1,x2,y2,vertical,value) => {
            const cls = "layout-dimension";
            drawing.append(svgElement("line", {x1,y1,x2,y2,class:cls}));
            const tick=font*.23;
            for(const [x,y] of [[x1,y1],[x2,y2]]) drawing.append(svgElement("line", {x1:x-(vertical?tick:0),y1:y-(vertical?0:tick),x2:x+(vertical?tick:0),y2:y+(vertical?0:tick),class:cls}));
            const x=(x1+x2)/2-(vertical?font*.45:0),y=(y1+y2)/2-(vertical?0:font*.38);
            const text=svgElement("text", {x,y,"font-size":font,"text-anchor":"middle",class:"layout-dimension-text",...(vertical?{transform:`rotate(-90 ${x} ${y})`}:{})});
            text.textContent=`${Number(value.toFixed(2))} m`; drawing.append(text);
        };
        dimension(0,-font*.95,length,-font*.95,false,length);
        dimension(-font*.95,0,-font*.95,width,true,width);


        if (!plan.allowed.has(focusIndex)) focusIndex = plan.allowed.values().next().value;
        const fragment = document.createDocumentFragment();
        for (const id of plan.allowed) {
            const x = xOffset + (id % columns) * pitchX;
            const y = yOffset + Math.floor(id / columns) * pitchY;
            const g = svgElement("g", { transform: `translate(${x} ${y})`,
                role: "button", tabindex: id === focusIndex ? 0 : -1, "data-cell": id });
            g.append(
                svgElement("rect", { width: pitchX, height: pitchY, class: "layout-cell" }),
                svgElement("rect", { x: (pitchX - layout.ffuLength) / 2,
                    y: (pitchY - layout.ffuWidth) / 2, width: layout.ffuLength,
                    height: layout.ffuWidth, rx: Math.min(layout.ffuWidth, layout.ffuLength)*0.07, class: "layout-ffu" })
            );
            buttons.set(id, g);
            updateCell(id);
            fragment.append(g);
        }
        drawing.append(fragment);
        const show = id => section.querySelector(`#${id}`).checked;
        const overlay = svgElement("g", {"pointer-events":"none"});
        const rect = (r,fill,stroke) => overlay.append(svgElement("rect",{x:r.x,y:r.y,width:r.length,height:r.width,fill,stroke,"stroke-width":.8,"vector-effect":"non-scaling-stroke",rx:.07}));
        for(const item of layout.process.tools) {
            if(show("showTools")) rect(item,"#8ca4b022","#849ba688");
        }
        drawing.append(overlay);
        updateSummary();
    }

    function focusCell(id) {
        buttons.get(focusIndex)?.setAttribute("tabindex", "-1");
        focusIndex = id;
        const cell = buttons.get(id);
        cell.setAttribute("tabindex", "0");
        cell.focus();
    }

    function toggleCell(id) { applyEdit([id],mode.value); }
    function cellAt(x,y){const node=document.elementFromPoint(x,y)?.closest('[data-cell]');return node&&drawing.contains(node)?Number(node.dataset.cell):null;}
    drawing.addEventListener('pointerdown',event=>{
        if(!layout||event.button!==0||stroke)return;
        const id=cellAt(event.clientX,event.clientY);if(id===null)return;
        event.preventDefault();focusCell(id);
        if(mode.value==='toggle'){toggleCell(id);return;}
        stroke={pointer:event.pointerId,before:new Set(layout.plans.single.placed),mode:mode.value,last:id};
        drawing.setPointerCapture(event.pointerId);paint([id]);
    });
    function paint(ids){const plan=layout.plans.single;editCells(plan,ids,stroke.mode);for(const id of ids)if(buttons.has(id))updateCell(id);}
    drawing.addEventListener('pointermove',event=>{
        if(!stroke||stroke.pointer!==event.pointerId)return;
        const id=cellAt(event.clientX,event.clientY);if(id===null){stroke.last=null;return;}
        // Interpolate skipped grid cells during fast dragging.
        const prev=stroke.last??id, cols=layout.columns;
        const x0=prev%cols,y0=Math.floor(prev/cols),x1=id%cols,y1=Math.floor(id/cols);
        const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1), ids=[];
        for(let i=0;i<=steps;i++)ids.push(Math.round(y0+(y1-y0)*i/steps)*cols+Math.round(x0+(x1-x0)*i/steps));
        paint(ids);stroke.last=id;
    });
    function finishStroke(event){if(!stroke||stroke.pointer!==event.pointerId)return;const before=stroke.before;stroke=null;
        const placed=layout.plans.single.placed;if(before.size!==placed.size||[...before].some(id=>!placed.has(id)))history.record(before);
        updateSummary();syncHistory();
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])drawing.addEventListener(type,finishStroke);
    // Assistive technology may dispatch a click without pointer events.
    drawing.addEventListener('click',event=>{if(event.detail!==0)return;const cell=event.target.closest('[data-cell]');if(cell)toggleCell(Number(cell.dataset.cell));});
    undo.addEventListener('click',()=>{if(layout)replacePlaced(history.undo(layout.plans.single.placed),false);});
    redo.addEventListener('click',()=>{if(layout)replacePlaced(history.redo(layout.plans.single.placed),false);});
    clear.addEventListener('click',()=>{if(layout)replacePlaced(new Set());});

    drawing.addEventListener("keydown", event => {
        const cell = event.target.closest("[data-cell]");
        if (!cell) return;
        const id = Number(cell.dataset.cell);
        const { columns, rows } = layout;
        const movement = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!event.repeat) toggleCell(id);
        } else if (Object.hasOwn(movement, event.key)) {
            event.preventDefault();
            const [dy, dx] = movement[event.key];
            let row = Math.floor(id / columns) + dy;
            const column = id % columns + dx;
            while (column >= 0 && column < columns && row >= 0 && row < rows) {
                const next = row * columns + column;
                if (buttons.has(next)) {
                    focusCell(next);
                    break;
                }
                row += dy;
            }
        }
    });

    for(const id of ["showTools"]) section.querySelector(`#${id}`).addEventListener("change",render);
    generate.addEventListener("click", () => {
        const plan = layout.plans.single;
        replacePlaced(plan.initial);
    });
    reset.addEventListener("click", () => {
        const plan = layout.plans["single"];
        replacePlaced(plan.initial);
    });
    render();

    return {
        getSnapshot(key = "single") { return snapshotPlan(layout, key); },
        update(room, equipment, required, designAirflow) {
            history.clear();stroke=null;
            hasCalculation = Boolean(room);
            layout = hasCalculation ? createLayout(room, equipment, required, designAirflow) : null;
            focusIndex = null;
            render();
        },
        setLanguage(nextLanguage) {
            language = nextLanguage;
            render();
        }
    };
}

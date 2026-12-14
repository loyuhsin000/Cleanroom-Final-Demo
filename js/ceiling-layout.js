const svgNS = "http://www.w3.org/2000/svg";
const maxCells = 10000;

const copy = {
    en: {
        title: "2D Ceiling Layout", schematic: "PRELIMINARY LAYOUT",
        option: "Layout option", a: "Plan A — Distributed", b: "Plan B — Reserved duct corridor",
        reset: "Reset current plan", missing: "Calculate performance to generate the ceiling layouts.",
        unsupported: "This room and FFU combination is outside the supported grid size or lacks FFU dimensions.",
        hints: "Select a cell to place or remove an FFU. Use the arrow keys to move between cells and Enter or Space to edit.",
        placed: "Placed / required FFUs", available: "Available cells", grid: "Ceiling grid",
        occupied: "FFU", empty: "Empty cell", corridor: "Reserved duct corridor",
        plan: "Ceiling plan", cell: "Row {row}, column {column}",
        compact: "There is no room for this corridor and FFU layout together.",
        shortage: "This plan has fewer available cells than the required FFU count.",
        below: "Below the required FFU count.", above: "Above the required FFU count.",
        matched: "The layout matches the required FFU count.",
        rule: "Plan B reserves two central rows along the room length. Layouts show equipment footprints and candidate positions."
    },
    zh: {
        title: "2D 天花板配置", schematic: "初步配置",
        option: "配置方案", a: "方案 A — 分散配置", b: "方案 B — 預留風管走廊",
        reset: "重設目前方案", missing: "請先完成效能計算，再生成天花板配置。",
        unsupported: "空間與 FFU 的組合超出格網支援範圍，或資料庫缺少 FFU 尺寸。",
        hints: "點選格位以新增或移除 FFU。可用方向鍵切換格位，再用 Enter 或空白鍵修改。",
        placed: "已配置／需求 FFU 台數", available: "可用格位", grid: "天花板格網",
        occupied: "FFU", empty: "空格", corridor: "風管預留走廊",
        plan: "天花板平面", cell: "第 {row} 列、第 {column} 欄",
        compact: "目前空間無法同時容納預留走廊與 FFU 配置。",
        shortage: "此方案的可用格位少於需求台數。",
        below: "目前配置少於需求台數。", above: "目前配置超過需求台數。",
        matched: "配置台數符合需求。",
        rule: "方案 B 沿房間長向預留中央兩列。配置圖顯示設備外形及候選位置。"
    }
};

function svgElement(tag, attributes) {
    const element = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }
    return element;
}

export function createLayout({ length, width }, equipment, required) {
    const ffuLength = Number(equipment.length_mm) / 1000;
    const ffuWidth = Number(equipment.width_mm) / 1000;
    const pitch = Math.max(1.25, Math.ceil(Math.max(ffuLength, ffuWidth) * 4) / 4);
    const columns = Math.floor(length / pitch);
    const rows = Math.floor(width / pitch);

    if (!(ffuLength > 0 && ffuWidth > 0 && columns > 0 && rows > 0) ||
        columns * rows > maxCells || !Number.isSafeInteger(required) || required < 1) {
        return null;
    }

    const corridorStart = Math.floor((rows - 2) / 2);
    const corridorRows = rows > 2 ? 2 : 0;
    const plans = Object.fromEntries(["a", "b"].map(key => {
        const allowed = new Set();
        const rowIndexes = [];
        for (let row = 0; row < rows; row++) {
            const reserved = key === "b" && row >= corridorStart && row < corridorStart + corridorRows;
            if (reserved) continue;
            rowIndexes.push(row);
            for (let column = 0; column < columns; column++) {
                allowed.add(row * columns + column);
            }
        }
        const count = Math.min(required, allowed.size);
        const initial = new Set();
        rowIndexes.forEach((row, index) => {
            const units = Math.round((index + 1) * count / rowIndexes.length) -
                Math.round(index * count / rowIndexes.length);
            for (let i = 0; i < units; i++) {
                const offset = index % 2 === 0 ? 0.35 : 0.65;
                const column = Math.floor((i + offset) * columns / units);
                initial.add(row * columns + column);
            }
        });
        return [key, { allowed, initial, placed: new Set(initial) }];
    }));

    return { length, width, pitch, columns, rows, ffuLength, ffuWidth,
        corridorStart, corridorRows, required, plans };
}

export function setupCeilingLayout(section) {
    const option = section.querySelector("#layoutOption");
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

    function updateCell(id) {
        const g = buttons.get(id);
        const placed = layout.plans[option.value].placed.has(id);
        const t = copy[language];
        const row = Math.floor(id / layout.columns) + 1;
        const column = id % layout.columns + 1;
        const cell = t.cell.replace("{row}", row).replace("{column}", column);
        g.setAttribute("aria-label", cell);
        g.setAttribute("aria-pressed", String(placed));
    }

    function updateSummary() {
        const t = copy[language];
        const { placed, allowed } = layout.plans[option.value];
        const number = new Intl.NumberFormat(language === "zh" ? "zh-TW" : "en");
        section.querySelector("#layoutCount").textContent =
            `${number.format(placed.size)} / ${number.format(layout.required)}`;
        section.querySelector("#layoutCapacity").textContent = number.format(allowed.size);
        section.querySelector("#layoutSize").textContent =
            `${layout.columns} × ${layout.rows} · ${layout.pitch} m`;
        const status = allowed.size < layout.required ? "shortage" :
            placed.size < layout.required ? "below" : placed.size > layout.required ? "above" : "matched";
        summary.textContent = t[status];
        summary.dataset.status = status;
    }

    function render() {
        const t = copy[language];
        section.querySelectorAll("[data-layout-copy]").forEach(element => {
            element.textContent = t[element.dataset.layoutCopy];
        });
        drawing.replaceChildren();
        buttons = new Map();
        message.hidden = Boolean(layout);
        workspace.hidden = !layout;
        if (!layout) {
            message.textContent = t[hasCalculation ? "unsupported" : "missing"];
            return;
        }

        const { length, width, pitch, columns, rows, corridorStart, corridorRows, plans } = layout;
        option.options[1].disabled = corridorRows === 0;
        option.options[1].textContent = corridorRows ? t.b : `${t.b} · ${t.compact}`;
        const plan = plans[option.value];
        const xOffset = (length - columns * pitch) / 2;
        const yOffset = (width - rows * pitch) / 2;
        const pad = pitch * 0.12;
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

        if (option.value === "b") {
            drawing.append(svgElement("rect", { y: yOffset + corridorStart * pitch,
                width: length, height: corridorRows * pitch, class: "layout-corridor" }));
        }

        if (!plan.allowed.has(focusIndex)) focusIndex = plan.allowed.values().next().value;
        const fragment = document.createDocumentFragment();
        for (const id of plan.allowed) {
            const x = xOffset + (id % columns) * pitch;
            const y = yOffset + Math.floor(id / columns) * pitch;
            const g = svgElement("g", { transform: `translate(${x} ${y})`,
                role: "button", tabindex: id === focusIndex ? 0 : -1, "data-cell": id });
            g.append(
                svgElement("rect", { width: pitch, height: pitch, class: "layout-cell" }),
                svgElement("rect", { x: (pitch - layout.ffuLength) / 2,
                    y: (pitch - layout.ffuWidth) / 2, width: layout.ffuLength,
                    height: layout.ffuWidth, rx: Math.min(layout.ffuWidth, layout.ffuLength)*0.07, class: "layout-ffu" })
            );
            buttons.set(id, g);
            updateCell(id);
            fragment.append(g);
        }
        drawing.append(fragment);
        updateSummary();
    }

    function focusCell(id) {
        buttons.get(focusIndex)?.setAttribute("tabindex", "-1");
        focusIndex = id;
        const cell = buttons.get(id);
        cell.setAttribute("tabindex", "0");
        cell.focus();
    }

    function toggleCell(id) {
        const { placed } = layout.plans[option.value];
        if (placed.has(id)) placed.delete(id);
        else placed.add(id);
        updateCell(id);
        updateSummary();
    }

    drawing.addEventListener("click", event => {
        const cell = event.target.closest("[data-cell]");
        if (!cell) return;
        const id = Number(cell.dataset.cell);
        focusCell(id);
        toggleCell(id);
    });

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

    option.addEventListener("change", render);
    reset.addEventListener("click", () => {
        const plan = layout.plans[option.value];
        plan.placed = new Set(plan.initial);
        render();
    });
    render();

    return {
        update(room, equipment, required) {
            hasCalculation = Boolean(room);
            layout = hasCalculation ? createLayout(room, equipment, required) : null;
            option.value = "a";
            focusIndex = null;
            render();
        },
        setLanguage(nextLanguage) {
            language = nextLanguage;
            render();
        }
    };
}

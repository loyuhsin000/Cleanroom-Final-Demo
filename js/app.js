/* =========================================
   CLEANROOM FFU SYSTEM
   STEP 06-03
   Main Application + Engineering Calculation

   Calculation basis:
   1. Required airflow (m3/h) = room volume (m3) x target ACH.
   2. FFU design airflow = midpoint of a published airflow range;
      if min = max, use the single listed operating value.
   3. Required FFU quantity = ceiling(required airflow / FFU design airflow).
   4. Total airflow = FFU quantity x FFU design airflow.
   5. Estimated ACH = total airflow / room volume.
   6. Fan power is estimated only when both power_min_w and power_max_w
      are provided. The midpoint is used and clearly labelled as an estimate.
   7. Energy cost includes selected FFU fan power only; it excludes other
      HVAC loads and system effects not represented in the equipment data.
========================================= */

import { fields, validateCustom, readCustom, saveCustom } from "./custom-equipment.js";
import { ui } from "./workspace-copy.js";
import { coverageMetrics } from "./placement-engine.js";
import { sizing, performance } from "./engineering.js";
import { getEquipment } from "./api.js";
import { createLayout, setupCeilingLayout } from "./ceiling-layout.js";
import { setupSpatialView, buildSpatialModel } from "./model-3d.js";
import { setupFABGeometry } from "./fab-geometry.js";
import { setupScenarioUI } from "./scenario-ui.js";
import { progress as clashProgress } from "./clash-log.js";
import { setupExportUI } from "./export-ui.js";
import { buildProject } from "./project-file.js";
import { makeScenario } from "./scenario.js";
import { SYSTEMS } from "./mep-routing.js";

const ceilingLayout = setupCeilingLayout(document.getElementById("ceilingLayout"), () => renderLayoutPerformance());
const fabGeometry = setupFABGeometry(document.getElementById("workspace"), () => clearCalculationAndRefresh());


/* =========================================
   01. APPLICATION STATE
========================================= */

let equipmentList = [];
let catalogEquipment = [];
let customEquipment = [];
try { customEquipment = readCustom(window.localStorage); } catch {}
let selectedCompare = new Set();
let currentPage = 1;
let editingCustom = null;
let selectionConfirmed = false;
let selectedEquipment = null;
let currentLanguage = "en";
let apiStatusMode = "loading";
let lastCalculation = null;
let calculationMessageMode = "initialMessage";
let scenarioUI = null; // STEP 08
let exportUI = null;   // STEP 09


/* =========================================
   02. DOM ELEMENTS
========================================= */

const elements = {
    apiStatus: document.getElementById("apiStatus"),
    apiStatusText: document.getElementById("apiStatusText"),
    languageToggle: document.getElementById("languageToggle"),

    roomLength: document.getElementById("roomLength"),
    roomWidth: document.getElementById("roomWidth"),
    roomHeight: document.getElementById("roomHeight"),
    targetACH: document.getElementById("targetACH"),

    manufacturerSelect: document.getElementById("manufacturerSelect"),
    modelSelect: document.getElementById("modelSelect"),
    equipmentDetails: document.getElementById("equipmentDetails"),

    calculateButton: document.getElementById("calculateButton"),
    calculationMessage: document.getElementById("calculationMessage"),

    resultFFU: document.getElementById("resultFFU"),
    resultAirflow: document.getElementById("resultAirflow"),
    resultACH: document.getElementById("resultACH"),
    resultPower: document.getElementById("resultPower"),

    electricityRate: document.getElementById("electricityRate"),
    operatingHours: document.getElementById("operatingHours"),
    dailyEnergy: document.getElementById("dailyEnergy"),
    monthlyCost: document.getElementById("monthlyCost"),
    annualCost: document.getElementById("annualCost")
};


/* =========================================
   03. LANGUAGE DICTIONARY
========================================= */

const translations = {
    en: {
        pageTitle: "Cleanroom Configuration",
        pageDescription: "Configure room parameters and select FFU equipment to evaluate airflow and energy performance.",
        roomTitle: "Room Configuration",
        equipmentTitle: "FFU Equipment Selection",
        resultsTitle: "Engineering Analysis",
        energyTitle: "Energy Estimation",

        roomLength: "Room Length (m)",
        roomWidth: "Room Width (m)",
        roomHeight: "Clear Room Height (m)",
        targetACH: "Target Air Changes (ACH)",
        manufacturer: "Manufacturer",
        model: "FFU Model",
        selectManufacturer: "Select Manufacturer",
        selectModel: "Select Model",
        selectHint: "Select an FFU model to view its specifications.",

        requiredFFU: "Required FFU Quantity",
        totalAirflow: "Total Airflow",
        actualACH: "Estimated Actual ACH",
        fanPower: "Total FFU Fan Power",
        calculationStatus: "Calculation Status",
        initialMessage: "Load the FFU database, select an FFU model, and enter valid room parameters to begin.",
        selectModelFirst: "Select an FFU manufacturer and model to continue.",
        invalidRoomInputs: "Check the FAB geometry and enter a positive target ACH.",
        readyToCalculate: "Equipment and room parameters are ready. Select Calculate Performance to run the preliminary analysis.",
        parametersChanged: "Parameters have changed. Run the calculation again to update the results.",
        airflowUnavailable: "The selected FFU does not have a usable airflow value in the equipment database.",
        calculated: "Calculation completed.",
        calculate: "Calculate Performance",

        energyRate: "Electricity Rate (NT$/kWh)",
        operatingHours: "Operating Hours per Day",
        dailyEnergy: "Daily Energy Consumption",
        monthlyCost: "Estimated Monthly Electricity Cost",
        annualCost: "Estimated Annual Electricity Cost",

        connected: "Connected",
        loading: "Connecting...",
        connectionError: "Connection Error",
        apiError: "Unable to load FFU data. Check the API connection and try again.",
        notProvided: "Not specified",
        unavailable: "Unavailable",
        equipmentID: "Equipment ID",
        motorType: "Motor Type",
        dimensions: "Dimensions (L × W × H)",
        airflow: "Catalog Airflow Range",
        airflowBasis: "Airflow Basis",
        powerRange: "Power Range",
        catalogFanPower: "Catalog Fan Power",
        ratedPower: "Rated Power",
        powerBasis: "Power Basis",
        pressure: "Pressure Range",
        pressureType: "Pressure Type",
        filterType: "Filter Type",
        filterDimensions: "Filter Dimensions",
        weight: "Weight",
        efficiency: "Maximum Efficiency",
        verifiedDate: "Verified Date",
        notes: "Engineering Notes",
        source: "Manufacturer Source",
        footer: "CLEANROOM LAYOUT & ENERGY DECISION SUPPORT SYSTEM",

        unitFFU: "Units",
        unitPowerEstimated: "kW · estimated",
        unitPowerUnavailable: "Not verified",
        unitEnergy: "kWh",
        unitCost: "NT$",
        airflowRangeNote: "For a catalog airflow range, its midpoint is used as a preliminary design airflow; this is not a verified duty point.",
        airflowSingleNote: "The single airflow value listed in the database is used as the preliminary operating airflow.",
        powerRangeNote: "Total fan power uses the midpoint of the published power range and is an estimate, not a confirmed operating measurement.",
        powerUnavailableNote: "Electrical input power is not verified for this model, so fan power, energy consumption, and electricity cost are not estimated.",
        energyScopeNote: "Energy estimates include the selected FFU fans only. They exclude MAU, AHU, chiller, pump, lighting, and other loads. Monthly and annual costs use 30 and 365 days respectively.",
        sizingLimitNote: "This is an airflow-based preliminary sizing calculation. It does not verify ceiling layout, FFU coverage, filter loading, pressure losses, or system resistance.",
        invalidEnergyInputs: "Enter an electricity rate of zero or greater and operating hours from 0 to 24 to calculate energy costs."
    },

    zh: {
        pageTitle: "無塵室配置",
        pageDescription: "設定無塵室空間參數，選擇 FFU 設備，評估氣流與能源效能。",
        roomTitle: "空間參數設定",
        equipmentTitle: "FFU 設備選擇",
        resultsTitle: "工程分析",
        energyTitle: "能源估算",

        roomLength: "空間長度 (m)",
        roomWidth: "空間寬度 (m)",
        roomHeight: "室內淨高 (m)",
        targetACH: "目標換氣次數 (ACH)",
        manufacturer: "設備廠牌",
        model: "FFU 型號",
        selectManufacturer: "選擇廠牌",
        selectModel: "選擇型號",
        selectHint: "選擇 FFU 型號以查看設備規格。",

        requiredFFU: "所需 FFU 數量",
        totalAirflow: "總循環風量",
        actualACH: "估算實際換氣次數",
        fanPower: "FFU 風機總功率",
        calculationStatus: "計算狀態",
        initialMessage: "請先載入 FFU 資料庫、選擇設備型號，並輸入有效的空間參數。",
        selectModelFirst: "請先選擇 FFU 設備廠牌與型號。",
        invalidRoomInputs: "請確認 FAB 空間與結構設定有效，並輸入大於 0 的目標 ACH。",
        readyToCalculate: "設備與空間參數已就緒，按下「計算效能」即可進行初步分析。",
        parametersChanged: "參數已變更，請重新計算以更新結果。",
        airflowUnavailable: "資料庫中沒有此 FFU 可用的風量數值，無法進行計算。",
        calculated: "計算完成。",
        calculate: "計算效能",

        energyRate: "電價 (NT$/kWh)",
        operatingHours: "每日運轉時數",
        dailyEnergy: "每日耗電量",
        monthlyCost: "估算每月電費",
        annualCost: "估算每年電費",

        connected: "連線成功",
        loading: "連線中...",
        connectionError: "連線錯誤",
        apiError: "無法取得 FFU 資料，請檢查 API 連線後再試一次。",
        notProvided: "未提供資料",
        unavailable: "無法估算",
        equipmentID: "設備編號",
        motorType: "馬達類型",
        dimensions: "設備尺寸 (長 × 寬 × 高)",
        airflow: "型錄風量範圍",
        airflowBasis: "風量資料依據",
        powerRange: "功率範圍",
        catalogFanPower: "型錄風機功率",
        ratedPower: "額定功率",
        powerBasis: "功率資料依據",
        pressure: "壓力範圍",
        pressureType: "壓力類型",
        filterType: "濾網類型",
        filterDimensions: "濾網尺寸",
        weight: "設備重量",
        efficiency: "最高效率",
        verifiedDate: "資料查證日期",
        notes: "工程備註",
        source: "原廠資料來源",
        footer: "無塵室配置與能源決策輔助系統",

        unitFFU: "台",
        unitPowerEstimated: "kW · 估算值",
        unitPowerUnavailable: "未經確認",
        unitEnergy: "kWh",
        unitCost: "NT$",
        airflowRangeNote: "型錄提供風量範圍時，本系統採上下限中點作為初步設計風量；此數值並非經確認的實際運轉工作點。",
        airflowSingleNote: "本次採用資料庫所列的單一風量數值作為初步運轉風量。",
        powerRangeNote: "風機總功率採用型錄功率範圍的中點估算，並非經確認的實際運轉量測值。",
        powerUnavailableNote: "此型號未提供可確認的電氣輸入功率，因此不估算風機功率、耗電量及電費。",
        energyScopeNote: "能源估算僅包含所選 FFU 風機，不包含 MAU、AHU、冰水主機、泵浦、照明及其他負載；每月與每年分別以 30 天及 365 天計算。",
        sizingLimitNote: "此計算僅為依風量進行的初步數量估算，尚未驗證天花配置、FFU 覆蓋率、濾網負載、壓力損失及系統阻力。",
        invalidEnergyInputs: "請輸入大於或等於 0 的電價，以及 0 至 24 小時之間的每日運轉時數，才能估算能源費用。"
    }
};


/* =========================================
   04. GENERAL HELPERS
========================================= */

function getTranslation() {
    return translations[currentLanguage];
}

function escapeHTML(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function toNumberOrNull(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function formatNumber(value, maximumFractionDigits = 1) {
    if (!Number.isFinite(value)) {
        return getTranslation().unavailable;
    }

    return new Intl.NumberFormat(
        currentLanguage === "zh" ? "zh-TW" : "en-US",
        { maximumFractionDigits }
    ).format(value);
}

function displayValue(value, suffix = "") {
    const t = getTranslation();

    if (value === null || value === undefined || value === "") {
        return t.notProvided;
    }

    return `${value}${suffix}`;
}

function displayRange(min, max, suffix = "") {
    const t = getTranslation();
    const minValue = toNumberOrNull(min);
    const maxValue = toNumberOrNull(max);

    if (minValue === null || maxValue === null) {
        return t.notProvided;
    }

    return `${formatNumber(minValue, 2)}–${formatNumber(maxValue, 2)} ${suffix}`;
}

function getRoomParameters() {
    return {
        length: toNumberOrNull(elements.roomLength.value),
        width: toNumberOrNull(elements.roomWidth.value),
        height: toNumberOrNull(elements.roomHeight.value),
        targetACH: toNumberOrNull(elements.targetACH.value)
    };
}

function hasValidRoomParameters() {
    const room = getRoomParameters();

    return fabGeometry.getGeometry().valid &&
        [room.length, room.width, room.height, room.targetACH]
            .every(value => value !== null && value > 0) &&
        Number.isFinite(room.length * room.width * room.height * room.targetACH);
}

function getEnergyParameters() {
    return {
        rate: toNumberOrNull(elements.electricityRate.value),
        hours: toNumberOrNull(elements.operatingHours.value)
    };
}

function hasValidEnergyParameters() {
    const energy = getEnergyParameters();

    return energy.rate !== null && energy.rate >= 0 &&
        energy.hours !== null && energy.hours >= 0 && energy.hours <= 24;
}


/* =========================================
   05. ENGINEERING DATA INTERPRETATION
========================================= */

function getDesignAirflow(equipment) {
    if (!equipment) {
        return null;
    }

    const min = toNumberOrNull(equipment.airflow_min_m3h);
    const max = toNumberOrNull(equipment.airflow_max_m3h);

    if (min === null || max === null || min <= 0 || max < min) {
        return null;
    }

    const isRange = max > min;

    return {
        value: isRange ? (min + max) / 2 : min,
        isRange,
        min,
        max,
        basis: equipment.airflow_basis || ""
    };
}

function getFanPowerEstimate(equipment) {
    if (!equipment) {
        return null;
    }

    const min = toNumberOrNull(equipment.power_min_w);
    const max = toNumberOrNull(equipment.power_max_w);

    // Only use an explicitly supplied power range. Do not treat rated_power_w
    // as normal consumption and do not treat unverified catalog_fan_power_w
    // as confirmed electrical input.
    if (min === null || max === null || min <= 0 || max < min) {
        return null;
    }

    return {
        value: (min + max) / 2,
        isRange: max > min,
        min,
        max,
        basis: equipment.power_basis || ""
    };
}


/* =========================================
   06. API STATUS AND EQUIPMENT LISTS
========================================= */

function updateAPIStatus(mode) {
    apiStatusMode = mode;

    const t = getTranslation();
    elements.apiStatus.classList.remove("connected", "error");

    if (mode === "connected") {
        elements.apiStatus.classList.add("connected");
        elements.apiStatusText.textContent =
            `${t.connected} · ${catalogEquipment.length} FFUs + ${customEquipment.length} ${trUI("custom","自訂")}`;
    } else if (mode === "error") {
        elements.apiStatus.classList.add("error");
        elements.apiStatusText.textContent = t.connectionError;
    } else {
        elements.apiStatusText.textContent = t.loading;
    }
}

function loadManufacturers(selectedValue = "") {
    const select = elements.manufacturerSelect;
    const t = getTranslation();

    const manufacturers = [
        ...new Set(
            equipmentList
                .map(item => item.manufacturer)
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b));

    select.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = t.selectManufacturer;
    select.appendChild(defaultOption);

    manufacturers.forEach(manufacturer => {
        const option = document.createElement("option");
        option.value = manufacturer;
        option.textContent = manufacturer;
        select.appendChild(option);
    });

    select.value = selectedValue;
}

function loadModels(manufacturer, selectedID = "") {
    const select = elements.modelSelect;
    const t = getTranslation();

    select.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = t.selectModel;
    select.appendChild(defaultOption);

    const models = equipmentList.filter(
        item => item.manufacturer === manufacturer
    );

    models.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;

        const modelName = currentLanguage === "zh"
            ? item.model_zh || item.model
            : item.model;

        option.textContent = `${modelName} (${item.id})`;
        select.appendChild(option);
    });

    select.disabled = models.length === 0;
    select.value = selectedID;
}


/* =========================================
   07. EQUIPMENT SPECIFICATIONS
========================================= */

function renderEquipmentDetails(item) {
    const t = getTranslation();

    if (!item) {
        elements.equipmentDetails.innerHTML = `
            <p class="empty-message">${escapeHTML(t.selectHint)}</p>
        `;
        return;
    }

    const dimensions = [item.length_mm, item.width_mm, item.height_mm];
    const filterDimensions = [
        item.filter_length_mm,
        item.filter_width_mm,
        item.filter_depth_mm
    ];

    const dimensionText = dimensions.slice(0,2).every(v=>Number(v)>0) ? `${dimensions.map(v=>Number(v)>0?v:"—").join(" × ")} mm` : t.notProvided;

    const filterDimensionText = filterDimensions.slice(0,2).every(v=>Number(v)>0) ? `${filterDimensions.map(v=>Number(v)>0?v:"—").join(" × ")} mm` : t.notProvided;

    const specifications = [
        { label: t.equipmentID, value: item.id },
        { label: t.motorType, value: item.motor_type },
        { label: t.dimensions, value: dimensionText },
        {
            label: t.airflow,
            value: displayRange(item.airflow_min_m3h, item.airflow_max_m3h, "m³/h")
        },
        { label: t.airflowBasis, value: item.airflow_basis },
        {
            label: t.powerRange,
            value: displayRange(item.power_min_w, item.power_max_w, "W")
        },
        { label: t.catalogFanPower, value: displayValue(item.catalog_fan_power_w, " W") },
        { label: t.ratedPower, value: displayValue(item.rated_power_w, " W") },
        { label: t.powerBasis, value: item.power_basis },
        {
            label: t.pressure,
            value: displayRange(item.pressure_min_pa, item.pressure_max_pa, "Pa")
        },
        { label: t.pressureType, value: item.pressure_type },
        { label: t.filterType, value: item.filter_type },
        { label: t.filterDimensions, value: filterDimensionText },
        ...(item.custom?[{label:trUI("Effective filter area","有效出風面積"),value:displayValue(item.effective_filter_area_m2," m²")},{label:trUI("Test particle size","測試粒徑"),value:displayValue(item.test_particle_um," µm")}]:[]),
        { label: t.weight, value: displayValue(item.weight_kg, " kg") },
        { label: t.efficiency, value: displayValue(item.max_efficiency_pct, "%") },
        { label: t.verifiedDate, value: item.verified_date },
        { label: t.notes, value: item.notes, fullWidth: true }
    ];

    const specificationHTML = specifications.map(spec => `
        <div class="spec-item${spec.fullWidth ? " spec-item--notes" : ""}">
            <span>${escapeHTML(spec.label)}</span>
            <strong>${escapeHTML(displayValue(spec.value))}</strong>
        </div>
    `).join("");

    let sourceHTML = "";

    if (item.source_url) {
        try {
            const url = new URL(item.source_url);

            if (url.protocol === "https:" || url.protocol === "http:") {
                sourceHTML = `
                    <p class="source-row" style="margin-top:18px;">
                        <span>${escapeHTML(t.source)}:</span>
                        <a href="${escapeHTML(url.href)}"
                           target="_blank"
                           rel="noopener noreferrer"
                           style="color:var(--accent);">
                            ${escapeHTML(item.source_url)}
                        </a>
                    </p>
                `;
            }
        } catch (error) {
            console.warn("Invalid manufacturer source URL:", item.source_url);
        }
    }

    elements.equipmentDetails.innerHTML = `
        <div class="equipment-spec-grid">${specificationHTML}</div>
        ${sourceHTML}
    `;
}


/* =========================================
   08. CALCULATION RESULTS AND MESSAGES
========================================= */

function setResultPlaceholder() {
    elements.resultFFU.textContent = "--";
    elements.resultAirflow.textContent = "--";
    elements.resultACH.textContent = "--";
    elements.resultPower.textContent = "--";

    elements.dailyEnergy.textContent = "-- kWh";
    elements.monthlyCost.textContent = "-- NT$";
    elements.annualCost.textContent = "-- NT$";

    const powerUnit = elements.resultPower
        .closest(".result-card")
        .querySelector("small");

    powerUnit.textContent = "kW";
}

function renderCalculationMessage() {
    const t = getTranslation();

    if (calculationMessageMode === "calculated" && lastCalculation) {
        const airflowNote = lastCalculation.airflow.isRange
            ? t.airflowRangeNote
            : t.airflowSingleNote;

        const powerNote = lastCalculation.power
            ? t.powerRangeNote
            : t.powerUnavailableNote;
        const energyInputNote = lastCalculation.power && !hasValidEnergyParameters()
            ? t.invalidEnergyInputs
            : "";

        elements.calculationMessage.textContent = [
            t.calculated,
            airflowNote,
            powerNote,
            t.energyScopeNote,
            t.sizingLimitNote,
            energyInputNote
        ].filter(Boolean).join(" ");
        return;
    }

    elements.calculationMessage.textContent =
        t[calculationMessageMode] || t.initialMessage;
}

function renderEnergyResults() {
    const t = getTranslation();
    if (!lastCalculation) return;
    const c = lastCalculation;
    const p = performance({volume:c.roomVolume,targetACH:c.targetACH,airflow:c.airflow.value,powerW:c.powerPerFFUW},c.quantity,getEnergyParameters());
    const display = (v,unit,digits) => v === null ? t.unavailable : `${formatNumber(v,digits)} ${unit}`;
    elements.dailyEnergy.textContent = display(p.dailyKWh,"kWh",2);
    elements.monthlyCost.textContent = display(p.monthlyCost,"NT$",0);
    elements.annualCost.textContent = display(p.annualCost,"NT$",0);
}

// Render the current editable layout.
// Compare automatic designs under identical room, ACH and energy assumptions.
let comparisonRows = null;
// The active project model is always included, independently of optional choices.
function comparisonModelIds() {
    const ids = new Set([...selectedCompare].filter(id => equipmentList.some(e => e.id === id)));
    if (selectedEquipment && equipmentList.some(e => e.id === selectedEquipment.id)) ids.add(selectedEquipment.id);
    return ids;
}
function compareEquipmentModels() {
    if (!hasValidRoomParameters() || !equipmentList.length) return;
    const room = getRoomParameters(), volume = room.length*room.width*room.height;
    const ids = comparisonModelIds();
    if(ids.size<2)return;
    comparisonRows = equipmentList.filter(e=>ids.has(e.id)).sort((a,b)=>Number(b.id===selectedEquipment?.id)-Number(a.id===selectedEquipment?.id)).map(e => {
        const airflow = getDesignAirflow(e), power = getFanPowerEstimate(e);
        const base = {name: `${e.manufacturer || ""} ${e.model || e.model_en || e.id || ""}`.trim(), id:e.id, dimension:[e.length_mm,e.width_mm].every(v=>Number(v)>0)?`${e.length_mm} × ${e.width_mm}`:"—"};
        if (!airflow) return {...base, unavailable:true};
        const args = {volume,targetACH:room.targetACH,airflow:airflow.value,powerW:power?.value??null};
        const req = sizing(volume,room.targetACH,airflow.value,args.powerW);
        const layout = req && createLayout(room,e,req.quantity,airflow.value);
        if (!layout) return {...base,required:req?.quantity,unavailable:true};
        const count=layout.plans.single.placed.size;
        const p=performance(args,count,getEnergyParameters()), m=coverageMetrics(layout,count);
        const reference=m.filterCoverage==null?null:m.filterCoverage>=25&&m.filterCoverage<=30;
        return {...base,required:req.quantity,count,ach:p.ach,coverage:m.filterCoverage,airflow:p.totalAirflow,power:p.powerKW,energy:p.annualKWh,cost:p.annualCost,meets:p.meetsTarget,reference,coverageBasis:m.coverageBasis,achRange:p.ach>=60&&p.ach<=90};
    });
    renderEquipmentComparison();
}
function renderEquipmentComparison() {
    const sec=document.getElementById("equipmentComparison");
    const zh=currentLanguage==="zh", tr=(a,b)=>zh?b:a;
    sec.querySelector("#compareTitle").textContent=tr("FFU Equipment Comparison","FFU 設備比較");
    sec.querySelector("#compareNote").textContent=tr("Same room, target ACH, operating hours and tariff; each selected model gets its own automatic full-row layout. Not the manually edited layout. Coverage uses effective area when entered, otherwise filter outer area is a proxy; energy uses entered/catalog power estimates, not verified operating points.","固定空間、目標 ACH、運轉時間與電價，各型號獨立生成完整列自動配置（非手動編輯結果）。有效面積若有提供則採用，否則使用濾網外框代理值；耗能依輸入或型錄功率估算，非已驗證工況。");
    const btn=sec.querySelector("#compareModels");btn.textContent=tr("Compare selected models","比較選取型號");btn.disabled=comparisonModelIds().size<2||!hasValidRoomParameters();
    renderCompareChoices(); renderCharts();
    const head=sec.querySelector("thead"), body=sec.querySelector("tbody");head.replaceChildren();body.replaceChildren();
    sec.querySelector("#compareStatus").textContent=comparisonRows?tr(`${comparisonRows.length} equipment records evaluated. — = unavailable.`, `已評估 ${comparisonRows.length} 筆設備資料。— 代表無資料或無法估算。`):tr("The current project model is included automatically. Select at least one other model to compare.","目前專案設備已自動納入，請至少再選一款設備進行比較。");
    if(!comparisonRows)return;
    const headers=[tr("Model","型號"),tr("Casing (mm)","外框 (mm)"),tr("Required","需求台數"),tr("Placed","配置台數"),"ACH",tr("Filter coverage (%)","濾網覆蓋率 (%)"),tr("Airflow (m³/h)","風量 (m³/h)"),"kW",tr("Annual kWh","年耗電 (kWh)"),tr("Annual NT$","年電費 (NT$)"),tr("Coverage basis","覆蓋率依據"),tr("Assessment","評估"),tr("Selection","選型")];
    const h=document.createElement("tr");for(const label of headers){const th=document.createElement("th");th.textContent=label;h.append(th);}head.append(h);
    const f=(v,d=2)=>v==null?"—":formatNumber(v,d);
    for(const r of comparisonRows){const row=document.createElement("tr");const assessment=r.unavailable?tr("Unavailable","無法配置"):(!r.meets?tr("Below target","風量不足"):tr("Target met","風量達標"))+" / "+(r.reference===null?tr("Coverage unknown","覆蓋率未知"):r.reference?tr("Coverage in range","覆蓋率符合"):tr("Coverage outside range","覆蓋率超出參考範圍"))+(!r.achRange?tr(" / ACH outside range"," / ACH 超出參考範圍"):"");
        if(r.id===selectedEquipment?.id)row.classList.add("comparison-baseline");
        for(const v of [r.name+(r.id===selectedEquipment?.id?tr(" (Current)","（目前選用）"):""),r.dimension,f(r.required,0),f(r.count,0),f(r.ach),f(r.coverage),f(r.airflow,0),f(r.power,3),f(r.energy,0),f(r.cost,0),r.coverageBasis==='effective'?tr("Effective (user)","有效面積（自訂）"):r.coverageBasis==='outer'?tr("Outer proxy","外框代理值"):"—",assessment]){const td=document.createElement("td");td.textContent=v;row.append(td);}const action=document.createElement("td");const b=document.createElement("button");b.type="button";b.className="layout-reset";b.textContent=r.id===selectedEquipment?.id?tr("Current model","目前型號"):tr("Apply","套用");b.disabled=!!r.unavailable||r.id===selectedEquipment?.id;b.addEventListener("click",()=>applyEquipment(r.id));action.append(b);row.append(action);body.append(row);}
}
function invalidateEquipmentComparison(){comparisonRows=null;renderEquipmentComparison();}

function renderLayoutPerformance() {
    const section = document.getElementById("layoutPerformance");
    if (!section) return;
    const zh = currentLanguage === "zh";
    const c = lastCalculation;
    const plan = ceilingLayout.getSnapshot();
    const tr = (en,cn) => zh ? cn : en;
    document.getElementById("engineeringBasis").textContent = tr("Required-count estimate · FFU only; excludes MAU, DCC and other HVAC loads.","需求台數估算 · 僅 FFU，不含 MAU、DCC 及其他空調耗能。");
    section.querySelector("h4").textContent = tr("Design Requirement vs. Current Layout","設計需求與目前配置");
    section.querySelector("summary").textContent = tr("Calculation formulas & assumptions","計算公式與假設");
    section.querySelector(".performance-formulas").textContent = tr(
        "V = L × W × Hclear (m³); Qtarget = V × ACHtarget (m³/h); Nrequired = ceil(Qtarget / qFFU); Qlayout = Nplaced × qFFU; ACHlayout = Qlayout / V; P = N × WFFU / 1000 (kW); Eday = P × hours; Eyear = Eday × 365; Cmonth = Eday × 30 × rate; Cyear = Eyear × rate. Published airflow and available power-range midpoints are estimates, not measured operating points. Nominal ACH is not ISO cleanliness verification.",
        "V = L × W × Hclear（m³）；Qtarget = V × ACHtarget（m³/h）；Nrequired = ceil(Qtarget / qFFU)；Qlayout = Nplaced × qFFU；ACHlayout = Qlayout / V；P = N × WFFU / 1000（kW）；Eday = P × hours；Eyear = Eday × 365；Cmonth = Eday × 30 × rate；Cyear = Eyear × rate。型錄風量及可用功率範圍中點為估算，非實測工況；名目 ACH 不代表 ISO 潔淨度驗證。");
    const status = section.querySelector(".performance-status");
    status.dataset.state = "neutral";
    const body = section.querySelector("tbody");
    section.querySelector("thead").innerHTML = `<tr><th>${tr("Metric","指標")}</th><th>${tr("Design target","設計目標")}</th><th>${tr("Required-count estimate","需求台數估算")}</th><th>${tr("Current layout","目前配置")}</th></tr>`;
    body.replaceChildren();
    if (!c) { status.textContent = tr("Calculate performance first.","請先完成效能計算。"); return; }
    const args = {volume:c.roomVolume,targetACH:c.targetACH,airflow:c.airflow.value,powerW:c.powerPerFFUW};
    const req = performance(args,c.quantity,getEnergyParameters());
    const live = plan ? performance(args,plan.count,getEnergyParameters()) : null;
    const val = (v,d=2) => v == null ? "—" : formatNumber(v,d);
    const rows = [
        [tr("FFU count (units)","FFU 台數"),c.quantity,req.count,live?.count,0],
        [tr("Airflow (m³/h)","風量（m³/h）"),c.requiredAirflow,req.totalAirflow,live?.totalAirflow,2],
        [tr("Nominal ACH","名目換氣次數"),c.targetACH,req.ach,live?.ach,4],
        [tr("Fan power (kW)","風機功率（kW）"),null,req.powerKW,live?.powerKW,3],
        [tr("Daily energy (kWh)","日耗電量（kWh）"),null,req.dailyKWh,live?.dailyKWh,2],
        [tr("Annual energy (kWh)","年耗電量（kWh）"),null,req.annualKWh,live?.annualKWh,2],
        [tr("Monthly cost (NT$)","月電費（NT$）"),null,req.monthlyCost,live?.monthlyCost,2],
        [tr("Annual cost (NT$)","年電費（NT$）"),null,req.annualCost,live?.annualCost,2]
    ];
    for (const [label,target,design,actual,d] of rows) {
        const row = document.createElement("tr");
        for (const value of [label,val(target,d),val(design,d),val(actual,d)]) {
            const cell = document.createElement("td"); cell.textContent=value; row.append(cell);
        }
        body.append(row);
    }
    status.textContent = !live ? tr("Layout unavailable; no placed-count estimate.","配置不可用，無實際配置估算。") :
        `${tr("Current layout","目前配置")} · ${live.meetsTarget ? tr("Nominal airflow target met","名目風量達標") : tr("Below nominal airflow target","名目風量未達標")} · ${val(live.count/c.quantity*100,2)}% ${tr("of required count","需求台數")}`;
    status.dataset.state = !live ? "neutral" : live.meetsTarget ? "ok" : "warning";
}

function renderCalculationResults() {
    const t = getTranslation();

    if (!lastCalculation) {
        setResultPlaceholder();
        return;
    }

    elements.resultFFU.textContent = formatNumber(lastCalculation.quantity, 0);
    elements.resultAirflow.textContent = formatNumber(lastCalculation.totalAirflow, 1);
    elements.resultACH.textContent = formatNumber(lastCalculation.actualACH, 2);

    const powerUnit = elements.resultPower
        .closest(".result-card")
        .querySelector("small");

    if (lastCalculation.totalPowerKW === null) {
        elements.resultPower.textContent = t.unavailable;
        powerUnit.textContent = t.unitPowerUnavailable;
    } else {
        elements.resultPower.textContent = formatNumber(lastCalculation.totalPowerKW, 3);
        powerUnit.textContent = t.unitPowerEstimated;
    }

    renderEnergyResults();
    renderLayoutPerformance();
}

function setPrerequisiteMessage() {
    if (apiStatusMode === "error" && !equipmentList.length) {
        calculationMessageMode = "apiError";
    } else if (apiStatusMode === "loading") {
        calculationMessageMode = "initialMessage";
    } else if (!selectedEquipment) {
        calculationMessageMode = "selectModelFirst";
    } else if (!getDesignAirflow(selectedEquipment)) {
        calculationMessageMode = "airflowUnavailable";
    } else if (!hasValidRoomParameters()) {
        calculationMessageMode = "invalidRoomInputs";
    } else {
        calculationMessageMode = "readyToCalculate";
    }

    renderCalculationMessage();
}

function updateCalculateButtonState() {
    const canCalculate = apiStatusMode !== "loading" &&
        selectedEquipment !== null &&
        getDesignAirflow(selectedEquipment) !== null &&
        hasValidRoomParameters();

    elements.calculateButton.disabled = !canCalculate;
}

function clearCalculationAndRefresh() {
    selectionConfirmed=false;
    invalidateEquipmentComparison();
    lastCalculation = null;
    ceilingLayout.update();
    setResultPlaceholder();
    renderLayoutPerformance();
    updateCalculateButtonState();
    setPrerequisiteMessage();
    refreshNavigation();
}


/* =========================================
   09. ENGINEERING CALCULATION
========================================= */

function calculatePerformance() {
    if (apiStatusMode === "loading" || !selectedEquipment) {
        setPrerequisiteMessage();
        return;
    }

    if (!hasValidRoomParameters()) {
        calculationMessageMode = "invalidRoomInputs";
        renderCalculationMessage();
        updateCalculateButtonState();
        return;
    }

    const room = getRoomParameters();
    const geometry = fabGeometry.getGeometry().geometry;
    const airflow = getDesignAirflow(selectedEquipment);
    const power = getFanPowerEstimate(selectedEquipment);

    if (!airflow || airflow.value <= 0) {
        calculationMessageMode = "airflowUnavailable";
        renderCalculationMessage();
        updateCalculateButtonState();
        return;
    }

    const roomVolume = geometry.volume;
    const powerPerFFUW = power ? power.value : null;
    const result = sizing(roomVolume, room.targetACH, airflow.value, powerPerFFUW);
    if (!result) {
        clearCalculationAndRefresh();
        elements.calculationMessage.textContent = currentLanguage === "zh" ? "需求數量超出可計算範圍。" : "Required quantity exceeds supported numeric range.";
        return;
    }
    const quantity = result.quantity;
    const needsNewLayout = lastCalculation === null;
    lastCalculation = {geometry, roomVolume, targetACH:room.targetACH, airflow, power, powerPerFFUW, ...result};

    if (needsNewLayout) ceilingLayout.update(room, selectedEquipment, quantity, airflow.value);

    calculationMessageMode = "calculated";
    renderCalculationResults();
    renderCalculationMessage();
    updateCalculateButtonState();
    refreshNavigation();
    showPage(2);
}


/* =========================================
   10. LANGUAGE SWITCHING
========================================= */

function applyLanguage() {
    renderEquipmentComparison();
    const t = getTranslation();
    renderLayoutPerformance();
    ceilingLayout.setLanguage(currentLanguage);
    fabGeometry.setLanguage(currentLanguage);

    const selectedManufacturer = elements.manufacturerSelect.value;
    const selectedModelID = elements.modelSelect.value;

    document.documentElement.lang = currentLanguage === "zh" ? "zh-Hant" : "en";
    elements.languageToggle.textContent = currentLanguage === "en" ? "中文" : "English";

    document.getElementById("pageTitle").textContent = t.pageTitle;
    document.getElementById("pageDescription").textContent = t.pageDescription;
    document.getElementById("roomSectionTitle").textContent = t.roomTitle;
    document.getElementById("equipmentSectionTitle").textContent = t.equipmentTitle;
    document.getElementById("resultsSectionTitle").textContent = t.resultsTitle;
    document.getElementById("energySectionTitle").textContent = t.energyTitle;

    const labelTranslations = {
        roomLength: t.roomLength,
        roomWidth: t.roomWidth,
        roomHeight: t.roomHeight,
        targetACH: t.targetACH,
        manufacturerSelect: t.manufacturer,
        modelSelect: t.model,
        electricityRate: t.energyRate,
        operatingHours: t.operatingHours
    };

    Object.entries(labelTranslations).forEach(([id, labelText]) => {
        const label = document.querySelector(`label[for="${id}"]`);
        if (label) {
            label.textContent = labelText;
        }
    });

    const resultLabels = [
        t.requiredFFU,
        currentLanguage === "zh" ? "需求台數估算總風量" : "Supply at Required Count",
        currentLanguage === "zh" ? "需求台數估算 ACH" : "Nominal ACH at Required Count",
        currentLanguage === "zh" ? "需求台數估算功率" : "Power at Required Count"
    ];

    document.querySelectorAll(".result-card > span").forEach((element, index) => {
        if (resultLabels[index]) {
            element.textContent = resultLabels[index];
        }
    });

    const resultUnits = document.querySelectorAll(".result-card small");
    if (resultUnits[0]) resultUnits[0].textContent = t.unitFFU;
    if (resultUnits[1]) resultUnits[1].textContent = "m³/h";
    if (resultUnits[2]) resultUnits[2].textContent = "ACH";

    document.querySelector(".calculation-panel h4").textContent = t.calculationStatus;
    elements.calculateButton.textContent = trUI("Calculate & generate layout →","計算並生成配置 →");

    document.querySelector(".energy-results > div:nth-child(1) span").textContent = t.dailyEnergy;
    document.querySelector(".energy-results > div:nth-child(2) span").textContent = t.monthlyCost;
    document.querySelector(".energy-results > div:nth-child(3) span").textContent = t.annualCost;
    document.querySelector(".footer p").textContent = t.footer;

    // Rebuild select labels in the active language without discarding selections.
    loadManufacturers(selectedManufacturer);
    loadModels(selectedManufacturer, selectedModelID);

    if (selectedEquipment) {
        renderEquipmentDetails(selectedEquipment);
    } else {
        renderEquipmentDetails(null);
    }

    updateAPIStatus(apiStatusMode);
    updateCalculateButtonState();
    renderCalculationResults();
    renderCalculationMessage();
    renderWorkspaceLanguage();
}


/* =========================================
   11. EVENT LISTENERS
========================================= */

elements.manufacturerSelect.addEventListener("change", event => {
    const manufacturer = event.target.value;

    selectedEquipment = null;
    loadModels(manufacturer);
    renderEquipmentDetails(null);
    clearCalculationAndRefresh();
});

elements.modelSelect.addEventListener("change", event => {
    const equipmentID = event.target.value;

    selectedEquipment = equipmentList.find(
        item => item.id === equipmentID
    ) || null;

    renderEquipmentDetails(selectedEquipment);
    clearCalculationAndRefresh();
});

[
    elements.targetACH
].forEach(input => {
    input.addEventListener("input", () => {
        clearCalculationAndRefresh();
    });
});

[elements.electricityRate, elements.operatingHours].forEach(input => {
    input.addEventListener("input", () => {
        invalidateEquipmentComparison();
        if (lastCalculation) {
            renderEnergyResults();
            renderLayoutPerformance();
        }
    });
});

document.getElementById("compareModels").addEventListener("click",compareEquipmentModels);

elements.calculateButton.addEventListener("click", calculatePerformance);

elements.languageToggle.addEventListener("click", () => {
    currentLanguage = currentLanguage === "en" ? "zh" : "en";
    applyLanguage();
});


/* =========================================
   12. INITIALIZE APPLICATION
========================================= */

async function initializeApplication() {
    renderEquipmentComparison();
    renderLayoutPerformance();
    updateAPIStatus("loading");
    setPrerequisiteMessage();
    updateCalculateButtonState();

    try {
        const response = await getEquipment();

        if (!Array.isArray(response)) {
            throw new TypeError("The FFU API did not return an equipment array.");
        }

        catalogEquipment = response;
        equipmentList = [...catalogEquipment,...customEquipment];

        if (equipmentList.length === 0) {
            throw new Error("No FFU equipment records were returned by the API.");
        }

        console.log("FFU Equipment Loaded:", equipmentList);

        updateAPIStatus("connected");
        loadManufacturers(selectedEquipment?.manufacturer||"");
        applyLanguage();
        setPrerequisiteMessage();
        updateCalculateButtonState();

        console.log(`Successfully loaded ${equipmentList.length} FFU records.`);
    } catch (error) {
        console.error("Application Initialization Failed:", error);

        catalogEquipment = [];
        equipmentList = [...customEquipment];
        selectedEquipment = null;
        updateAPIStatus("error");
        renderEquipmentDetails(null);
        calculationMessageMode = "apiError";
        renderCalculationMessage();
        loadManufacturers();
        applyLanguage();
        setPrerequisiteMessage();
        updateCalculateButtonState();
    }
}

const spatialView = setupSpatialView(document.getElementById("page4"), () => {const snapshot=ceilingLayout.getSnapshot();return lastCalculation&&snapshot&&selectedEquipment?[lastCalculation.geometry,snapshot,selectedEquipment]:null;});

/* =========================================
   STEP 08. SCENARIO COMPARISON
   Collects the live design into a frozen snapshot; loading restores inputs + model only.
========================================= */
function collectScenarioState(){
 if(!lastCalculation||!selectedEquipment)return {error:{en:'Calculate performance first (page 1).',zh:'請先完成第 1 頁的效能計算。'}};
 const plan=ceilingLayout.getSnapshot();
 if(!plan)return {error:{en:'Generate the FFU layout first (page 2).',zh:'請先在第 2 頁生成 FFU 配置。'}};
 const c=lastCalculation,energy=getEnergyParameters();
 const p=performance({volume:c.roomVolume,targetACH:c.targetACH,airflow:c.airflow.value,powerW:c.powerPerFFUW},plan.count,energy);
 const report=spatialView.getClashReport?.(),record=spatialView.getClashRecord?.();
 let clash=null;
 if(report){const pr=record&&record.baseline!==null?clashProgress(record):null;
  clash={hard:report.counts.hard,clearance:report.counts.clearance,open:pr?pr.open+pr.deferred+pr.coordination:null,coordination:pr?pr.coordination:null,percent:pr?pr.percent:null};}
 return {state:{room:getRoomParameters(),geometry:fabGeometry.getInputs(),energy,layoutEdited:!!plan.edited,
  equipment:{id:selectedEquipment.id,label:`${selectedEquipment.manufacturer||''} ${selectedEquipment.model||selectedEquipment.id}`.trim(),custom:!!selectedEquipment.custom},
  metrics:{required:c.quantity,count:plan.count,ach:p?.ach??null,coverage:plan.coverage?.filterCoverage??null,coverageBasis:plan.coverage?.coverageBasis??null,
   totalAirflow:p?.totalAirflow??null,powerKW:p?.powerKW??null,annualKWh:p?.annualKWh??null,annualCost:p?.annualCost??null,routes:spatialView.getRoutes?.().length??0,clash}}};
}
function applyScenario(s){
 const e=equipmentList.find(x=>x.id===s.inputs.equipment.id);
 if(!e)return {message:{en:`FFU model “${s.inputs.equipment.label}” is not in the current catalog (custom equipment may have been deleted).`,zh:`目前型錄找不到 FFU 型號「${s.inputs.equipment.label}」（自訂設備可能已被刪除）。`}};
 if(!window.confirm(trUI('Load this scenario? Current inputs are replaced and the layout is regenerated. Manual FFU edits, MEP routes and openings are not restored.','載入此方案？目前輸入參數將被取代並重新生成配置。手動 FFU 編輯、管線及開孔不會還原。')))return null;
 fabGeometry.setInputs(s.inputs.geometry);
 elements.targetACH.value=s.inputs.room.targetACH;
 if(s.inputs.energy.hours!==null)elements.operatingHours.value=s.inputs.energy.hours;
 if(s.inputs.energy.rate!==null)elements.electricityRate.value=s.inputs.energy.rate;
 selectedEquipment=e;loadManufacturers(e.manufacturer);loadModels(e.manufacturer,e.id);renderEquipmentDetails(e);
 clearCalculationAndRefresh();calculatePerformance();
 const ok=!!lastCalculation,message=ok?{en:`“${s.name}” loaded and recalculated (page 2).`,zh:`已載入「${s.name}」並重新計算（第 2 頁）。`}:{en:'Inputs loaded, but the calculation could not run; check page 1.',zh:'參數已載入，但無法完成計算，請檢查第 1 頁。'};
 for(const el of document.querySelectorAll('[data-scenario-status]'))el.textContent=trUI(message.en,message.zh);
 return {message};
}
scenarioUI=setupScenarioUI(document.querySelector('#page5 .panel'),{collect:collectScenarioState,apply:applyScenario});
/* =========================================
   STEP 09. RESULTS & EXPORT
========================================= */
function gatherExport(){
 const st=collectScenarioState();if(st.error)return {error:st.error};
 const snapshot=ceilingLayout.getSnapshot(),metrics=makeScenario(st.state,{name:'current'}).metrics;
 let model=spatialView.getModel?.();
 if(!model)model=buildSpatialModel(lastCalculation.geometry,snapshot,selectedEquipment);
 const routes=spatialView.getRoutes?.()||[],report=spatialView.getClashReport?.(),record=spatialView.getClashRecord?.();
 const systemName=k=>{const n=SYSTEMS[k]?.name;return n?`${n[0]} / ${n[1]}`:k;};
 const label=st.state.equipment.label,room=st.state.room;
 const canvas3d=spatialView.getModel?.()?spatialView.getCanvas?.():null; // rendered only after page 4 has been opened
 return {label,room,metrics,snapshot,model,routes,systemName,canvas3d,
  layoutSvg:document.getElementById('layoutDrawing')?.querySelector('*')?document.getElementById('layoutDrawing'):null,
  scenarios:scenarioUI.getItems(),baseline:scenarioUI.getBaseline(),
  clashCSV:spatialView.getClashHistoryCSV?.()||null,clashMarkers:report?(spatialView.getOpenClashes?.()||[]):[],
  project:time=>buildProject({time,lang:currentLanguage,geometry:fabGeometry.getInputs(),targetACH:room.targetACH,energy:st.state.energy,
   equipment:{id:selectedEquipment.id,label,record:selectedEquipment},metrics,snapshot,routes,
   clash:report?{counts:report.counts,progress:record&&record.baseline!==null?clashProgress(record):null,openingRequests:record?.requests||[]}:null,
   scenarios:scenarioUI.getItems(),baseline:scenarioUI.getBaseline()})};
}
function importProjectFile(p){
 const e=equipmentList.find(x=>x.id===p.inputs.equipment.id);
 if(!e)return {en:`FFU model “${p.inputs.equipment.label||p.inputs.equipment.id}” is not in the current catalog; add it as custom equipment first.`,zh:`目前型錄沒有 FFU 型號「${p.inputs.equipment.label||p.inputs.equipment.id}」，請先新增為自訂設備。`};
 if(!window.confirm(trUI('Import this project? Current inputs and saved scenarios are replaced.','匯入此專案？目前的輸入參數與已存方案將被取代。')))return null;
 fabGeometry.setInputs(p.inputs.geometry);elements.targetACH.value=p.inputs.targetACH;
 if(p.inputs.energy?.hours!=null)elements.operatingHours.value=p.inputs.energy.hours;if(p.inputs.energy?.rate!=null)elements.electricityRate.value=p.inputs.energy.rate;
 const n=scenarioUI.replace(p.scenarios?.items||[],p.scenarios?.baseline);
 selectedEquipment=e;loadManufacturers(e.manufacturer);loadModels(e.manufacturer,e.id);renderEquipmentDetails(e);clearCalculationAndRefresh();calculatePerformance();
 return lastCalculation?{en:`Project imported: inputs restored, ${n} scenario(s) loaded, recalculated (page 2).`,zh:`專案已匯入：已還原輸入參數、載入 ${n} 個方案並重新計算（第 2 頁）。`}:{en:'Project imported, but the calculation could not run; check page 1.',zh:'專案已匯入，但無法完成計算，請檢查第 1 頁。'};
}
exportUI=setupExportUI(document.querySelector('#page6 .panel'),{gather:gatherExport,importProject:importProjectFile});
for(const b of document.querySelectorAll('[data-save-scenario]'))b.addEventListener('click',()=>{const r=scenarioUI.saveCurrent();for(const el of document.querySelectorAll('[data-scenario-status]'))el.textContent=r.message;});
setupWorkspace();
initializeApplication();

function trUI(en,zh){return currentLanguage==='zh'?zh:en;}
function uiText(key){return ui[key][currentLanguage==='zh'?1:0];}
function refreshNavigation(){
 const nav=document.getElementById('pageNav');if(!nav)return;
 for(const b of nav.querySelectorAll('button')){const n=Number(b.dataset.go);b.disabled=n===2&&!lastCalculation||n===3&&!lastCalculation||n===4&&!selectionConfirmed;b.setAttribute('aria-current',n===currentPage?'step':'false');}
 const lock4=document.getElementById('navigationStatus');
 if(lock4)lock4.textContent=lastCalculation&&!selectionConfirmed?trUI('Page 04 opens after confirming the equipment on page 03. After a recalculation, confirm the equipment again; then check the MEP routes and run clash detection again on page 04.','第 04 頁需在第 03 頁確認設備後開啟。重新計算後請再確認一次設備，並在第 04 頁重新檢查管線及執行碰撞檢查。'):'';
 for(const b of document.querySelectorAll('[data-go]:not(#pageNav button)')){const n=Number(b.dataset.go);b.disabled=n===2&&!lastCalculation||n===3&&!lastCalculation||n===4&&(!lastCalculation||!ceilingLayout.getSnapshot());}
}
function showPage(n){
 if(n>=2&&n<=3&&!lastCalculation)return;
 if(n===4&&!selectionConfirmed)return;
 currentPage=n;for(let i=1;i<=6;i++)document.getElementById('page'+i).hidden=i!==n;
 refreshNavigation();document.getElementById('pageTitle').textContent=uiText('stage'+n);
 document.getElementById('pageDescription').textContent=n===1?getTranslation().pageDescription:trUI('Current project · shared design state','目前專案 · 共用設計資料');
 if(n===4) spatialView.refresh(currentLanguage);
 if(n===5) scenarioUI?.refresh(currentLanguage);
 if(n===6) exportUI?.refresh(currentLanguage);
 window.scrollTo(0,0);
}
function renderWorkspaceLanguage(){
 for(const el of document.querySelectorAll('[data-ui]'))el.textContent=uiText(el.dataset.ui);
 for(const b of document.querySelectorAll('#pageNav button'))b.textContent=`0${b.dataset.go} · ${uiText('stage'+b.dataset.go)}`;
 for(const [key,en,zh] of fields){const label=document.querySelector(`label[for="custom-${key}"]`);if(label)label.textContent=trUI(en,zh);}
 document.getElementById('pageTitle').textContent=uiText('stage'+currentPage);
 if(currentPage!==1)document.getElementById('pageDescription').textContent=trUI('Current project · shared design state','目前專案 · 共用設計資料');
 renderCustomList();refreshNavigation();
 if(currentPage===4) spatialView.refresh(currentLanguage);
 scenarioUI?.refresh(currentLanguage);
 exportUI?.refresh(currentLanguage);
}
function renderCompareChoices(){
 const box=document.getElementById('compareChoices');box.replaceChildren();
 const ordered=[...equipmentList].sort((a,b)=>Number(b.id===selectedEquipment?.id)-Number(a.id===selectedEquipment?.id));
 for(const e of ordered){
  const baseline=e.id===selectedEquipment?.id;
  const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
  input.type='checkbox';input.checked=baseline||selectedCompare.has(e.id);input.disabled=baseline;
  label.classList.toggle('comparison-baseline',baseline);
  span.textContent=`${e.manufacturer} · ${e.model||e.id}${e.custom?trUI(' (custom)','（自訂）'):''}${baseline?trUI(' — Current project · included',' — 目前選用 · 自動納入'):''}`;
  input.addEventListener('change',()=>{if(input.checked)selectedCompare.add(e.id);else selectedCompare.delete(e.id);comparisonRows=null;renderEquipmentComparison();[...box.querySelectorAll('input')][ordered.indexOf(e)]?.focus();});
  label.append(input,span);box.append(label);
 }
}
function renderCharts(){
 const box=document.getElementById('comparisonCharts');box.replaceChildren();if(!comparisonRows)return;
 for(const [key,en,zh,unit] of [['count','Placed FFUs','配置台數',''],['coverage','Filter coverage','濾網覆蓋率','%'],['ach','Nominal ACH','名目 ACH',''],['energy','Annual energy','年耗電量',' kWh'],['cost','Annual electricity cost','年電費',' NT$']]){
 const panel=document.createElement('section');panel.className='panel';const title=document.createElement('h4');title.textContent=trUI(en,zh);panel.append(title);const max=Math.max(0,...comparisonRows.map(r=>Number.isFinite(r[key])?r[key]:0));
 for(const r of comparisonRows){const row=document.createElement('div');row.className='chart-row';const name=document.createElement('span');name.textContent=r.name+(r.id===selectedEquipment?.id?trUI(' (Current)','（目前選用）'):'');const cell=document.createElement('div'),track=document.createElement('div'),fill=document.createElement('div'),value=document.createElement('div');track.className='chart-track';fill.className='chart-fill';value.className='chart-value';fill.style.width=`${max&&Number.isFinite(r[key])?r[key]/max*100:0}%`;value.textContent=Number.isFinite(r[key])?formatNumber(r[key],2)+unit:'—';track.append(fill);cell.append(track,value);row.append(name,cell);panel.append(row);}
 box.append(panel);}
}
function applyEquipment(id){
 const e=equipmentList.find(x=>x.id===id);if(!e)return;
 if(lastCalculation&&selectedEquipment?.id!==id&&!window.confirm(trUI('Applying a different model regenerates the ceiling layout and discards manual edits. Continue?','更換型號會重新生成天花板配置，並清除手動編輯。繼續嗎？')))return;
 selectedEquipment=e;loadManufacturers(e.manufacturer);loadModels(e.manufacturer,e.id);renderEquipmentDetails(e);clearCalculationAndRefresh();calculatePerformance();
}
function renderCustomList(){
 const box=document.getElementById('customList');box.replaceChildren();for(const e of customEquipment){const row=document.createElement('div');row.className='custom-item';const label=document.createElement('span');label.textContent=`${e.manufacturer} · ${e.model}`;row.append(label);for(const [action,en,zh] of [['edit','Edit','編輯'],['delete','Delete','刪除']]){const b=document.createElement('button');b.className='layout-reset';b.type='button';b.textContent=trUI(en,zh);b.addEventListener('click',()=>action==='edit'?editCustom(e):deleteCustom(e));row.append(b);}box.append(row);}
}
function editCustom(e){
 editingCustom=e?.id??null;const form=document.getElementById('customForm');form.reset();
 if(e)for(const [key] of fields){let v=e[key];if(key==='airflow_min_m3h'&&e.rated_airflow_m3h!=null)v=e.catalog_airflow_min_m3h;if(key==='airflow_max_m3h'&&e.rated_airflow_m3h!=null)v=e.catalog_airflow_max_m3h;form.elements.namedItem(key).value=v??'';}
 document.getElementById('customDetails').open=true;form.elements.namedItem('manufacturer').focus();
}
function persistCustom(next){
 try{saveCustom(window.localStorage,next);}catch{document.getElementById('customStatus').textContent=trUI('Unable to save in browser storage. No changes applied.','瀏覽器儲存失敗，未套用變更。');return false;}
 customEquipment=next;equipmentList=[...catalogEquipment,...customEquipment];selectedCompare=new Set([...selectedCompare].filter(id=>equipmentList.some(e=>e.id===id)));renderCustomList();updateAPIStatus(apiStatusMode);invalidateEquipmentComparison();return true;
}
function deleteCustom(e){
 if(!window.confirm(trUI('Delete this custom FFU?','刪除此自訂設備？')))return;
 if(!persistCustom(customEquipment.filter(x=>x.id!==e.id)))return;
 if(editingCustom===e.id){editingCustom=null;document.getElementById('customForm').reset();}
 if(selectedEquipment?.id===e.id){selectedEquipment=null;loadManufacturers();loadModels('');renderEquipmentDetails(null);clearCalculationAndRefresh();}else{loadManufacturers(selectedEquipment?.manufacturer||'');loadModels(selectedEquipment?.manufacturer||'',selectedEquipment?.id||'');}
 document.getElementById('customStatus').textContent=trUI('Custom equipment deleted.','已刪除自訂設備。');
}
function setupWorkspace(){
 const nav=document.getElementById('pageNav');for(let n=1;n<=6;n++){const b=document.createElement('button');b.type='button';b.dataset.go=n;nav.append(b);}
 for(const b of document.querySelectorAll('[data-go]'))b.addEventListener('click',()=>{const n=Number(b.dataset.go);if(n===4&&lastCalculation&&ceilingLayout.getSnapshot())selectionConfirmed=true;showPage(n);});
 const container=document.getElementById('customFields');for(const [key,en,zh,type,required] of fields){const group=document.createElement('div');group.className='form-group';const label=document.createElement('label'),input=document.createElement('input');label.htmlFor=input.id='custom-'+key;input.name=key;input.type=type;input.required=!!required;if(type==='number'){input.step='any';input.min='0';}else input.maxLength=key==='notes'?500:240;group.append(label,input);container.append(group);}
 document.getElementById('customForm').addEventListener('submit',e=>{e.preventDefault();const form=e.currentTarget;let record;try{record=validateCustom(Object.fromEntries(new FormData(form)),editingCustom||'custom-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)));}catch(err){const messages={required:['Required fields are missing.','缺少必填欄位。'],positive:['Numeric fields must be positive.','數值須為正數。'],efficiency:['Efficiency cannot exceed 100%.','效率不可超過100%。'],airflow:['Enter rated airflow or a valid complete range; rated flow must be within any supplied range.','請輸入額定風量或完整有效範圍；額定值須在已填範圍內。'],filter:['Filter dimensions or effective area exceed casing, or dimensions are incomplete.','濾網尺寸或有效面積超過外框，或尺寸未填完整。'],url:['Use an HTTP(S) URL.','請使用 HTTP(S) 網址。']};document.getElementById('customStatus').textContent=trUI(...(messages[err.message]||messages.required));return;}
 const next=customEquipment.filter(x=>x.id!==record.id).concat(record);if(!persistCustom(next))return;const wasSelected=selectedEquipment?.id===record.id;if(wasSelected){selectedEquipment=record;clearCalculationAndRefresh();}loadManufacturers(selectedEquipment?.manufacturer||record.manufacturer);loadModels(selectedEquipment?.manufacturer||record.manufacturer,selectedEquipment?.id||'');if(wasSelected)renderEquipmentDetails(record);editingCustom=null;form.reset();document.getElementById('customDetails').open=false;document.getElementById('customStatus').textContent=trUI('Equipment saved. Available in model selection and comparison.','設備已儲存，可於設備選擇及比較中使用。');updateCalculateButtonState();});
 document.getElementById('cancelCustom').addEventListener('click',()=>{editingCustom=null;document.getElementById('customForm').reset();document.getElementById('customDetails').open=false;});
 document.getElementById('selectAllModels').addEventListener('click',()=>{selectedCompare=new Set(equipmentList.filter(e=>e.id!==selectedEquipment?.id).map(e=>e.id));comparisonRows=null;renderEquipmentComparison();});
 document.getElementById('clearModels').addEventListener('click',()=>{selectedCompare.clear();comparisonRows=null;renderEquipmentComparison();});
 renderWorkspaceLanguage();
}

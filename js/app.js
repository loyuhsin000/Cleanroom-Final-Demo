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

import { getEquipment } from "./api.js";
import { setupCeilingLayout } from "./ceiling-layout.js";
import { setupFABGeometry } from "./fab-geometry.js";

const ceilingLayout = setupCeilingLayout(document.getElementById("ceilingLayout"));
const fabGeometry = setupFABGeometry(document.getElementById("workspace"), () => clearCalculationAndRefresh());


/* =========================================
   01. APPLICATION STATE
========================================= */

let equipmentList = [];
let selectedEquipment = null;
let currentLanguage = "en";
let apiStatusMode = "loading";
let lastCalculation = null;
let calculationMessageMode = "initialMessage";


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
            `${t.connected} · ${equipmentList.length} FFUs`;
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

    const dimensionText = dimensions.every(
        value => value !== null && value !== undefined && value !== ""
    ) ? `${dimensions.join(" × ")} mm` : t.notProvided;

    const filterDimensionText = filterDimensions.every(
        value => value !== null && value !== undefined && value !== ""
    ) ? `${filterDimensions.join(" × ")} mm` : t.notProvided;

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

    if (!lastCalculation || lastCalculation.totalPowerKW === null) {
        elements.dailyEnergy.textContent = t.unavailable;
        elements.monthlyCost.textContent = t.unavailable;
        elements.annualCost.textContent = t.unavailable;
        return;
    }

    const energyParameters = getEnergyParameters();
    const validHours = energyParameters.hours !== null &&
        energyParameters.hours >= 0 && energyParameters.hours <= 24;
    const validRate = energyParameters.rate !== null && energyParameters.rate >= 0;

    if (!validHours) {
        elements.dailyEnergy.textContent = "--";
        elements.monthlyCost.textContent = "--";
        elements.annualCost.textContent = "--";
        return;
    }

    const dailyKWh = lastCalculation.totalPowerKW * energyParameters.hours;
    elements.dailyEnergy.textContent = `${formatNumber(dailyKWh, 2)} kWh`;

    if (!validRate) {
        elements.monthlyCost.textContent = "--";
        elements.annualCost.textContent = "--";
        return;
    }

    const monthlyCost = dailyKWh * 30 * energyParameters.rate;
    const annualCost = dailyKWh * 365 * energyParameters.rate;

    elements.monthlyCost.textContent = `NT$ ${formatNumber(monthlyCost, 0)}`;
    elements.annualCost.textContent = `NT$ ${formatNumber(annualCost, 0)}`;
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
}

function setPrerequisiteMessage() {
    if (apiStatusMode === "error") {
        calculationMessageMode = "apiError";
    } else if (apiStatusMode !== "connected") {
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
    const canCalculate = apiStatusMode === "connected" &&
        selectedEquipment !== null &&
        getDesignAirflow(selectedEquipment) !== null &&
        hasValidRoomParameters();

    elements.calculateButton.disabled = !canCalculate;
}

function clearCalculationAndRefresh() {
    lastCalculation = null;
    ceilingLayout.update();
    setResultPlaceholder();
    updateCalculateButtonState();
    setPrerequisiteMessage();
}


/* =========================================
   09. ENGINEERING CALCULATION
========================================= */

function calculatePerformance() {
    if (apiStatusMode !== "connected" || !selectedEquipment) {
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
    const requiredAirflow = roomVolume * room.targetACH;
    const quantity = Math.ceil(requiredAirflow / airflow.value);
    const totalAirflow = quantity * airflow.value;
    const actualACH = totalAirflow / roomVolume;

    const powerPerFFUW = power ? power.value : null;
    const totalPowerW = powerPerFFUW === null
        ? null
        : quantity * powerPerFFUW;
    const totalPowerKW = totalPowerW === null
        ? null
        : totalPowerW / 1000;

    const needsNewLayout = lastCalculation === null;
    lastCalculation = {
        geometry,
        roomVolume,
        requiredAirflow,
        airflow,
        quantity,
        totalAirflow,
        actualACH,
        power,
        powerPerFFUW,
        totalPowerW,
        totalPowerKW
    };

    if (needsNewLayout) ceilingLayout.update(room, selectedEquipment, quantity);

    calculationMessageMode = "calculated";
    renderCalculationResults();
    renderCalculationMessage();
    updateCalculateButtonState();
}


/* =========================================
   10. LANGUAGE SWITCHING
========================================= */

function applyLanguage() {
    const t = getTranslation();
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
        t.totalAirflow,
        t.actualACH,
        t.fanPower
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
    elements.calculateButton.textContent = t.calculate;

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
        if (lastCalculation) {
            renderEnergyResults();
        }
    });
});

elements.calculateButton.addEventListener("click", calculatePerformance);

elements.languageToggle.addEventListener("click", () => {
    currentLanguage = currentLanguage === "en" ? "zh" : "en";
    applyLanguage();
});


/* =========================================
   12. INITIALIZE APPLICATION
========================================= */

async function initializeApplication() {
    updateAPIStatus("loading");
    setPrerequisiteMessage();
    updateCalculateButtonState();

    try {
        const response = await getEquipment();

        if (!Array.isArray(response)) {
            throw new TypeError("The FFU API did not return an equipment array.");
        }

        equipmentList = response;

        if (equipmentList.length === 0) {
            throw new Error("No FFU equipment records were returned by the API.");
        }

        console.log("FFU Equipment Loaded:", equipmentList);

        updateAPIStatus("connected");
        loadManufacturers();
        applyLanguage();
        setPrerequisiteMessage();
        updateCalculateButtonState();

        console.log(`Successfully loaded ${equipmentList.length} FFU records.`);
    } catch (error) {
        console.error("Application Initialization Failed:", error);

        equipmentList = [];
        selectedEquipment = null;
        updateAPIStatus("error");
        renderEquipmentDetails(null);
        calculationMessageMode = "apiError";
        renderCalculationMessage();
        updateCalculateButtonState();
    }
}

initializeApplication();

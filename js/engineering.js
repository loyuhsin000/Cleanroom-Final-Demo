// Pure client-side engineering functions. SI units; nominal steady operating point.
export function sizing(volume, targetACH, airflow, powerW = null) {
    if (![volume, targetACH, airflow].every(x => Number.isFinite(x) && x > 0)) return null;
    const requiredAirflow = volume * targetACH;
    const quantity = Math.ceil(requiredAirflow / airflow);
    if (!Number.isFinite(requiredAirflow) || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    const p = performance({volume, targetACH, airflow, powerW}, quantity);
    return {requiredAirflow, quantity, totalAirflow:p.totalAirflow, actualACH:p.ach,
        totalPowerW:p.powerKW === null ? null : quantity * powerW, totalPowerKW:p.powerKW};
}
export function performance({volume, targetACH, airflow, powerW}, count, {hours=null, rate=null} = {}) {
    if (![volume,targetACH,airflow].every(x=>Number.isFinite(x)&&x>0) || !Number.isSafeInteger(count) || count<0) return null;
    const totalAirflow = count * airflow;
    const ach = totalAirflow / volume;
    const powerKW = Number.isFinite(powerW) && powerW>0 ? count*powerW/1000 : null;
    const dailyKWh = powerKW !== null && Number.isFinite(hours) && hours>=0 && hours<=24 ? powerKW*hours : null;
    const annualKWh = dailyKWh === null ? null : dailyKWh*365;
    const cost = dailyKWh !== null && Number.isFinite(rate) && rate>=0;
    return {count,totalAirflow,ach,meetsTarget:totalAirflow>=volume*targetACH,powerKW,dailyKWh,annualKWh,
        monthlyCost:cost?dailyKWh*30*rate:null,annualCost:cost?annualKWh*rate:null};
}

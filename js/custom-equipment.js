export const storageKey='cleanroom.customFFU.v1';
export const fields=[
 ['manufacturer','Manufacturer','廠牌','text',true],['model','Model name','型號','text',true],
 ['length_mm','Casing length (mm)','外框長 (mm)','number',true],['width_mm','Casing width (mm)','外框寬 (mm)','number',true],['height_mm','Casing height (mm)','本體高 (mm)','number'],
 ['filter_length_mm','Filter outer length (mm)','濾網外框長 (mm)','number'],['filter_width_mm','Filter outer width (mm)','濾網外框寬 (mm)','number'],['effective_filter_area_m2','Effective filter area (m²)','有效出風面積 (m²)','number'],
 ['rated_airflow_m3h','Rated airflow (m³/h)','額定風量 (m³/h)','number'],['airflow_min_m3h','Minimum airflow (m³/h)','最小風量 (m³/h)','number'],['airflow_max_m3h','Maximum airflow (m³/h)','最大風量 (m³/h)','number'],['rated_power_w','Rated operating electrical input (W)','額定運轉電氣輸入 (W)','number'],['filter_type','Filter grade','濾網等級','text'],['max_efficiency_pct','Efficiency (%)','效率 (%)','number'],['test_particle_um','Test particle (µm)','測試粒徑 (µm)','number'],['source_url','Datasheet URL','型錄網址','url'],['notes','Notes','備註','text']];
export function validateCustom(raw,id){
 const r={id,custom:true};
 for(const [key,,,type,required] of fields){const v=String(raw[key]??'').trim(); if(required&&!v)throw Error('required'); if(type==='number'){r[key]=v===''?null:Number(v);if(v!==''&&(!Number.isFinite(r[key])||r[key]<=0))throw Error('positive');}else r[key]=v;}
 if(r.max_efficiency_pct>100)throw Error('efficiency');
 const {rated_airflow_m3h:a,airflow_min_m3h:lo,airflow_max_m3h:hi}=r;
 if((lo===null)!==(hi===null)||lo!==null&&hi<lo||a===null&&lo===null||a!==null&&lo!==null&&(a<lo||a>hi))throw Error('airflow');
 if(a!==null){r.catalog_airflow_min_m3h=lo;r.catalog_airflow_max_m3h=hi;r.airflow_min_m3h=a;r.airflow_max_m3h=a;}
 if(r.filter_length_mm>r.length_mm||r.filter_width_mm>r.width_mm||(r.filter_length_mm===null)!==(r.filter_width_mm===null))throw Error('filter');
 const outer=r.filter_length_mm&&r.filter_width_mm?r.filter_length_mm*r.filter_width_mm/1e6:r.length_mm*r.width_mm/1e6;
 if(r.effective_filter_area_m2>outer)throw Error('filter');
 if(r.source_url&&!/^https?:\/\//i.test(r.source_url))throw Error('url');
 r.power_min_w=r.power_max_w=r.rated_power_w;r.power_basis='User-entered operating electrical input; unverified';r.airflow_basis=a!==null?'User-entered rated airflow':'User-entered range midpoint';return r;
}
export function readCustom(storage){try{const data=JSON.parse(storage.getItem(storageKey)||'[]');return Array.isArray(data)?data.filter(r=>r&&r.custom===true&&typeof r.id==='string'&&r.id.startsWith('custom-')):[];}catch{return [];}}
export function saveCustom(storage,records){storage.setItem(storageKey,JSON.stringify(records));}

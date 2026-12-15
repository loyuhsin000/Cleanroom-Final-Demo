import assert from 'node:assert/strict';
import {createZip,crc32} from '../js/zip.js';
import {buildIFC,buildOBJ,ifcGuid,stepString,stepReal,seededGuids} from '../js/model-export.js';
import {csv,ffuCSV,routesCSV,scenariosCSV,buildProject,validateProject} from '../js/project-file.js';
import {makeScenario} from '../js/scenario.js';
import {buildSpatialModel} from '../js/model-3d.js';
import {calculateFABGeometry,FAB_DEFAULTS} from '../js/fab-geometry.js';
import {createLayout,snapshotPlan} from '../js/ceiling-layout.js';
import {demoRoutes,buildConnectedRoute} from '../js/mep-routing.js';

// 1. ZIP: readable structure, CRC, UTF-8 names, rejects unsafe names.
assert.equal(crc32(new TextEncoder().encode('123456789')),0xCBF43926);
const zip=createZip([{name:'a.txt',data:'hello'},{name:'資料/中文.csv',data:'x,y\n1,2'},{name:'b.bin',data:new Uint8Array([0,1,2,255])}]);
const dv=new DataView(zip.buffer),eocd=zip.length-22;assert.equal(dv.getUint32(eocd,true),0x06054b50);assert.equal(dv.getUint16(eocd+10,true),3);
let p=dv.getUint32(eocd+16,true);const names=[];for(let i=0;i<3;i++){assert.equal(dv.getUint32(p,true),0x02014b50);const nl=dv.getUint16(p+28,true);names.push(new TextDecoder().decode(zip.slice(p+46,p+46+nl)));
 const off=dv.getUint32(p+42,true),size=dv.getUint32(p+20,true),crc=dv.getUint32(p+16,true);const ln=dv.getUint16(off+26,true);assert.equal(crc32(zip.slice(off+30+ln,off+30+ln+size)),crc);p+=46+nl;}
assert.deepEqual(names,['a.txt','資料/中文.csv','b.bin']);
for(const bad of ['../x','/abs','']) assert.throws(()=>createZip([{name:bad,data:'x'}]));
assert.throws(()=>createZip([{name:'d',data:'1'},{name:'d',data:'2'}]),/Duplicate/);

// 2. STEP encoding helpers.
assert.equal(ifcGuid(new Uint8Array(16)),'0'.repeat(22));assert.equal(ifcGuid(new Uint8Array(16).fill(255)),'3'+'$'.repeat(21));
assert.equal(stepString("O'Neil"),"'O''Neil'");assert.equal(stepString('冰水'),"'\\X2\\51B06C34\\X0\\'");
assert.equal(stepReal(2),'2.');assert.equal(stepReal(-0.15),'-0.15');assert.equal(stepReal(1e-12),'0.');assert.throws(()=>stepReal(NaN));

// 3. IFC/OBJ from the real model: every reference defined, ASCII only, geometry counts consistent.
const g=calculateFABGeometry({...FAB_DEFAULTS}).geometry;
const eq={id:'x',length_mm:1200,width_mm:1200,filter_length_mm:1150,filter_width_mm:1150,airflow_min_m3h:1000,airflow_max_m3h:1200,height_mm:300};
const snap=snapshotPlan(createLayout({length:40,width:25,height:4.5,targetACH:75},eq,300,1100));
const m=buildSpatialModel(g,snap,eq),routes=demoRoutes(m).map(r=>buildConnectedRoute(r,m));
const ifc=buildIFC(m,routes,{guid:seededGuids(3),clashMarkers:[{id:'c',name:'Vacuum × slab',point:[1,2,3]}],systemLabel:k=>k+' 系統'});
assert.ok(ifc.text.startsWith('ISO-10303-21;')&&ifc.text.includes("FILE_SCHEMA(('IFC2X3'));")&&ifc.text.trimEnd().endsWith('END-ISO-10303-21;'));
assert.ok(!/[^\x00-\x7f]/.test(ifc.text));
const defined=new Set([...ifc.text.matchAll(/^#(\d+)=/gm)].map(x=>x[1]));assert.ok([...ifc.text.matchAll(/#(\d+)/g)].every(x=>defined.has(x[1])));
const guids=[...ifc.text.matchAll(/\('([0-9A-Za-z_$]{22})'/g)].map(x=>x[1]);assert.equal(new Set(guids).size,guids.length);
const segs=routes.reduce((a,r)=>a+r.boxes.filter(b=>b.kind==='segment').length,0);assert.equal(ifc.counts.IFCFLOWSEGMENT,segs);
assert.equal(ifc.counts.IFCFLOWTERMINAL,m.boxes.filter(b=>b.layer==='ffu').length);assert.ok(ifc.text.includes("'Clash marker'"));
assert.ok(ifc.systems>=10);assert.throws(()=>buildIFC({boxes:[],members:[]},[]),/No geometry/);
const o=buildOBJ(m,routes);const nv=(o.obj.match(/^v /gm)||[]).length;assert.equal(nv,o.vertices);
assert.ok(o.obj.split('\n').filter(l=>l.startsWith('f ')).every(l=>l.split(' ').slice(1).every(t=>+t>=1&&+t<=nv)));
assert.ok(o.mtl.includes('newmtl ffu')&&o.obj.includes('mtllib model.mtl'));

// 4. CSV and project file.
assert.equal(csv([['a','b,c','x"y','=SUM(1)',1.5,null]]),'﻿a,"b,c","x""y","=SUM(1)",1.5,\r\n');
assert.ok(ffuCSV(snap,{ceilingZ:7.6,ffuHeight:.3}).split('\r\n').length===snap.positions.length+2);
assert.ok(routesCSV(routes,k=>k).includes('demo-mau,mau,mau,rect'));
const sc=makeScenario({room:{length:40,width:25,height:4.5,targetACH:75},energy:{hours:24,rate:3.5},equipment:{id:'x',label:'X'},metrics:{required:300,count:300,ach:76,coverage:26,annualKWh:1,clash:null}},{id:'s1',name:'方案 A'});
assert.ok(scenariosCSV([sc],'s1','zh').includes('方案 A（基準）'));
const proj=buildProject({time:0,geometry:{...FAB_DEFAULTS},targetACH:75,energy:{hours:24,rate:3.5},equipment:{id:'x',label:'X'},snapshot:snap,routes,scenarios:[sc],baseline:'s1'});
const round=validateProject(JSON.stringify(proj));assert.ok(round.ok,round.errors);assert.equal(round.project.mep.routes.length,routes.length);assert.equal(round.project.layout.cells.length,snap.count);
assert.deepEqual(validateProject(JSON.stringify({...proj,version:9})).errors,['version']);
for(const [bad,code] of [['{oops','json'],[JSON.stringify({...proj,format:'x'}),'format'],[JSON.stringify({...proj,version:9}),'version'],
 [JSON.stringify({...proj,inputs:{...proj.inputs,geometry:{roomLength:0,roomWidth:1,roomHeight:1}}}),'geometry'],[JSON.stringify({...proj,inputs:{...proj.inputs,targetACH:-1}}),'ach'],
 [JSON.stringify({...proj,inputs:{...proj.inputs,energy:{hours:30,rate:1}}}),'energy'],[JSON.stringify({...proj,scenarios:{items:[{id:1}],baseline:null}}),'scenarios']]){
 const v=validateProject(bad);assert.equal(v.ok,false);assert.ok(v.errors.includes(code),code+' '+v.errors);}
console.log('PASS: zip, IFC/OBJ export, CSV, project file round trip and import validation');

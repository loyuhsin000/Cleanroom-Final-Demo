import assert from 'node:assert/strict';
import {FAB_DEFAULTS,calculateFABGeometry,drawSystemOverview} from '../js/fab-geometry.js';
import {sizing} from '../js/engineering.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const result=calculateFABGeometry(FAB_DEFAULTS);assert.ok(result.valid);const g=result.geometry;
near(g.volume,4500);near(g.overhead,4.6);near(g.belowDeck,4.45);near(g.belowTruss,2.95);near(g.z.ceiling,5.4);assert.equal(sizing(g.volume,25,510).quantity,221);assert.equal(sizing(g.volume,90,510).quantity,795);
const changed=calculateFABGeometry({...FAB_DEFAULTS,roomHeight:5,floorToFloor:11});assert.ok(changed.valid);near(changed.geometry.volume,5000);near(changed.geometry.overhead,5.1);
assert.equal(calculateFABGeometry({...FAB_DEFAULTS,floorToFloor:6}).valid,false);
class El {constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.textContent='';} setAttribute(k,v){this.attrs[k]=v;} append(...e){this.children.push(...e);} replaceChildren(...e){this.children=e;}}
globalThis.document={createElementNS:(_,tag)=>new El(tag)};
const svg=new El('svg');drawSystemOverview(svg,g,'en');const flat=e=>[e,...e.children.flatMap(flat)];assert.ok(flat(svg).some(e=>e.textContent==='MEZZANINE'));assert.ok(flat(svg).some(e=>e.textContent==='4.6 m gross'));assert.ok(flat(svg).some(e=>e.textContent==='4.5 m clear'));drawSystemOverview(svg,changed.geometry,'zh');assert.ok(flat(svg).some(e=>e.textContent==='5.1 m 總高'));assert.ok(flat(svg).some(e=>e.textContent==='5 m 淨高'));
console.log('PASS: updated geometry, sizing, invalid stack, English/Chinese overview and dimension changes');

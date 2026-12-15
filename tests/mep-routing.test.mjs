import assert from 'node:assert/strict';import {buildRoute,demoRoutes,routeBounds,buildConnectedRoute,outlet} from '../js/mep-routing.js';
import {buildSpatialModel} from '../js/model-3d.js';import {calculateFABGeometry,FAB_DEFAULTS} from '../js/fab-geometry.js';
const fullModel=buildSpatialModel(calculateFABGeometry(FAB_DEFAULTS).geometry,{columns:66,rows:41,pitchX:.6,pitchY:.6,positions:[]},{});
const model={length:40,width:25,height:10,ceiling:5.4,penthouse:5,cleanSub:4.5,utilitySub:6};const bounds=routeBounds(model);const input={id:'a',system:'mau',start:[2,3,6],end:[8,9,7],width:.8,height:.5,clearance:.15};const r=buildRoute(input,bounds);assert.equal(r.length,13);assert.deepEqual(r.points,[[2,3,6],[8,3,6],[8,9,6],[8,9,7]]);assert.equal(r.boxes.length,5);assert.deepEqual(buildRoute({...input,order:'YX'},bounds).points[1],[2,9,6]);assert.throws(()=>buildRoute({...input,width:0},bounds));assert.throws(()=>buildRoute({...input,start:[0,0,6]},bounds));assert.throws(()=>buildRoute({...input,end:input.start},bounds));assert.throws(()=>buildRoute({...input,clearance:''},bounds));const demo=demoRoutes(fullModel).map(x=>buildConnectedRoute(x,fullModel));assert.ok(demo.length>30);assert.ok(demo.some(x=>x.system==='pcws'));assert.ok(demo.every(x=>x.length>0));console.log('PASS: MEP orthogonal routing, dimensions, envelopes, demo, invalid inputs');

const mau=fullModel.boxes.find(b=>b.id==='mau-example'), r0=demo.find(r=>r.system==='mau');assert.equal(r0.start[2],(mau.min[2]+mau.max[2])/2);assert.equal(r0.start[1],mau.max[1]);assert.equal(r0.start[0],fullModel.length/2);assert.equal(r0.start[0],r0.end[0]);assert.equal(r0.boxes.filter(b=>b.kind==='segment').length,2);assert.ok(r0.end[1]>fullModel.width&&r0.end[1]<fullModel.width+fullModel.shaftWidth);assert.ok(r0.end[2]<fullModel.height);assert.ok(r0.boxes.some(b=>b.axis===2));console.log('PASS: actual MAU face anchor and shaft discharge');
assert.equal(buildRoute({...input,waypoints:[[2,3,7],[8,3,7]]},bounds).length,13);
assert.throws(()=>buildRoute({...input,waypoints:[[4,4,6]]},bounds));
import {makeEquipment} from '../js/equipment-editor.js';
const moved=makeEquipment({id:mau.id,type:'MAU',pos:[5,7,10.2],size:[4,2,2],rotation:90,side:'-X'},fullModel);
assert.deepEqual(outlet(moved),[6,7,11.2]);
const revised={...fullModel,boxes:fullModel.boxes.map(b=>b.id===mau.id?moved:b)};
assert.deepEqual(buildConnectedRoute(r0,revised).start,outlet(moved));
assert.throws(()=>makeEquipment({id:'bad',type:'MAU',pos:[-1,0,10],size:[4,2,2]},fullModel));
console.log('PASS: manual nodes, equipment rotation and automatic outlet updates');
// Floor-specific layout and equipment connections regression.
assert.ok(!fullModel.boxes.some(b=>b.equipmentType==='AHU'));
assert.throws(()=>makeEquipment({id:'ahu',type:'AHU',pos:[5,7,10.2],size:[4,2,2]},fullModel));
assert.ok(demo.some(r=>r.system==='chw5s'&&r.anchor===mau.id));
assert.ok(demo.some(r=>r.system==='warms'&&r.anchor===mau.id));
assert.ok(demo.some(r=>r.system==='cws'&&r.anchor==='dcc-left'));
assert.ok(demo.filter(r=>r.id.startsWith('demo-clean-')).every(r=>r.start[2]<0&&r.start[2]>-fullModel.cleanSub));
assert.ok(demo.filter(r=>r.id.startsWith('demo-utility-')).every(r=>r.start[2]<-fullModel.cleanSub));
assert.ok(!demo.some(r=>r.system==='pcws'&&r.start[2]>0));
assert.equal(new Set(demo.map(r=>r.id)).size,demo.length);
const withTools={...fullModel,boxes:[...fullModel.boxes,{id:'tool-0',min:[5,4,.9],max:[7,6,3.1],layer:'tools'},{id:'tool-1',min:[15,12,.9],max:[17,14,3.1],layer:'tools'},{id:'tool-2',min:[30,18,.9],max:[32,20,3.1],layer:'tools'}]};
const toolRoutes=demoRoutes(withTools).map(r=>buildConnectedRoute(r,withTools));
assert.equal(toolRoutes.filter(r=>r.id.startsWith('demo-clean-tool')).length,1);assert.equal(demoRoutes(withTools,true).filter(r=>r.id.startsWith('demo-clean-tool')).length,9);
assert.ok(toolRoutes.filter(r=>r.id.startsWith('demo-clean-tool')).every(r=>r.end[2]===.9));
const water=demo.find(r=>r.system==='chw5s');assert.deepEqual(buildConnectedRoute(water,revised).start,outlet(moved,'chw5s'));
console.log(`PASS: floor-specific routing, AHU removal, separate MAU/DCC water ports, ${demo.length} demo routes without tools / ${toolRoutes.length} with three tool takeoffs`);
// Revision 6: side outlet, exactly one elbow, solid platform and deck.
assert.equal(mau.outlet,'+Y');
assert.equal(demo.filter(r=>r.system==='mau').length,1);
assert.equal(r0.points.length,3);
assert.deepEqual(r0.points[1],[r0.start[0],r0.end[1],r0.start[2]]);
assert.ok(r0.end[2]<r0.start[2]);
for(const duct of r0.boxes)for(const p of fullModel.boxes.filter(b=>b.id.startsWith('pent-platform')||b.layer==='deck')){
 assert.ok(!p.min.every((v,i)=>Math.min(p.max[i],duct.max[i])-Math.max(v,duct.min[i])>1e-8),'Default L duct must not intersect platform or deck');
}
const downward=makeEquipment({id:mau.id,type:'MAU',pos:[5,7,10.2],size:[4,2,2],rotation:90,side:'-Z'},fullModel);
assert.equal(downward.outlet,'-Z');
assert.deepEqual(outlet(downward),[6,9,10.2]);
const displaced={...fullModel,boxes:fullModel.boxes.map(b=>b.id===mau.id?downward:b)};
const rerouted=buildConnectedRoute(r0,displaced);
assert.deepEqual(rerouted.start,outlet(downward));
assert.ok(rerouted.points[1][2]<rerouted.start[2]);
console.log('PASS: centered MAU, two-leg L duct, no platform/deck intersection, moved equipment rerouting');

import {buildConnectedRoute} from './mep-routing.js';
import {analyzeClashes} from './clash-engine.js';
// Offset an interior portion of the selected straight segment, retaining both endpoints.
export function detour(route,result,axis,offset,size,model){
 const match=result.a.match(/-segment-(\d+)$/);if(!match)throw Error('Select a straight segment clash');const i=Number(match[1])-1;
 const p=route.points[i],q=route.points[i+1];if(!p||!q)throw Error('Segment unavailable');const dir=p.findIndex((v,j)=>Math.abs(v-q[j])>1e-8);if(axis===dir||!Number.isFinite(offset)||Math.abs(offset)<1e-8)throw Error('Choose a transverse offset');
 const sign=Math.sign(q[dir]-p[dir]),len=Math.abs(q[dir]-p[dir]),margin=Math.max(size,route.width,route.height)+route.clearance;
 const t=result.region.min[dir],u=result.region.max[dir],lo=Math.max(margin,Math.min((t-p[dir])*sign,(u-p[dir])*sign)-margin),hi=Math.min(len-margin,Math.max((t-p[dir])*sign,(u-p[dir])*sign)+margin);
 if(hi<=lo+1e-8){const a=[...p],b=[...q];a[axis]+=offset;b[axis]+=offset;const pts=[...route.points.slice(0,i+1),a,b,...route.points.slice(i+1)];return buildConnectedRoute({...route,waypoints:pts.slice(1,-1)},model);}
 const a=[...p],b=[...p];a[dir]+=sign*lo;b[dir]+=sign*hi;const c=[...a],d=[...b];c[axis]+=offset;d[axis]+=offset;
 const points=[...route.points.slice(0,i+1),a,c,d,b,...route.points.slice(i+1)];return buildConnectedRoute({...route,waypoints:points.slice(1,-1)},model);
}
const issue=r=>r.type!=='connection';
const related=(r,id)=>r.route===id||r.otherRoute===id;
const obstacle=(r,id)=>r.route===id?(r.otherRoute||r.b):(r.route||r.a);
export function evaluateRepair(model,routes,route,result,axis,offset,options,baseline){
 return evaluateChange(model,routes,route,result,detour(route,result,axis,offset,options.size,model),options,baseline);
}
export function resizeRoute(route,model,width,height){return buildConnectedRoute({...route,width,height,waypoints:route.points.slice(1,-1)},model);}
export function orientResult(r,id){if(r.route===id)return r;if(r.otherRoute!==id)throw Error("Route not involved");return {...r,a:r.b,b:r.a,route:r.otherRoute,otherRoute:r.route,routeEnvelope:r.otherEnvelope,otherEnvelope:r.routeEnvelope,layer:"mep"};}
export function evaluateChange(model,routes,route,result,next,options,baseline){
 const report=analyzeClashes(model,routes.map(r=>r.id===route.id?next:r),options);
 const old=baseline.results.filter(r=>issue(r)&&related(r,route.id)),now=report.results.filter(r=>issue(r)&&related(r,route.id));
 const counts=rows=>{const m=new Map();for(const r of rows){const k=r.type+'|'+obstacle(r,route.id);m.set(k,(m.get(k)||0)+1);}return m;};const before=counts(old),after=counts(now);
 const target=obstacle(result,route.id);const remaining=now.filter(r=>obstacle(r,route.id)===target&&r.type===result.type).length;
 const targetBefore=old.filter(r=>obstacle(r,route.id)===target&&r.type===result.type).length;
 const newIssues=[...after].reduce((n,[k,v])=>n+Math.max(0,v-(before.get(k)||0)),0);
 const safe=remaining===0&&targetBefore>0&&now.length<old.length&&newIssues===0&&report.counts.hard<=baseline.counts.hard&&report.counts.clearance<=baseline.counts.clearance;
 return {next,report,safe,before:old.length,after:now.length,remaining,newIssues,resized:next.width!==route.width||next.height!==route.height,addedLength:next.length-route.length};
}

export function hasRouteChange(a,b){return a.width!==b.width||a.height!==b.height||JSON.stringify(a.points)!==JSON.stringify(b.points);}
export function editWaypoints(route,model,waypoints,width=route.width,height=route.height){return buildConnectedRoute({...route,width,height,waypoints},model);}

import assert from 'node:assert/strict';
import {cameraBasis} from '../js/spatial-renderer.js';
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
for(let i=0;i<72;i++)for(const pitch of [-1.55,-.95,-.55,0,.55,.95,1.55]){
 const yaw=i*Math.PI/36,{X,Y,Z}=cameraBasis(yaw,pitch);
 for(const a of [X,Y,Z])assert.ok(Math.abs(dot(a,a)-1)<1e-12);
 for(const [a,b] of [[X,Y],[X,Z],[Y,Z]])assert.ok(Math.abs(dot(a,b))<1e-12);
 assert.ok(dot(cross(X,Y),Z)>1-1e-12);
 assert.ok(Math.abs(dot(Z,[0,0,1])+Math.sin(pitch))<1e-12); // higher point nearer for elevated camera
 const near=[Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
 assert.ok(dot(Z,near)<-1+1e-12);
}
console.log('PASS: 504 camera orientations; orthogonality, handedness and near/far depth');

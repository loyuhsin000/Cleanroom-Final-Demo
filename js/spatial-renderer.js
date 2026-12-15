// Native WebGL depth-buffer rendering of schematic world-coordinate geometry.
// Screen right, screen up, and increasing clip depth form an orthonormal basis.
// The near side of the model (including higher Z in an elevated view) has smaller depth.
export function cameraBasis(yaw,pitch){
 const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.sin(pitch),q=Math.cos(pitch);
 return {X:[c,-s,0],Y:[-s*p,-c*p,q],Z:[-s*q,-c*q,-p]};
}
export function createSpatialRenderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true}) /* STEP 09: allow PNG export of the last frame */;
 if(!gl)throw new Error('WebGL unavailable');
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,`attribute vec3 pos;attribute vec3 color;uniform mat4 transform;varying vec3 shade;void main(){gl_Position=transform*vec4(pos,1.0);shade=color;}`));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.0);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
 const p=gl.getAttribLocation(program,'pos'),c=gl.getAttribLocation(program,'color'),matrix=gl.getUniformLocation(program,'transform'),mesh=gl.createBuffer(),line=gl.createBuffer();let count=0;
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 // Flat, view-independent material colors: no face brightness variation.
 function upload(boxes,members,palette){const data=[];const emit=(pts,h)=>{const col=rgb(h);for(const indices of [[0,3,2,1],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])for(const i of [0,1,2,0,2,3])data.push(...pts[indices[i]],...col);};
 for(const b of boxes){if(b.shape==='round'&&b.kind==='segment'){const col=rgb(palette[b.layer]),axis=b.axis,axes=[0,1,2].filter(j=>j!==axis),center=b.min.map((v,j)=>(v+b.max[j])/2),radius=(b.max[axes[0]]-b.min[axes[0]])/2;const pt=(t,end)=>{const p=[...center];p[axis]=end?b.max[axis]:b.min[axis];p[axes[0]]+=radius*Math.cos(t);p[axes[1]]+=radius*Math.sin(t);return p;};const emitTri=(...ps)=>{for(const p of ps)data.push(...p,...col);};for(let i=0;i<16;i++){const a=i*Math.PI/8,d=(i+1)*Math.PI/8,p=pt(a,0),q=pt(d,0),r=pt(d,1),t=pt(a,1),c0=[...center],c1=[...center];c0[axis]=b.min[axis];c1[axis]=b.max[axis];emitTri(p,q,r);emitTri(p,r,t);emitTri(c0,q,p);emitTri(c1,t,r);}continue;}const [x,y,z]=b.min,[X,Y,Z]=b.max;emit([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],palette[b.layer]);}
 for(const m of members){const d=sub(m.b,m.a);if(Math.hypot(...d)<1e-9)continue;const u=unit(d),v=mul(unit(cross(u,Math.abs(u[2])>.9?[0,1,0]:[0,0,1])),m.size/2),q=mul(unit(cross(u,v)),m.size/2);const corners=a=>[add(a,add(v,q)),add(a,sub(q,v)),sub(a,add(v,q)),add(a,sub(v,q))];emit([...corners(m.a),...corners(m.b)],palette[m.layer]);}
 gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);count=data.length/6;
 }
 function bind(buffer){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(p);gl.enableVertexAttribArray(c);gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(c,3,gl.FLOAT,false,24,12);}
 function draw({L,W,lo,hi,yaw,pitch,zoom,shaftWidth,cut,marker,focus=null,pan=[0,0],wires=[],axes=[]}){const w=canvas.width,h=canvas.height,H=hi-lo,scale=Math.min(w/(Math.hypot(L,W+2*shaftWidth)+2),h/(Math.hypot(L,W+2*shaftWidth)*Math.abs(Math.sin(pitch))+H*Math.abs(Math.cos(pitch))+2))*zoom*.91;
 const {X,Y,Z}=cameraBasis(yaw,pitch),center=focus||[L/2,W/2,(hi+lo)/2],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),a=2*scale/w,b=2*scale/h,d=.5/(Math.hypot(L,W+2*shaftWidth,H)+2);
 const transform=new Float32Array([a*X[0],b*Y[0],d*Z[0],0,a*X[1],b*Y[1],d*Z[1],0,a*X[2],b*Y[2],d*Z[2],0,-a*dot(X,center)+pan[0],-b*dot(Y,center)+pan[1],-d*dot(Z,center),1]);
 gl.viewport(0,0,w,h);gl.clearColor(16/255,28/255,37/255,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(program);gl.uniformMatrix4fv(matrix,false,transform);bind(mesh);gl.drawArrays(gl.TRIANGLES,0,count);
 // Cut guide is an intentional overlay, not physical geometry.
 const lines=[],color=rgb('#e2bd79');for(let i=0;cut&&i<4;i++){const start=cut[i],end=cut[(i+1)%4],delta=sub(end,start),n=Math.max(1,Math.ceil(Math.hypot(...delta)/.35));for(let j=0;j<n;j+=2)lines.push(...add(start,mul(delta,j/n)),...color,...add(start,mul(delta,Math.min(1,(j+1)/n))),...color);}
 const edgeLines=[];for(const box of wires){const [x,y,z]=box.min,[X,Y,Z]=box.max,pts=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],col=rgb(box.color);for(const [i,j] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])edgeLines.push(...pts[i],...col,...pts[j],...col);}for(const ax of axes)edgeLines.push(...ax.a,...rgb(ax.color),...ax.b,...rgb(ax.color));gl.bindBuffer(gl.ARRAY_BUFFER,line);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(edgeLines),gl.DYNAMIC_DRAW);bind(line);gl.drawArrays(gl.LINES,0,edgeLines.length/6);
 if(marker){const col=rgb(marker.color);const wire=(b,color,pad=0)=>{const [x,y,z]=b.min.map(v=>v-pad),[X,Y,Z]=b.max.map(v=>v+pad),pts=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]])lines.push(...pts[a],...color,...pts[b],...color);};const voxelColors={route:'#52cee0',other:'#9bb5c4',reserve:'#e9d46c',clearance:'#ad945c',shared:'#f39852'};for(const v of marker.voxels)wire(v,rgb(voxelColors[v.type]||'#d3a65c'));wire(marker.result.region,col,.08);const p=marker.result.point;for(let i=0;i<3;i++){const a=[...p],b=[...p];a[i]-=.35;b[i]+=.35;lines.push(...a,...col,...b,...col);}}
 gl.bindBuffer(gl.ARRAY_BUFFER,line);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);bind(line);gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.LINES,0,lines.length/6);gl.enable(gl.DEPTH_TEST);
 }
 return {upload,draw,dispose(){gl.deleteBuffer(mesh);gl.deleteBuffer(line);gl.deleteProgram(program);}};
}

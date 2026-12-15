// Schematic cut through nonstructural raised-floor panels only. No structure or support removal.
export function previewFloorOpening(model,route,result, tolerance=.005){
 if(!result.openingReview)throw Error('Only vertical raised-floor penetrations can be opened');
 const pipe=route.boxes.find(b=>b.id===result.a&&b.kind==='segment'&&b.axis===2);
 const panel=model.boxes.find(b=>b.id===result.b&&b.layer==='raised');
 if(!pipe||!panel)throw Error('Selected pipe or panel no longer exists');
 const pad=route.clearance+tolerance;
 const min=[pipe.min[0]-pad,pipe.min[1]-pad,panel.min[2]],max=[pipe.max[0]+pad,pipe.max[1]+pad,panel.max[2]];
 if(min[0]<0||min[1]<0||max[0]>model.length||max[1]>model.width)throw Error('Opening exceeds FAB boundary');
 const hit=b=>b.min.every((v,i)=>Math.min(b.max[i],max[i])-Math.max(v,min[i])>1e-8);
 if(model.boxes.some(b=>b.layer==='pedestals'&&b.min[0]<max[0]&&b.max[0]>min[0]&&b.min[1]<max[1]&&b.max[1]>min[1]&&b.max[2]>=min[2]-1e-8))throw Error('Opening overlaps a raised-floor support; edit the route instead');
 const previous=model.boxes.filter(b=>b.layer==='raised');let cut=0;
 const next=previous.flatMap(b=>{if(!hit(b))return [b];cut++;const [x,y,z]=b.min,[X,Y,Z]=b.max,l=Math.max(x,min[0]),r=Math.min(X,max[0]),d=Math.max(y,min[1]),u=Math.min(Y,max[1]);const parts=[[[x,y,z],[l,Y,Z]],[[r,y,z],[X,Y,Z]],[[l,y,z],[r,d,Z]],[[l,u,z],[r,Y,Z]]];return parts.filter(([a,c])=>a.every((v,i)=>c[i]-v>1e-8)).map(([a,c],i)=>({...b,id:b.id+'-cut-'+i,min:a,max:c}));});
 if(!cut)throw Error('No raised-floor panel intersects the requested opening');
 return {previous,next,min,max,cut,model:{...model,boxes:model.boxes.filter(b=>b.layer!=='raised').concat(next)}};
}

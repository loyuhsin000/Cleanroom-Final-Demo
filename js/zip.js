// STEP 09: minimal ZIP writer (STORE, no compression) — no external library, runs in the browser and Node.
// files: [{name, data: string | Uint8Array}] → Uint8Array. File names are UTF-8 (general-purpose flag bit 11).
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
export function crc32(bytes){let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=CRC[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
const enc=new TextEncoder();
function dosTime(d){return {time:(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date:((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()};}

export function createZip(files,now=new Date()){
 const {time,date}=dosTime(now),parts=[],central=[];let offset=0;
 const names=new Set();
 for(const f of files){
  if(!f||typeof f.name!=='string'||!f.name||f.name.includes('..')||f.name.startsWith('/'))throw Error('Invalid file name');
  if(names.has(f.name))throw Error('Duplicate file name: '+f.name);names.add(f.name);
  const name=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data,crc=crc32(data);
  if(data.length>0xFFFFFFFF||offset>0xFFFFFFFF)throw Error('ZIP64 not supported');
  const local=new DataView(new ArrayBuffer(30));
  [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[8,0,2],[10,time,2],[12,date,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2],[28,0,2]].forEach(([o,v,s])=>s===4?local.setUint32(o,v,true):local.setUint16(o,v,true));
  const cen=new DataView(new ArrayBuffer(46));
  [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[10,0,2],[12,time,2],[14,date,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[30,0,2],[32,0,2],[34,0,2],[36,0,2],[38,0,4],[42,offset,4]].forEach(([o,v,s])=>s===4?cen.setUint32(o,v,true):cen.setUint16(o,v,true));
  parts.push(new Uint8Array(local.buffer),name,data);central.push(new Uint8Array(cen.buffer),name);
  offset+=30+name.length+data.length;
 }
 const cdSize=central.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));
 [[0,0x06054b50,4],[4,0,2],[6,0,2],[8,files.length,2],[10,files.length,2],[12,cdSize,4],[16,offset,4],[20,0,2]].forEach(([o,v,s])=>s===4?end.setUint32(o,v,true):end.setUint16(o,v,true));
 const all=[...parts,...central,new Uint8Array(end.buffer)],out=new Uint8Array(all.reduce((a,b)=>a+b.length,0));let p=0;for(const a of all){out.set(a,p);p+=a.length;}
 return out;
}

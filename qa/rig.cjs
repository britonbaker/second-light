// Independent check of the vertex and index streams intercepted at writeBuffer.
// Run qa/uploads.cjs first. This test needs no reference mesh or art source.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..','review');
const load=(which,Type)=>{
 const bytes=fs.readFileSync(path.join(root,'actual-'+which+'.bin'));
 return new Type(bytes.buffer,bytes.byteOffset,bytes.length/4);
};
const v=load('v',Float32Array),f=load('i',Uint32Array),n=v.length/16;
assert(Number.isInteger(n)&&n>0);assert.equal(f.length%3,0);
const parent=Uint32Array.from({length:n},(_,i)=>i),edges=new Map();
const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x};
function edge(a,b){
  assert(a!==b&&a<n&&b<n);
  const id=Math.min(a,b)*n+Math.max(a,b);
  if(edges.has(id)){assert.equal(edges.get(id),b,'inconsistent winding or duplicate adjacency');edges.set(id,-1)}
  else edges.set(id,a);
  const x=find(a),y=find(b);
  if(x!==y)parent[Math.max(x,y)]=Math.min(x,y);
}
const position=i=>v.slice(i*16,i*16+3);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const det=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
for(let i=0;i<f.length;i+=3){
 const a=f[i],b=f[i+1],c=f[i+2];
 edge(a,b);edge(b,c);edge(c,a);
}
assert(Array.from(edges.values()).every(x=>x===-1),'open edge');
const regions=new Map();
for(let i=0;i<n;i++){
 const k=find(i);
 if(!regions.has(k))regions.set(k,{first:k,vertices:0,triangles:0,volume:0,minArea:Infinity,weights:new Set()});
 const s=regions.get(k);s.vertices++;
 for(let j=8;j<12;j++){const w=v[16*i+j];if((w&255)>0)s.weights.add(w>>8)}
}
for(let i=0;i<f.length;i+=3){
 const a=position(f[i]),b=position(f[i+1]),c=position(f[i+2]),s=regions.get(find(f[i]));
 const cross=det(sub(b,a),sub(c,a)),area=Math.hypot(...cross)/2;
 assert(Number.isFinite(area)&&area>1e-11,'collapsed triangle '+i);
 s.minArea=Math.min(s.minArea,area);s.triangles++;s.volume+=dot(cross,a)/6;
}
assert.equal(regions.size,9);const euler=n-edges.size+f.length/3;assert.equal(euler,18);
const shells=Array.from(regions.values()).map((s,i)=>{
  assert(s.volume>0,'inverted surface '+i);assert.equal(s.triangles,2*s.vertices-4);
  s.weights=Array.from(s.weights).sort((a,b)=>a-b);
  const name=i===0?'body':i<5?'lid '+i:'eye '+(i-4);
  if(i===0)assert.deepEqual(s.weights,[0,1,2,3,4,5]);
  else if(i<5)assert.deepEqual(s.weights,[4,8+2*i,9+2*i]);
  else{
   const pivot=[[-1.42,2.42,1.75],[1.3,2.3,1.9],[3.18,1.72,1.35],[-3.42,1.52,1.3]][i-5];
   const r=[1.36,1.05,.70,.58][i-5];
   assert.deepEqual(s.weights,[i+1]);
   for(let j=s.first;j<s.first+s.vertices;j++){
    assert.equal(v[16*j+15],i-4);
    const d=sub(position(j),pivot);
    assert(Math.abs(Math.hypot(...d)-r)<1e-6);
    assert(Math.abs(dot(d,v.subarray(16*j+4,16*j+7))-r)<1e-6);
   }
  }
  return {name,...s};
});
const hash=crypto.createHash('sha256').update(v).update(f).digest('hex');
fs.writeFileSync(path.join(root,'rig.json'),JSON.stringify({vertices:n,triangles:f.length/3,edges:edges.size,euler,hash,shells},null,2)+'\n');
console.log('Wide',n,'vertices,',f.length/3,'triangles,',edges.size,'paired edges. All',shells.length,'shells closed and oriented.');

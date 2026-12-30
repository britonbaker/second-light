// Local QA only. Serve only the intended static web build and test fixtures.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const files={'/':'site/index.html'};
for (const file of ['index.html','scene.bin','light.wasm','film.mp4','portrait.mp4','poster.jpg']) files['/'+file]='site/'+file;
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const server=http.createServer((req,res)=>{
 const {pathname:p}=new URL(req.url,'http://127.0.0.1/');
 if(['GET','HEAD'].includes(req.method)&&['/checks','/bench'].includes(p)){
   const page=read('site/index.html');
   const fixture=p==='/checks'?'const f='+read('qa/state.json')+';'+read('qa/debug.js'):read('qa/trial.js');
   const html=page.replace('</head>',()=>'<script>'+read('qa/observe.js')+'\n'+fixture+'</script></head>');
   res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(html);return
 }
 const k=Object.hasOwn(files,p)&&files[p];
 if(!k||!fs.existsSync(path.join(root,k))||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
 const file=path.join(root,k),size=fs.statSync(file).size;
 const head={'content-type':k.endsWith('jpg')?'image/jpeg':k.endsWith('mp4')?'video/mp4':k.endsWith('.bin')?'application/octet-stream':k.endsWith('.wasm')?'application/wasm':'text/html; charset=utf-8','cache-control':'no-store','accept-ranges':'bytes'};
 let a=0,b=size-1,status=200;
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){a=Number(range[1]);if(range[2])b=Math.min(b,Number(range[2]));if(b<a){res.writeHead(416);res.end();return}head['content-range']='bytes '+a+'-'+b+'/'+size;status=206}
 res.writeHead(status,{...head,'content-length':b+1-a});
 if(req.method==='HEAD')res.end();else fs.createReadStream(file,{start:a,end:b}).pipe(res)
});
server.listen(0,'127.0.0.1',()=>console.log('127.0.0.1:'+server.address().port));
process.stdin.setEncoding('utf8');
process.stdin.on('data',s=>{if(s.trim()==='exit'){server.close();server.closeAllConnections();process.exit(0)}});
setTimeout(()=>{server.close();server.closeAllConnections();process.exit(0)},10800000).unref();

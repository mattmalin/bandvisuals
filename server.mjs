import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {api} from './worker/api.mjs';
import {openLocalDB} from './scripts/local-db.mjs';
const base=path.resolve('dist');
const DB=openLocalDB('.local-cache.sqlite');
http.createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://127.0.0.1:4173');
  if(url.pathname.startsWith('/api/')){
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','local-preview-user');
    const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
    const result=await api(request,{DB});res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;
  }
  const p=path.resolve(base,'.'+decodeURIComponent(url.pathname));if(p!==base&&!p.startsWith(base+path.sep)){res.writeHead(403).end();return;}const file=p===base?path.join(base,'index.html'):p;const data=await readFile(file);res.setHeader('Cache-Control','no-cache');res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(data);
}catch(e){res.writeHead(500).end(e.message);}}).listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));

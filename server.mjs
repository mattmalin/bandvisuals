import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const base=path.resolve('dist');
http.createServer(async(req,res)=>{try{const p=path.resolve(base,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==base&&!p.startsWith(base+path.sep)){res.writeHead(403).end();return;}const file=p===base?path.join(base,'index.html'):p;const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end('Not found');}}).listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));

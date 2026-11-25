import fs from 'node:fs/promises';
import path from 'node:path';
const assets={};
async function walk(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,item.name);if(item.isDirectory()){if(!['server','.openai'].includes(item.name))await walk(p);}else{const relative=path.relative('dist',p).replaceAll('\\','/');const type=({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8'})[path.extname(p)]||'application/octet-stream';assets['/'+relative]={type,body:await fs.readFile(p,'utf8')};}}}
await walk('dist');
// Inline the small server modules. Browser assets stay authored in dist/ and are
// embedded deterministically; no external package or build service is needed.
const core=(await fs.readFile('dist/core.mjs','utf8')).replace(/^export /gm,'');
const cache=(await fs.readFile('dist/cache-core.mjs','utf8')).replace(/^import .*\r?\n/gm,'').replace(/^export /gm,'');
const api=(await fs.readFile('worker/api.mjs','utf8')).replace(/^import .*\r?\n/gm,'').replace(/^export /gm,'');
const worker=`${core}\n${cache}\n${api}\nconst assets=${JSON.stringify(assets)};\nexport default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/'))return api(request,env);if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});const asset=assets[url.pathname==='/'?'/index.html':url.pathname];if(!asset)return new Response('Not found',{status:404});return new Response(request.method==='HEAD'?null:asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});}};`;
await fs.mkdir('dist/server',{recursive:true});await fs.writeFile('dist/server/index.js',worker);
await fs.mkdir('dist/.openai',{recursive:true});await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json');console.log('Built Worker with '+Object.keys(assets).length+' embedded assets.');

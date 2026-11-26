import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/api.mjs';
import {openLocalDB} from '../scripts/local-db.mjs';
import {prepareImport,exportData} from '../dist/inference.mjs';
import {makeBackup,readBackup} from '../dist/cache-core.mjs';
function call(db,path,data,user='owner'){return api(new Request('https://encore.test/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(user?{'oai-authenticated-user-id':user}:{}),Origin:'https://encore.test'},body:JSON.stringify(data)}),{DB:db});}
test('artist search requires authentication and returns candidate previews without saving a match',async()=>{
  const db=openLocalDB(),previous=globalThis.fetch;let requested;
  globalThis.fetch=async url=>{requested=new URL(url);return Response.json({results:{artistmatches:{artist:[{name:'Tom Odell',listeners:'123',url:'https://www.last.fm/music/Tom+Odell',mbid:'id-123'}]}}});};
  try{assert.equal((await call(db,'lastfm/search',{query:'Tom Odell',apiKey:'a'.repeat(32)},null)).status,401);const result=await (await call(db,'lastfm/search',{query:'Tom Odell',apiKey:'a'.repeat(32)})).json();assert.equal(requested.searchParams.get('method'),'artist.search');assert.equal(requested.searchParams.get('artist'),'Tom Odell');assert.equal(result.candidates[0].listeners,123);assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM artist_cache').get().n,0);}finally{globalThis.fetch=previous;db.sqlite.close();}
});
test('confirmed manual matches refresh using the lookup name while retaining original aliases',async()=>{
  const db=openLocalDB(),previous=globalThis.fetch;let requested;
  globalThis.fetch=async url=>{requested=new URL(url);return Response.json({artist:{name:'Tom Odell',url:'https://www.last.fm/music/Tom+Odell',mbid:'id-123',stats:{listeners:'123',playcount:'456'},tags:{tag:[{name:'pop'}]}}});};
  try{const data=await (await call(db,'lastfm',{artist:'Tom Odell (sort of)',lookupName:'Tom Odell',mbid:'id-123',bindMatch:true,apiKey:'a'.repeat(32)})).json();assert.equal(requested.searchParams.get('artist'),'Tom Odell');assert.equal(data.record.lookupName,'Tom Odell');assert.equal(data.record.status,'confirmed');assert.equal(data.record.matchMethod,'manual-search');assert.ok(data.record.aliases.includes('tom odell (sort of)'));await call(db,'lastfm',{artist:'Tom Odell (sort of)',apiKey:'a'.repeat(32),force:true});assert.equal(requested.searchParams.get('artist'),'Tom Odell');assert.ok(db.sqlite.prepare('SELECT record FROM artist_cache').get().record.includes('Tom Odell'));}finally{globalThis.fetch=previous;db.sqlite.close();}
});
test('manual matching bypasses an excluded old profile and does not send its old MBID',async()=>{
  const db=openLocalDB(),previous=globalThis.fetch;let requested;
  const record={name:'Wrong act',source:'Last.fm',status:'excluded',mbid:'wrong-id',aliases:['my act'],listeners:50};
  await api(new Request('https://encore.test/api/artists',{method:'PUT',headers:{'Content-Type':'application/json','oai-authenticated-user-id':'owner'},body:JSON.stringify({records:[record]})}),{DB:db});
  globalThis.fetch=async url=>{requested=new URL(url);return Response.json({artist:{name:'Correct act',mbid:'right-id',stats:{listeners:'10',playcount:'20'},tags:{tag:[]}}});};
  try{const result=await (await call(db,'lastfm',{artist:'My act',lookupName:'Correct act',bindMatch:true,force:true,apiKey:'a'.repeat(32)})).json();assert.equal(requested.searchParams.get('mbid'),null);assert.equal(result.record.mbid,'right-id');assert.equal(result.record.status,'confirmed');}finally{globalThis.fetch=previous;db.sqlite.close();}
});
test('lookup names survive spreadsheets and full backups without altering source names',()=>{
  const archive=prepareImport([['Band','Location','Comments'],['Tom Odell (sort of)','Reading 23','A short set']],{artist:0,combined:1});archive.version=1;archive.meta={'tom odell (sort of)':{name:'Tom Odell',lookupName:'Tom Odell',matchMethod:'manual-search',matchedAt:'2026-11-26T10:00:00Z',source:'Last.fm',status:'confirmed',listeners:123,playcount:456,genres:['pop']}};const data=exportData(archive),loaded=prepareImport([data.headers,...data.rows.map(r=>data.headers.map(h=>r[h]??''))],{});assert.equal(loaded.rows[0].artist,'Tom Odell (sort of)');assert.equal(loaded.rows[0].original.Band,'Tom Odell (sort of)');assert.equal(loaded.meta['tom odell (sort of)'].lookupName,'Tom Odell');assert.equal(loaded.meta['tom odell (sort of)'].matchMethod,'manual-search');const backup=readBackup(JSON.stringify(makeBackup(archive)));assert.equal(backup.archive.meta['tom odell (sort of)'].lookupName,'Tom Odell');
});

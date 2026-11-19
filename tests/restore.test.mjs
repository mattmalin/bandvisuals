import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {prepareImport,exportData,reviewGroups} from '../dist/inference.mjs';

function snapshot(){return {headers:['Band','Location','Comments'],meta:{act:{name:'Act',listeners:123456,playcount:987654,genres:['rock','indie'],source:'Last.fm',url:'https://www.last.fm/music/Act',mbid:'test-mbid',fetchedAt:'2026-11-19T10:00:00Z',status:'confirmed'},other:{name:'Other',listeners:0,playcount:0,genres:[],source:'Last.fm',status:'excluded',fetchedAt:'2026-11-19T11:00:00Z'}},rows:[{artist:'Act',combined:'Reading 2010',venue:'Corrected place',city:'Reading',event:'Reading Festival',year:'2010',month:'8',day:'',date:'',datePrecision:'month',count:2,reviewStatus:'confirmed',reviewNote:'Checked my ticket',parseNotes:'Original inference',questions:[],sourceRow:42,original:{Band:'Act',Location:'Reading 2010',Comments:'Keep this comment'}},{artist:'Other',combined:'The O2 May 2025',venue:'',city:'',event:'',year:'2025',month:'',day:'',date:'',datePrecision:'year',count:1,reviewStatus:'reviewed — unknown fields retained',reviewNote:'Cannot remember',questions:[],sourceRow:43,original:{Band:'Other',Location:'The O2 May 2025',Comments:''}},{artist:'Act',combined:'Somewhere 2024',venue:'',city:'',event:'Somewhere',year:'2024',month:'',day:'',date:'',datePrecision:'year',count:1,reviewStatus:'needs review',questions:['Where was this?','Which city?'],sourceRow:44,original:{Band:'Act',Location:'Somewhere 2024',Comments:'Another night'}}]};}
function table(data){return [data.headers,...data.rows.map(r=>data.headers.map(h=>r[h]??''))];}

test('restores corrections, deliberate blanks, date precision, metadata and all review states',()=>{
  const original=snapshot(),loaded=prepareImport(table(exportData(original)),{});
  assert.equal(loaded.restored,true);assert.equal(loaded.rows.length,3);assert.deepEqual(loaded.headers,original.headers);
  for(let i=0;i<original.rows.length;i++){for(const f of ['artist','combined','venue','city','event','year','month','day','date','datePrecision','count','reviewStatus','reviewNote','parseNotes','sourceRow'])assert.equal(loaded.rows[i][f]||'',original.rows[i][f]||'',f);assert.deepEqual(loaded.rows[i].original,original.rows[i].original);assert.deepEqual(loaded.rows[i].questions,original.rows[i].questions);}
  assert.deepEqual(loaded.meta.act,original.meta.act);assert.equal(loaded.meta.other.status,'excluded');assert.equal(loaded.rows[1].venue,'');assert.equal(loaded.rows[1].month,'');
});
test('three repeated export/import cycles do not grow columns or reset enrichment',()=>{
  let current=snapshot();const headers=exportData(current).headers;
  for(let i=0;i<3;i++){current=prepareImport(table(exportData(current)),{});assert.deepEqual(exportData(current).headers,headers);assert.equal(current.meta.act.listeners,123456);assert.equal(current.rows[0].reviewNote,'Checked my ticket');assert.equal(reviewGroups(current.rows).filter(g=>g.row.reviewStatus==='needs review').length,1);}
});
test('legacy artist-data-only exports and repeated suffix columns use latest saved values',()=>{
  const t=[['Band','Location','Encore · Artist (normalized)','Encore · Venue (canonical)','Encore · Month seen','Encore · Year seen','Encore · Last.fm listeners','Encore · Genres / tags','Encore · Match status','Encore · Venue (canonical) (enriched)'],['Act','old location','Act','Old venue','5','2025','0','rock; indie','confirmed','New venue']];const restored=prepareImport(t,{});assert.equal(restored.rows[0].venue,'New venue');assert.equal(restored.rows[0].month,'5');assert.equal(restored.meta.act.listeners,0);assert.deepEqual(restored.meta.act.genres,['rock','indie']);assert.deepEqual(restored.headers,['Band','Location']);
});
test('new plain rows added to an enriched file get inference without changing saved rows',()=>{
  const data=exportData(snapshot()),t=table(data);t.push(data.headers.map(h=>({Band:'New act',Location:'Roundhouse Nov 2024',Comments:'New memory'}[h]||'')));const restored=prepareImport(t,{});assert.equal(restored.rows.length,4);assert.equal(restored.rows[0].venue,'Corrected place');assert.equal(restored.rows[3].venue,'Roundhouse');assert.equal(restored.rows[3].year,'2024');assert.equal(restored.rows[3].original.Comments,'New memory');
});
test('invalid saved dates and metadata are flagged without discarding performances',()=>{
  const data=exportData(snapshot());data.rows[0]['Encore · Year seen']='bad';data.rows[0]['Encore · Last.fm listeners']='bad';const restored=prepareImport(table(data),{});assert.equal(restored.rows.length,3);assert.equal(restored.rows[0].reviewStatus,'needs review');assert.ok(restored.restoreSummary.warnings.length>=2);
});
test('round trip through the real Excel writer/reader retains a complete date and metadata',()=>{
  const context={};vm.runInNewContext(fs.readFileSync(new URL('../dist/vendor/xlsx.full.min.js',import.meta.url),'utf8'),context);const x=context.XLSX,source=snapshot();Object.assign(source.rows[0],{year:'2024',month:'2',day:'29',date:'2024-02-29',datePrecision:'day'});const data=exportData(source),wb=x.utils.book_new();x.utils.book_append_sheet(wb,x.utils.json_to_sheet(data.rows,{header:data.headers}),'Enriched archive');const decoded=x.read(x.write(wb,{type:'buffer',bookType:'xlsx'}),{type:'buffer',cellDates:true});const t=x.utils.sheet_to_json(decoded.Sheets['Enriched archive'],{header:1,defval:'',raw:false,dateNF:'yyyy-mm-dd'});const restored=prepareImport(t,{});assert.equal(restored.rows[0].date,'2024-02-29');assert.equal(restored.meta.act.listeners,123456);assert.equal(restored.rows[0].sourceRow,42);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareImport,exportData,enrichedCSV} from '../dist/inference.mjs';
import {parseCSV} from '../dist/core.mjs';

test('Excel export data and CSV preserve the exact original combined column and comments',()=>{
  const location='  Reading 14  ',comments='A memory, with "quotes"\nand a new line';
  const source=[['Band','Location and date','Comments'],['Act',location,comments]];
  const imported=prepareImport(source,{artist:0,combined:1});
  assert.equal(imported.rows[0].venue,'Reading Festival');assert.equal(imported.rows[0].month,'8');assert.equal(imported.rows[0].year,'2014');
  const data=exportData(imported);assert.equal(data.rows[0]['Location and date'],location);assert.equal(data.rows[0].Comments,comments);
  const csv=parseCSV(enrichedCSV(imported));assert.equal(csv[1][csv[0].indexOf('Location and date')],location);assert.equal(csv[1][csv[0].indexOf('Comments')],comments);
  const restored=prepareImport(csv,{});assert.equal(restored.rows[0].original['Location and date'],location);assert.equal(restored.rows[0].month,'8');
});
test('separate fields and restored corrections take priority over festival defaults',()=>{
  const original=prepareImport([['Band','Location','Venue','Month'],['Act','Reading 14','My chosen venue','September']],{artist:0,combined:1,venue:2,month:3});assert.equal(original.rows[0].venue,'My chosen venue');assert.equal(original.rows[0].month,'9');
  original.rows[0].month='';original.rows[0].datePrecision='year';original.rows[0].reviewStatus='reviewed — unknown fields retained';
  const data=exportData(original);const restored=prepareImport([data.headers,...data.rows.map(r=>data.headers.map(h=>r[h]??''))],{});assert.equal(restored.rows[0].month,'');assert.equal(restored.rows[0].venue,'My chosen venue');
});
test('source columns missing from the stored header list are recovered in export',()=>{
  const snapshot={headers:['Band'],rows:[{artist:'Act',count:1,combined:'Benicassim 19',original:{Band:'Act',Location:'Benicassim 19',Comments:'Retain me'}}]};const data=exportData(snapshot);assert.ok(data.headers.includes('Location'));assert.equal(data.rows[0].Location,'Benicassim 19');
});
test('CSV retains nonimportable rows and keeps them excluded when restored',()=>{
  const snapshot=prepareImport([['Band','Location','Count','Comments'],['Act','Reading 14',1,'Valid'],['Other','Benicassim 19',-2,'Invalid count but preserve me']],{artist:0,combined:1,count:2});
  const table=parseCSV(enrichedCSV(snapshot));assert.equal(table.length,3);assert.equal(table[2][table[0].indexOf('Location')],'Benicassim 19');const loaded=prepareImport(table,{});assert.equal(loaded.rows.length,1);assert.equal(loaded.excluded.length,1);assert.equal(loaded.excluded[0].original.Comments,'Invalid count but preserve me');
});

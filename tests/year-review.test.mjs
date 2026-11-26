import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewYears,yearReview} from '../dist/year-review-core.mjs';

const row=(artist,year,month='',count=1,venue='',city='')=>({artist,year,month,count,venue,city});
test('year stories count performances, keep artist identities, and leave unknown dates unplaced',()=>{
  const rows=[row('Foals','2023','8',2,'Festival','Town'),row('FOALS','2023','8',1,'Festival','Town'),row('Wolf Alice','2023','7',1,'Hall','London'),row('Another','2023','',3),row('Unknown','','',4),row('Old','2022','1',2)];
  const result=yearReview(rows,rows,'2023');
  assert.equal(result.total,7);assert.equal(result.artists.length,3);assert.equal(result.artists.find(a=>a.name==='Foals').count,3);
  assert.equal(result.venues.length,2);assert.equal(result.venues[0].count,3);
  assert.deepEqual(result.busiestMonths,[7]);assert.equal(result.months[6],1);assert.equal(result.unknownMonth,3);assert.equal(result.undated,4);
  assert.deepEqual(reviewYears([...rows,row('Invalid','20xx'),row('Next','2024')]),['2024','2023','2022']);
});
test('first recorded appearances use the full dated archive rather than filtered rows or row order',()=>{
  const rows=[row('Returning','2023','1'),row('New','2023','2',2),row('RETURNING','2020','1'),row('New','2024','1'),row('Undated only','',''),row('New','','')];
  const selected=[rows[0],rows[1]];
  const result=yearReview(rows,selected,'2023');
  assert.deepEqual(result.firsts.map(a=>a.name),['New']);
  assert.deepEqual(result.repeats.map(a=>a.name),['New']);
  assert.equal(result.undated,2);
});
test('stories support empty selections, month ties, numeric year fields and missing venues',()=>{
  const rows=[row('A',2024,1,2),row('B','2024',2,2),row('C','2024',13,1)];
  const result=yearReview(rows,rows,'2024');
  assert.equal(result.total,5);assert.equal(result.venues.length,0);assert.deepEqual(result.busiestMonths,[0,1]);assert.equal(result.unknownMonth,1);
  const empty=yearReview(rows,[],'2024');assert.equal(empty.total,0);assert.deepEqual(empty.busiestMonths,[]);assert.deepEqual(empty.firsts,[]);
});

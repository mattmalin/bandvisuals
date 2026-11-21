import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inferLocation,prepareImport,reviewGroups,applyReview,exportData,validDateParts} from '../dist/inference.mjs';

test('separates a venue from performer prefix and month/year',()=>{
  const r=inferLocation('Example Artist, Hammersmith Apollo Nov 2016');
  assert.equal(r.venue,'Hammersmith Apollo');assert.equal(r.city,'London');assert.equal(r.year,'2016');assert.equal(r.month,'11');assert.equal(r.day,'');assert.equal(r.date,'');assert.equal(r.datePrecision,'month');
});
test('full dates distinguish a day from a short year',()=>{
  const full=inferLocation('Electric Ballroom, Nov 14 2026');assert.equal(full.date,'2026-11-14');assert.equal(full.datePrecision,'day');
  assert.equal(inferLocation('Wembley Arena, June 8th 2025').date,'2025-06-08');
  const short=inferLocation('The O2 Nov 14');assert.equal(short.year,'2014');assert.equal(short.day,'');assert.match(short.parseNotes,/month\/year/);
  assert.equal(inferLocation('Wembley Arena Dec 84',{shortYearBase:1900}).year,'1984');
});
test('festival title rules infer the requested venue and month without inventing a day',()=>{
  for(const title of ['Reading 2010','Reading 10','Reading Festival 2010']){const r=inferLocation(title);assert.equal(r.event,'Reading Festival');assert.equal(r.venue,'Reading Festival');assert.equal(r.year,'2010');assert.equal(r.month,'8');assert.equal(r.day,'');assert.equal(r.date,'');assert.equal(r.datePrecision,'month');assert.equal(r.reviewStatus,'inferred');}
  for(const title of ['Benicassim 2019','Benicasim 19','Benicàssim Festival 2019']){const b=inferLocation(title);assert.equal(b.event,'Benicasim Festival');assert.equal(b.venue,'Benicasim Festival');assert.equal(b.month,'7');assert.equal(b.year,'2019');assert.equal(b.day,'');}
  assert.equal(inferLocation('Reading 99',{shortYearBase:1900}).year,'1999');
  assert.equal(inferLocation('Rock im Park 2010').month,'');
});
test('venue aliases combine but different rooms remain separate',()=>{
  assert.equal(inferLocation('Band, o2 Arena Oct 2023').venue,inferLocation('Band, The O2 Oct 2023').venue);
  assert.notEqual(inferLocation('The Charlatans - indigo2 Jun 08').venue,inferLocation('The O2 Jun 08').venue);
  assert.equal(inferLocation('Albert Hall Sep 2021').venue,'');assert.match(inferLocation('Albert Hall Sep 2021').questions.join(' '),/Which Albert Hall/);
  assert.equal(inferLocation('Roundhouse or Royal Albert Hall Sep 2021').venue,'');
});
test('ambiguous numeric dates, conflicting years and invalid dates ask questions',()=>{
  const r=inferLocation('Roundhouse 04/05/2024');assert.equal(r.date,'2024-05-04');assert.ok(r.questions.length);assert.equal(inferLocation('Roundhouse 04/05/2024',{numericOrder:'MDY'}).date,'2024-04-05');
  assert.equal(inferLocation('Roundhouse Feb 30 2024').date,'');assert.equal(inferLocation('Festival 2024 or 2025').year,'');
  assert.equal(validDateParts({year:'2025',month:'2',day:'29'}),false);assert.equal(validDateParts({year:'2024',month:'2',day:'29'}),true);
  assert.match(inferLocation('Roundhouse Nov 99').questions.join(' '),/future/);
});
test('one clarification updates every matching artist and preserves source columns',()=>{
  const table=[['Band','Location','Comments'],['First','Reading 2010','First memory'],['Second','Reading 2010','Second memory'],['Third','Albert Hall Sep 2021','Ambiguous'],['','Missing artist','Keep me'],['','','']];
  const result=prepareImport(table,{artist:0,combined:1});assert.equal(result.rows.length,3);assert.equal(result.excluded.length,1);assert.equal(result.blanks,1);
  const groups=reviewGroups(result.rows);assert.equal(groups.length,2);assert.equal(groups[0].indices.length,2);
  applyReview(result.rows,groups[0],{venue:'My remembered site',city:'Reading',event:'Reading Festival',year:'2010',month:'8',day:'',reviewNote:'Confirmed from tickets'});
  assert.equal(result.rows[1].venue,'My remembered site');assert.equal(result.rows[1].reviewStatus,'confirmed');assert.equal(result.rows[1].original.Location,'Reading 2010');assert.equal(result.rows[1].original.Comments,'Second memory');
  applyReview(result.rows,groups[1],{venue:'',city:'',event:'Albert Hall',year:'2021',month:'9',day:''},{unknown:true});assert.match(result.rows[2].reviewStatus,/unknown/);assert.equal(result.rows[2].questions.length,0);
  const data=exportData({...result,meta:{}});assert.equal(data.rows[1].Comments,'Second memory');assert.equal(data.rows[1]['Encore · Month seen'],8);assert.equal(data.rows[1]['Encore · Date seen'],'');assert.equal(data.rows[1]['Encore · Date precision'],'month');assert.equal(data.excluded[0].original.Comments,'Keep me');
});
test('dedicated fields override combined inference and invalid dates are retained for review',()=>{
  const r=prepareImport([['Band','Location','Venue','City','Year','Month'],['Act','Reading 2010','Site','Town','2024','August'],['Other','Unknown','','','bad','13']],{artist:0,combined:1,venue:2,city:3,year:4,month:5});assert.equal(r.rows.length,2);assert.equal(r.rows[0].venue,'Site');assert.equal(r.rows[0].year,'2024');assert.equal(r.rows[0].month,'8');assert.equal(r.rows[1].year,'');assert.equal(r.rows[1].reviewStatus,'needs review');
});

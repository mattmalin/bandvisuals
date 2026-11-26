import {aggregate,artistKey,key,venueGroups} from './core.mjs';

export function reviewYears(rows){
  return [...new Set(rows.map(r=>String(r.year||'')).filter(y=>/^\d{4}$/.test(y)))].sort((a,b)=>Number(b)-Number(a));
}

// Counts are artist performances, not inferred concert or festival attendance.
export function yearReview(archiveRows,selectedRows,year){
  const rows=selectedRows.filter(r=>String(r.year)===String(year));
  const artists=aggregate(rows),firstYear=new Map();
  for(const r of archiveRows){
    const y=String(r.year||'');if(!/^\d{4}$/.test(y))continue;
    const k=artistKey(r.artist);if(!firstYear.has(k)||Number(y)<firstYear.get(k))firstYear.set(k,Number(y));
  }
  const months=Array(12).fill(0);let unknownMonth=0;
  for(const r of rows){const m=Number(r.month);if(Number.isInteger(m)&&m>=1&&m<=12)months[m-1]+=r.count;else unknownMonth+=r.count;}
  const busiest=Math.max(...months),cities=new Map();
  for(const r of rows){if(!String(r.city||'').trim())continue;const k=key(r.city),city=cities.get(k)||{name:r.city,count:0};city.count+=r.count;cities.set(k,city);}
  return {
    year:String(year),rows,artists,total:rows.reduce((s,r)=>s+r.count,0),
    firsts:artists.filter(a=>firstYear.get(artistKey(a.name))===Number(year)),
    repeats:artists.filter(a=>a.count>1),venues:venueGroups(rows),
    cities:[...cities.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)),
    months,unknownMonth,busiestMonths:busiest?months.flatMap((n,i)=>n===busiest?[i]:[]):[],
    undated:archiveRows.filter(r=>!/^\d{4}$/.test(String(r.year||''))).reduce((s,r)=>s+r.count,0)
  };
}

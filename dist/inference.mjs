import {artistKey} from './core.mjs';

export const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthPattern='Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const clean=s=>String(s??'').trim().replace(/^[\s,;@–—-]+|[\s,;@–—-]+$/g,'').replace(/\s+/g,' ');
const pad=n=>String(n).padStart(2,'0');
export function validDateParts({year,month,day}){if(year&&!/^\d{4}$/.test(String(year)))return false;if(month&&(!/^\d{1,2}$/.test(String(month))||+month<1||+month>12))return false;if(day&&(!month||!year||!/^\d{1,2}$/.test(String(day))||+day<1||+day>new Date(Date.UTC(+year,+month,0)).getUTCDate()))return false;return true;}
export function dateFields(parts){const year=String(parts.year||''),month=String(parts.month||''),day=String(parts.day||'');return {year,month,day,date:year&&month&&day?`${year}-${pad(month)}-${pad(day)}`:'',datePrecision:year?(month?(day?'day':'month'):'year'):'unknown'};}

// These are conservative spelling suggestions, not a geocoding service. Historical
// names are kept. Ambiguous names such as "Albert Hall" deliberately do not match.
const venues=[
  [/\bindigo\s*2\b|\bindigo at (?:the )?o2\b/i,'indigo at The O2','London'],
  [/\b(?:o2 )?academy islington\b/i,'O2 Academy Islington','London'],
  [/\b(?:o2 academy brixton|brixton academy)\b/i,'O2 Academy Brixton','London'],
  [/\bhammersmith apollo\b/i,'Hammersmith Apollo','London'],
  [/\bshepherd'?s bush empire\b/i,'Shepherd’s Bush Empire','London'],
  [/\broyal albert hall\b/i,'Royal Albert Hall','London'],
  [/\b(?:camden )?roundhouse\b/i,'Roundhouse','London'],
  [/\b(?:the )?o2(?: arena)?\b/i,'The O2','London'],
  [/\b(?:olympic stadium(?: london)?|london stadium)\b/i,'London Stadium','London'],
  [/\bwembley arena\b/i,'Wembley Arena','London'],
  [/\bwembley stadium\b/i,'Wembley Stadium','London'],
  [/\belectric brixton\b/i,'Electric Brixton','London'],
  [/\belectric ballroom\b/i,'Electric Ballroom','London'],
  [/\b(?:o2 )?kentish town forum\b/i,'Kentish Town Forum','London'],
  [/\bcadogan hall\b/i,'Cadogan Hall','London'],
  [/\broyal festival hall\b/i,'Royal Festival Hall','London'],
  [/\bqueen elizabeth hall\b/i,'Queen Elizabeth Hall','London'],
  [/\balexandra palace\b/i,'Alexandra Palace','London'],
  [/\bhoxton bar (?:&|and) kitchen\b/i,'Hoxton Bar & Kitchen','London'],
  [/\bthe lexington\b/i,'The Lexington','London'],
  [/\b(?:camden )?barfly\b/i,'Camden Barfly','London'],
  [/\bmadame jojo'?s\b/i,'Madame JoJo’s','London'],
  [/\bislington assembly hall\b/i,'Islington Assembly Hall','London'],
  [/\blondon palladium\b/i,'London Palladium','London'],
  [/\bcentral hall westminster\b/i,'Central Hall Westminster','London'],
  [/\bhammersmith palais\b/i,'Hammersmith Palais','London'],
  [/\bthe underworld camden\b/i,'The Underworld Camden','London'],
  [/\b(?:the garage,? highbury)\b/i,'The Garage','London'],
  [/\bleicester square theat(?:re|er)\b/i,'Leicester Square Theatre','London'],
  [/\bst paul'?s cathedral\b/i,'St Paul’s Cathedral','London'],
  [/\binstitute of contemporary arts\b/i,'Institute of Contemporary Arts','London'],
  [/\bimperial college union\b/i,'Imperial College Union','London'],
  [/\bfinsbury park\b/i,'Finsbury Park','London'],
  [/\bzepp nagoya\b/i,'Zepp Nagoya','Nagoya'],
  [/\bspotify o-west\b/i,'Spotify O-WEST','Tokyo'],
  [/\bkoko\b/i,'KOKO','London'],
  [/\btroxy\b/i,'Troxy','London'],
  [/\bscala\b/i,'Scala','London'],
  [/\bheaven\b/i,'Heaven','London'],
  [/\bkomedia\b/i,'Komedia',''],
  [/\bunder the bridge\b/i,'Under the Bridge',''],
  [/\bboisdale\b/i,'Boisdale',''],
];
const festivals=[[/\bReading(?: Festival)?\b/i,'Reading Festival','Reading'],[/\bBeni[cç][aà]ss?im\b/i,'Benicàssim Festival','Benicàssim'],[/\bRock im Park\b/i,'Rock im Park',''],[/\bGive It A Name\b/i,'Give It A Name',''],[/\bTaste Of Chaos\b/i,'Taste of Chaos',''],[/\b(?:British Summer Time|BST)\b/i,'British Summer Time',''],[/\bAll Points East\b/i,'All Points East',''],[/\bGunnersville\b/i,'Gunnersville',''],[/\bOnBlackheath\b/i,'OnBlackheath',''],[/\bLovebox\b/i,'Lovebox',''],[/\bMIK - Made in Korea\b/i,'MIK — Made in Korea',''],[/\bTokyo Game Show\b/i,'Tokyo Game Show',''],[/\bHella Mega Tour\b/i,'Hella Mega Tour',''],[/\bRad Jam\b/i,'Rad Jam — The Last Summer',''],[/\bWimbledon Pub in the Park\b/i,'Pub in the Park Wimbledon','Wimbledon'],[/\bValencia Great Fair\b/i,'Valencia Great Fair','Valencia']];

export function inferLocation(value,{shortYearBase=2000,numericOrder='DMY'}={}){
  const raw=clean(value),notes=[],questions=[];let rest=raw,year='',month='',day='';
  const explicitYears=[...raw.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>m[0]);
  const distinctYears=[...new Set(explicitYears)];
  const festivalTitle=/^(Reading(?: Festival)?|Beni[cç][aà]ss?im(?: Festival)?)\s*[-,]?\s*(\d{4}|\d{2})$/i.exec(raw);
  if(distinctYears.length>1)questions.push('Several years are mentioned. Which year did you attend?');
  // Parse full dates before month/year so "Nov 14 2026" cannot become 2014.
  const iso=/\b((?:19|20)\d{2})-(\d{1,2})-(\d{1,2})\b/.exec(rest);
  const numeric=/\b(\d{1,2})[/.](\d{1,2})[/.]((?:19|20)\d{2}|\d{2})\b/.exec(rest);
  const after=new RegExp(`\\b(${monthPattern})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+((?:19|20)\\d{2})\\b`,'i').exec(rest);
  const before=new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})\\.?[,]?\\s+((?:19|20)\\d{2})\\b`,'i').exec(rest);
  const my=new RegExp(`\\b(${monthPattern})\\.?\\s+((?:19|20)\\d{2}|\\d{2})\\b`,'i').exec(rest);
  const monthNo=s=>String(months.findIndex(m=>m.slice(0,3).toLowerCase()===s.slice(0,3).toLowerCase())+1);
  let match;
  if(iso){[,year,month,day]=iso;match=iso;}
  else if(numeric){const a=+numeric[1],b=+numeric[2];year=numeric[3];if(year.length===2){year=String(shortYearBase+ +year);notes.push(`Two-digit year expanded using ${shortYearBase}–${shortYearBase+99}.`);}if(a>12){day=String(a);month=String(b);}else if(b>12){month=String(a);day=String(b);}else{[day,month]=numericOrder==='DMY'?[String(a),String(b)]:[String(b),String(a)];if(a!==b)questions.push(`Is ${numeric[0]} day/month/year or month/day/year? Currently using ${numericOrder}.`);}match=numeric;}
  else if(after){month=monthNo(after[1]);day=after[2];year=after[3];match=after;}
  else if(before){day=before[1];month=monthNo(before[2]);year=before[3];match=before;}
  else if(my){month=monthNo(my[1]);year=my[2];if(year.length===2){year=String(shortYearBase+ +year);notes.push(`“${my[0]}” interpreted as month/year (${months[+month-1]} ${year}), not a day of the month.`);}match=my;}
  else if(distinctYears.length===1){year=distinctYears[0];match=/(?<!\d)(?:19|20)\d{2}(?!\d)/.exec(rest);}
  else if(festivalTitle){year=festivalTitle[2];if(year.length===2){year=String(shortYearBase+ +year);notes.push(`Two-digit festival year expanded using ${shortYearBase}–${shortYearBase+99}.`);}match=/\d{2,4}$/.exec(rest);}
  if(match)rest=clean(rest.slice(0,match.index)+' '+rest.slice(match.index+match[0].length));
  if(distinctYears.length>1){year='';month='';day='';}
  if(!validDateParts({year,month,day})){questions.push('The date is not a valid calendar date. What is the correct date?');day='';if(+month<1||+month>12)month='';}
  if(+year>new Date().getFullYear())questions.push('The inferred year is in the future. Is this a planned performance or should the year be corrected?');
  if(month)month=String(+month);if(day)day=String(+day);
  let venue='',city='',event='';
  const fest=festivals.find(([re])=>re.test(rest));if(fest){event=fest[1];city=fest[2];notes.push('Festival / event name recognised; no physical venue or exact festival dates assumed.');}
  const venueMatch=venues.find(([re])=>re.test(rest));if(venueMatch){venue=venueMatch[1];city=venueMatch[2]||city;notes.push('Venue spelling and city are suggestions from the venue name; not externally verified.');}
  const candidates=venues.filter(([re,name])=>re.test(rest)&&!(name==='The O2'&&venue!=='The O2'));
  if(candidates.length>1){venue='';city='';questions.push('More than one venue is mentioned. Which one did you attend?');}
  const explicitCity=/\b(London|Brighton|Nagoya|Yokohama|Tokyo|Seoul|Ilfracombe|Kurashiki|Manchester|Glasgow|Leeds|Bristol|Sheffield|Nottingham)\b/i.exec(rest);
  if(explicitCity){city=explicitCity[1][0].toUpperCase()+explicitCity[1].slice(1).toLowerCase();notes.push('City appears in the original description.');}
  if(event==='British Summer Time'&&/Hyde Park/i.test(rest)){venue='Hyde Park';city='London';notes.push('Hyde Park is named in the description; London is a suggestion.');}
  if(festivalTitle){const reading=/^Reading/i.test(festivalTitle[1]);venue=event=reading?'Reading Festival':'Benicasim Festival';city=reading?'Reading':'Benicàssim';if(!month)month=reading?'8':'7';notes.push(`Festival name used as venue; ${reading?'August':'July'} inferred from your festival import rule. No exact day assumed.`);}
  // Keep uncertain residual text as an event description, never assert it is a venue.
  if(!venue&&!event&&rest){event=rest;notes.push('Remaining text retained as an unverified event description.');}
  if(!venue)questions.push(event?`Which physical venue hosted “${event}”? Leave it unknown if you only remember the event.`:'What was the venue?');
  if(!city)questions.push('Which city was this in?');
  if(!year)questions.push('Which year did you attend?');
  if(/^(?:Albert Hall)(?:\s*[,;-]|$)/i.test(rest)||/\bAlbert Hall\b/i.test(rest)&&!/Royal Albert Hall/i.test(rest))questions.unshift('Which Albert Hall was this? The name could refer to more than one venue.');
  if(!raw)questions.unshift('No location or date was supplied. What can you add?');
  return {combined:raw,venue,city,event,...dateFields({year,month,day}),reviewStatus:questions.length?'needs review':'inferred',questions,parseNotes:notes.join(' '),reviewNote:''};
}

export function prepareImport(table,map,{headerIndex=0,shortYearBase=2000,numericOrder='DMY',restoreSaved=true}={}){
  const restored=restoreSaved?restoreEnriched(table,{headerIndex}):null;
  if(restored)return restored;
  const used=new Set();const headers=(table[headerIndex]||[]).map((v,i)=>{const base=String(v||'Column '+(i+1));let h=base,n=2;while(used.has(h))h=base+' ('+n+++')';used.add(h);return h;});
  const rows=[],excluded=[];let blanks=0;
  for(let i=headerIndex+1;i<table.length;i++){
    const raw=table[i];if(!raw.some(v=>String(v??'').trim())){blanks++;continue;}
    const get=f=>map[f]>=0?String(raw[map[f]]??'').trim():'';
    const original=Object.fromEntries(headers.map((h,j)=>[h,raw[j]??'']));
    const artist=get('artist');if(!artist){excluded.push({original,sourceRow:i+1,reason:'No artist supplied'});continue;}
    const count=get('count')?Number(get('count')):1;if(!Number.isSafeInteger(count)||count<1||count>100000){excluded.push({original,sourceRow:i+1,reason:'Invalid performance count'});continue;}
    const combined=get('combined'),inferred=inferLocation(combined||get('date'),{shortYearBase,numericOrder});
    if(get('venue')){inferred.venue=get('venue');inferred.questions=inferred.questions.filter(q=>!q.includes('venue')&&!q.includes('Albert Hall'));}
    if(get('city')){inferred.city=get('city');inferred.questions=inferred.questions.filter(q=>!q.includes('city'));}
    let year=get('year')||inferred.year,month=get('month')||inferred.month,day=get('day')||inferred.day;
    if(month&&!/^\d+$/.test(month)){const index=months.findIndex(m=>m.slice(0,3).toLowerCase()===month.slice(0,3).toLowerCase());if(index>=0)month=String(index+1);}
    if(!validDateParts({year,month,day})){inferred.questions.push('A mapped date field is invalid. Please correct the year, month or day.');if(!/^\d{4}$/.test(year))year='';if(!/^\d{1,2}$/.test(month)||+month<1||+month>12)month='';day='';}
    if(year)inferred.questions=inferred.questions.filter(q=>q!=='Which year did you attend?');
    if(!combined&&!get('date'))inferred.questions=inferred.questions.filter(q=>!q.startsWith('No location'));
    // Dedicated date columns override only their supplied parts.
    const parts=dateFields({year,month,day});
    if(!combined&&get('venue')&&parts.year)inferred.questions=inferred.questions.filter(q=>q!=='What was the venue?');
    rows.push({...inferred,...parts,artist,count,original,sourceRow:i+1,reviewGroup:JSON.stringify([combined,get('venue'),get('city'),get('date'),get('year'),get('month'),get('day')]),reviewStatus:inferred.questions.length?'needs review':'inferred'});
  }
  return {rows,headers,excluded,blanks};
}

export function reviewGroups(rows){const groups=new Map();rows.forEach((r,index)=>{const id=r.reviewGroup||JSON.stringify([r.combined||'',r.venue,r.city,r.date,r.month,r.year]);let g=groups.get(id);if(!g){g={id,indices:[],artists:new Set(),row:r};groups.set(id,g);}g.indices.push(index);g.artists.add(r.artist);});return [...groups.values()];}
export function applyReview(rows,group,values,{unknown=false}={}){
  if(!validDateParts(values))throw Error('Enter a valid year, month and day. A day requires both month and year.');
  for(const index of group.indices){const r=rows[index];Object.assign(r,{venue:clean(values.venue),event:clean(values.event),city:clean(values.city),...dateFields(values),reviewNote:clean(values.reviewNote),reviewStatus:unknown?'reviewed — unknown fields retained':'confirmed',questions:[]});}
}
export function displayDate(r){if(!r.year)return 'Date unknown';return [r.day,r.month?(months[+r.month-1]||r.month):'',r.year].filter(Boolean).join(' ');}

export function exportData(snapshot){
  const headers=[...new Set([...(snapshot.headers||[]),...[...snapshot.rows,...(snapshot.excluded||[])].flatMap(r=>Object.keys(r.original||{}))])];const fields=enrichedFields;
  const added=fields.map(f=>{let h='Encore · '+f;while(headers.includes(h))h+=' (enriched)';headers.push(h);return h;});
  const rows=snapshot.rows.map(r=>{const m=snapshot.meta?.[artistKey(r.artist)],excluded=m?.status==='excluded';const values=[r.artist,r.combined||'',r.venue,r.event||'',r.city,r.day?+r.day:'',r.month?+r.month:'',r.year?+r.year:'',r.date||'',r.datePrecision||(r.year?r.month?'month':'year':'unknown'),r.reviewStatus||'not reviewed',r.parseNotes||'',r.reviewNote||'',(r.questions||[]).join(' '),r.sourceRow??'',r.count,m?.name||'',excluded?'':m?.listeners??'',excluded?'':m?.playcount??'',excluded?'':m?.genres?.join('; ')||'',m?.source||'',m?.url||'',m?.mbid||'',m?.fetchedAt||'',m?.status||'not fetched',JSON.stringify(r.questions||[]),m?.lookupName||'',m?.matchMethod||'',m?.matchedAt||''];const out={...r.original};added.forEach((h,i)=>out[h]=values[i]);return out;});
  return {headers,rows,excluded:snapshot.excluded||[]};
}

export function enrichedCSV(snapshot){
  const data=exportData(snapshot),field=f=>data.headers.findLast(h=>h.startsWith('Encore · '+f));
  const excluded=data.excluded.map(r=>({...r.original,[field('Source row')]:r.sourceRow,[field('Times seen')]:0,[field('Venue/date review status')]:'not imported: '+r.reason}));
  const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';
  return data.headers.map(cell).join(',')+'\r\n'+[...data.rows,...excluded].map(r=>data.headers.map(h=>cell(r[h])).join(',')).join('\r\n');
}

// Recognise both the original artist-data export and the later venue/date export.
// The rightmost copy wins for old workbooks exported repeatedly with suffixes.
const enrichedFields=['Artist (normalized)','Location (original)','Venue (canonical)','Event / festival','City (canonical)','Day seen','Month seen','Year seen','Date seen','Date precision','Venue/date review status','Inference notes','Review note','Open questions','Source row','Times seen','Last.fm artist','Last.fm listeners','Last.fm play count','Genres / tags','Metadata source','Artist URL','MusicBrainz ID','Metadata fetched at','Match status','Open questions (JSON)','Last.fm lookup name','Artist match method','Artist match confirmed at'];
const fieldKey=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const knownFields=new Map(enrichedFields.map(f=>[fieldKey(f),f]));
export function enrichedColumns(header){const fields=new Map();header.forEach((h,i)=>{const text=String(h??'').trim();if(!/^Encore\s*[·•:.]/i.test(text))return;const name=text.replace(/^Encore\s*[·•:.]\s*/i,'').replace(/(?:\s*\(enriched\))+$/i,'');const field=knownFields.get(fieldKey(name));if(field)fields.set(field,i);});return fields;}
export function restoreEnriched(table,{headerIndex=0}={}){
  const header=table[headerIndex]||[],columns=enrichedColumns(header);
  if(!columns.has('Artist (normalized)')||!['Venue (canonical)','Last.fm listeners','Venue/date review status'].some(f=>columns.has(f)))return null;
  const originalIndices=header.map((h,i)=>i).filter(i=>!/^Encore\s*[·•:.]/i.test(String(header[i]))||!knownFields.has(fieldKey(String(header[i]).replace(/^Encore\s*[·•:.]\s*/i,'').replace(/(?:\s*\(enriched\))+$/i,''))));
  const used=new Set();const headers=originalIndices.map(i=>{const base=String(header[i]||'Column '+(i+1));let name=base,n=2;while(used.has(name))name=base+' ('+n+++')';used.add(name);return name;});
  const rows=[],excluded=[],meta={},warnings=[];let blanks=0;
  for(let i=headerIndex+1;i<table.length;i++){
    const raw=table[i];if(!raw.some(v=>String(v??'').trim())){blanks++;continue;}
    const value=f=>columns.has(f)?raw[columns.get(f)]??'':'';
    const text=f=>String(value(f)).trim();
    const original=Object.fromEntries(headers.map((h,j)=>[h,raw[originalIndices[j]]??'']));
    const sourceRow=/^\d+$/.test(text('Source row'))?Number(text('Source row')):i+1;
    if(![...columns.keys()].some(f=>text(f))){
      // A new plain row appended to an enriched workbook still gets normal inference.
      const patterns={artist:/^(artist|band|act|performer|artistname|bandname|artists)$/,combined:/^(location|locationdate|locationanddate|where|wherewhen|gigdetails|eventdetails)$/,venue:/^(venue|venuename)$/,city:/^(city|town|citytown)$/,year:/^year/,month:/^month/,day:/^day/,date:/^(date|gigdate|showdate|performancedate)$/,count:/^(count|times|timesseen|appearances|numberoftimesseen)$/};
      const map=Object.fromEntries(Object.entries(patterns).map(([f,re])=>[f,headers.findIndex(h=>re.test(fieldKey(h)))]));
      const fresh=prepareImport([headers,originalIndices.map(j=>raw[j]??'')],map,{restoreSaved:false});
      fresh.rows.forEach(r=>rows.push({...r,sourceRow}));fresh.excluded.forEach(r=>excluded.push({...r,sourceRow}));continue;
    }
    const artist=text('Artist (normalized)')||String(original[headers.find(h=>/^(artist|band|act|performer)$/i.test(h))]||'').trim();
    const count=text('Times seen')?Number(text('Times seen')):1;
    if(!artist||!Number.isSafeInteger(count)||count<1||count>100000){excluded.push({original,sourceRow,reason:!artist?'No artist supplied':'Invalid performance count'});continue;}
    const combined=columns.has('Location (original)')?text('Location (original)'):String(original[headers.find(h=>/^(location|locationdate|locationanddate)$/i.test(fieldKey(h)))]||'');
    let year=text('Year seen'),month=text('Month seen'),day=text('Day seen');
    const savedDate=value('Date seen');const iso=savedDate instanceof Date?savedDate.toISOString().slice(0,10):String(savedDate).trim();const dateMatch=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if(dateMatch){if(!columns.has('Year seen'))year=dateMatch[1];if(!columns.has('Month seen'))month=String(+dateMatch[2]);if(!columns.has('Day seen'))day=String(+dateMatch[3]);}
    if(month&&!/^\d+$/.test(month)){const index=months.findIndex(m=>m.slice(0,3).toLowerCase()===month.slice(0,3).toLowerCase());if(index>=0)month=String(index+1);}
    const precision=text('Date precision');if(precision==='unknown'){year='';month='';day='';}else if(precision==='year'){month='';day='';}else if(precision==='month')day='';
    let questions=[];try{const parsed=JSON.parse(text('Open questions (JSON)'));if(Array.isArray(parsed)&&parsed.every(q=>typeof q==='string'))questions=parsed;}catch{}
    if(!questions.length&&text('Open questions'))questions=[text('Open questions')];
    let reviewStatus=text('Venue/date review status')||'needs review';
    if(reviewStatus==='not reviewed'){reviewStatus='needs review';}
    if(reviewStatus==='needs review'&&!questions.length)questions.push('Please check the saved venue, city and date fields for this entry.');
    if(!validDateParts({year,month,day})){questions.push('A saved date field is invalid. Please correct it.');reviewStatus='needs review';warnings.push(`Row ${i+1}: invalid saved date.`);if(!/^\d{4}$/.test(year))year='';if(!/^\d{1,2}$/.test(month)||+month<1||+month>12)month='';day='';}
    // Explicit blanks in exports are deliberate unknowns. Never re-infer them.
    const parts=dateFields({year,month,day});const row={artist,count,combined,venue:text('Venue (canonical)'),event:text('Event / festival'),city:text('City (canonical)'),...parts,reviewStatus,parseNotes:text('Inference notes'),reviewNote:text('Review note'),questions,sourceRow,original};
    row.reviewGroup=JSON.stringify([combined,row.venue,row.event,row.city,parts,reviewStatus,questions,row.reviewNote]);rows.push(row);
    const status=text('Match status'),source=text('Metadata source');
    const number=f=>{const t=text(f).replace(/[,\s]/g,'');if(!t)return null;const n=Number(t);if(Number.isSafeInteger(n)&&n>=0)return n;warnings.push(`Row ${i+1}: invalid ${f}.`);return null;};
    const listeners=number('Last.fm listeners'),playcount=number('Last.fm play count'),genres=text('Genres / tags').split(';').map(t=>t.trim()).filter(Boolean);
    if((status&&status!=='not fetched')||source||listeners!==null||playcount!==null||genres.length){const m={name:text('Last.fm artist'),listeners,playcount,genres,source:source||'Imported export',url:text('Artist URL'),mbid:text('MusicBrainz ID'),fetchedAt:text('Metadata fetched at'),status:status&&status!=='not fetched'?status:'unreviewed',...(text('Last.fm lookup name')?{lookupName:text('Last.fm lookup name')}:{}),...(text('Artist match method')?{matchMethod:text('Artist match method')}:{}),...(text('Artist match confirmed at')?{matchedAt:text('Artist match confirmed at')}: {})};const k=artistKey(artist),old=meta[k];if(!old||((Date.parse(m.fetchedAt)||0)>=(Date.parse(old.fetchedAt)||0)))meta[k]=m;}
  }
  return {rows,headers,excluded,meta,blanks,restored:true,restoreSummary:{rows:rows.length,artists:Object.keys(meta).length,warnings:[...new Set(warnings)]}};
}

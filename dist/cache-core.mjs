import {artistKey} from './core.mjs';
export function cacheIdentity(record,name=''){
  const provider=record.provider||'lastfm';
  if(record.mbid)return `${provider}:mbid:${record.mbid.toLowerCase()}`;
  if(record.url){try{const u=new URL(record.url);return `${provider}:url:${u.hostname.toLowerCase()}${u.pathname.replace(/\/$/,'').toLowerCase()}`;}catch{}}
  return record.providerId||`${provider}:name:${artistKey(record.name||name)}`;
}
export function hasSuccess(record){return !!record&&record.status!=='unavailable'&&(Number.isFinite(record.listeners)||Number.isFinite(record.playcount)||record.genres?.length>0);}
export function refreshEligible(record,mode,{days=30,selected=false,now=Date.now()}={}){
  if(record?.status==='excluded')return false;
  if(mode==='selected')return selected;
  if(mode==='all')return true;
  if(!hasSuccess(record))return true;
  if(mode==='missing')return false;
  const fetched=Date.parse(record.checkedAt||record.fetchedAt)||0;
  return now>=Math.max(fetched+days*86400000,Date.parse(record.nextRefreshAt)||0);
}
export function ageLabel(record,now=Date.now()){
  const at=Date.parse(record?.fetchedAt);if(!at)return 'Not fetched';
  const days=Math.max(0,Math.floor((now-at)/86400000));return days===0?'Fetched today':`Fetched ${days} day${days===1?'':'s'} ago`;
}
export function validateArchive(value){
  if(!value||value.version!==1||!Array.isArray(value.rows)||value.rows.length>50000||!value.meta||typeof value.meta!=='object'||Array.isArray(value.meta)||!Array.isArray(value.headers))throw Error('This file does not contain a supported Encore archive.');
  if(value.rows.some(r=>!r||typeof r.artist!=='string'||!Number.isSafeInteger(r.count)||r.count<1||r.count>100000))throw Error('The archive contains invalid artist or count values.');
  if(value.headers.some(h=>typeof h!=='string'))throw Error('Archive column headings must be text.');
  for(const m of Object.values(value.meta)){if(!m||typeof m!=='object'||Array.isArray(m)||m.genres!==undefined&&(!Array.isArray(m.genres)||m.genres.some(g=>typeof g!=='string')))throw Error('The archive contains invalid artist metadata.');for(const f of ['listeners','playcount'])if(m[f]!=null&&(!Number.isFinite(m[f])||m[f]<0))throw Error('The archive contains invalid artist statistics.');}
  return value;
}
const metadataFields=['name','listeners','playcount','genres','source','url','mbid','fetchedAt','checkedAt','nextRefreshAt','status','provider','providerId','aliases','lastAttemptAt','lastError','etag','lookupName','lookupNames','matchMethod','matchedAt'];
export function safeRecord(record,name=''){
  const result=Object.fromEntries(metadataFields.filter(k=>record[k]!==undefined).map(k=>[k,record[k]]));
  result.provider=record.provider||'lastfm';result.providerId=cacheIdentity(result,name);
  result.aliases=[...new Set([...(Array.isArray(record.aliases)?record.aliases:[]),artistKey(name),artistKey(record.name||'')].filter(Boolean))];return result;
}
export function makeBackup(archive,records=[],settings={days:30}){
  validateArchive(archive);const meta=Object.fromEntries(Object.entries(archive.meta).map(([name,m])=>[name,safeRecord(m,name)]));
  const clean={version:1,demo:!!archive.demo,rows:archive.rows,headers:archive.headers,meta,filename:archive.filename||'my-gigs',excluded:archive.excluded||[],preferences:archive.preferences||{},cacheSettings:{days:Math.min(365,Math.max(1,Number(settings.days)||30))}};
  return {format:'encore-backup',version:1,exportedAt:new Date().toISOString(),archive:clean,artistCache:records.map(r=>safeRecord(r)),settings:{days:Math.min(365,Math.max(1,Number(settings.days)||30))}};
}
export function readBackup(text){
  const file=JSON.parse(text);if(file.format!=='encore-backup'||file.version!==1||!Array.isArray(file.artistCache)||file.artistCache.length>50000)throw Error('Choose an Encore full-backup JSON file.');
  validateArchive(file.archive);return {...makeBackup(file.archive,file.artistCache,file.settings),exportedAt:file.exportedAt||''};
}
export function expiryFromHeaders(headers,days=30,now=Date.now()){
  const control=headers.get('cache-control')||'',max=/max-age=(\d+)/i.exec(control),expires=Date.parse(headers.get('expires')||'');
  if(/no-store|no-cache/i.test(control))return new Date(now).toISOString();
  return new Date(max?now+Number(max[1])*1000:expires>now?expires:now+days*86400000).toISOString();
}

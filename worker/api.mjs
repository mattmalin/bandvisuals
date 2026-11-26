import {validateArchive,safeRecord,cacheIdentity,expiryFromHeaders} from '../dist/cache-core.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function body(request,max=10000000){if(Number(request.headers.get('content-length'))>max)throw Error('Request is too large.');const text=await request.text();if(text.length>max)throw Error('Request is too large.');return JSON.parse(text);}
async function readCached(db,user,alias){const row=await db.prepare('SELECT c.record FROM artist_alias a JOIN artist_cache c ON c.user_id=a.user_id AND c.provider_id=a.provider_id WHERE a.user_id=? AND a.alias=?').bind(user,alias).first();return row?JSON.parse(row.record):null;}
async function putCached(db,user,record,name=''){
  const r=safeRecord(record,name),id=cacheIdentity(r,name);
  const old=await db.prepare('SELECT record FROM artist_cache WHERE user_id=? AND provider_id=?').bind(user,id).first();
  if(old){const prior=JSON.parse(old.record),aliases=[...new Set([...(prior.aliases||[]),...r.aliases])],lookupNames={...(prior.lookupNames||{}),...(r.lookupNames||{})};if((Date.parse(prior.fetchedAt)||0)>(Date.parse(r.fetchedAt)||0)){const decision=['confirmed','excluded'].includes(r.status)?r.status:prior.status;Object.assign(r,prior,{status:decision});}r.aliases=aliases;if(Object.keys(lookupNames).length)r.lookupNames=lookupNames;}
  const stmts=[db.prepare('INSERT INTO artist_cache(user_id,provider_id,record,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,provider_id) DO UPDATE SET record=excluded.record,updated_at=excluded.updated_at').bind(user,id,JSON.stringify(r),Date.now())];
  for(const alias of r.aliases)stmts.push(db.prepare('INSERT INTO artist_alias(user_id,alias,provider_id) VALUES(?,?,?) ON CONFLICT(user_id,alias) DO UPDATE SET provider_id=excluded.provider_id').bind(user,alias,id));
  await db.batch(stmts);return r;
}
export async function api(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(path==='/api/health')return json({database:!!env.DB});
  const user=request.headers.get('oai-authenticated-user-id');if(!user)return json({error:'Sign in with ChatGPT to use your private database.'},401);
  if(!env.DB)return json({error:'The database is not connected.'},503);
  if(!['GET','HEAD'].includes(request.method)){const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return json({error:'Cross-origin writes are not allowed.'},403);if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'JSON is required.'},415);}
  try{
    const db=env.DB;
    if(path==='/api/archive'&&request.method==='GET'){const row=await db.prepare('SELECT payload,revision FROM archives WHERE user_id=?').bind(user).first();return json(row?{archive:JSON.parse(row.payload),revision:row.revision}:{archive:null,revision:0});}
    if(path==='/api/archive'&&request.method==='PUT'){
      const data=await body(request);validateArchive(data.archive);const rev=Number(data.revision);if(!Number.isSafeInteger(rev)||rev<0)return json({error:'A valid revision is required.'},400);
      const payload=JSON.stringify(data.archive);let result;
      if(rev===0)result=await db.prepare('INSERT INTO archives(user_id,payload,revision,updated_at) VALUES(?,?,1,?) ON CONFLICT(user_id) DO NOTHING').bind(user,payload,Date.now()).run();
      else result=await db.prepare('UPDATE archives SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').bind(payload,Date.now(),user,rev).run();
      if(!result.meta.changes)return json({error:'Another device has updated this archive. Choose which copy to keep.'},409);return json({revision:rev+1});
    }
    if(path==='/api/artists'&&request.method==='GET'){const found=await db.prepare('SELECT record FROM artist_cache WHERE user_id=?').bind(user).all();return json({records:found.results.map(r=>JSON.parse(r.record))});}
    if(path==='/api/artists'&&request.method==='PUT'){const data=await body(request,1000000);if(!Array.isArray(data.records)||data.records.length>100)return json({error:'Send at most 100 artist records.'},400);for(const r of data.records){if(r.source==='Last.fm')await putCached(db,user,r);}return json({saved:data.records.length});}
    if(path==='/api/lastfm/search'&&request.method==='POST'){
      const data=await body(request,10000),queryName=String(data.query||'').trim();
      if(!queryName||queryName.length>300)return json({error:'Enter an artist name of up to 300 characters.'},400);
      if(!/^[a-f\d]{32}$/i.test(String(data.apiKey||'')))return json({error:'Enter a valid Last.fm API key.'},400);
      const query=new URLSearchParams({method:'artist.search',artist:queryName,api_key:data.apiKey,format:'json',limit:'10'});
      try{const response=await fetch('https://ws.audioscrobbler.com/2.0/?'+query,{headers:{'User-Agent':'Encore/1.0 (personal live music archive)'},signal:AbortSignal.timeout(20000)});if(!response.ok)return json({error:'Last.fm search failed (HTTP '+response.status+').'},502);const value=await response.json();if(value.error)return json({error:String(value.message||'Last.fm search failed.')},400);const found=value.results?.artistmatches?.artist||[];const candidates=(Array.isArray(found)?found:[found]).slice(0,10).filter(a=>a&&typeof a.name==='string').map(a=>({name:a.name,url:typeof a.url==='string'?a.url:'',mbid:typeof a.mbid==='string'?a.mbid:'',listeners:a.listeners!=null&&Number.isFinite(+a.listeners)?+a.listeners:null}));return json({candidates});}catch{return json({error:'Last.fm search could not finish. Check your connection and try again.'},502);}
    }
    if(path==='/api/lastfm'&&request.method==='POST'){
      const data=await body(request,10000),name=String(data.artist||'').trim(),alias=name.normalize('NFKC').replace(/\s+/g,' ').toLocaleLowerCase('en');
      if(!name||name.length>300)return json({error:'An artist name is required.'},400);
      const old=await readCached(db,user,alias),now=Date.now();
      const lookupName=String(data.lookupName||old?.lookupNames?.[alias]||old?.lookupName||name).trim();if(!lookupName||lookupName.length>300)return json({error:'Enter a lookup name of up to 300 characters.'},400);
      const changed=!!data.bindMatch||lookupName!==(old?.lookupName||name);
      if(old&&old.status==='excluded'&&!data.bindMatch&&!changed)return json({record:old,cached:true});
      if(old&&!changed&&!data.force&&(Date.parse(old.nextRefreshAt)||0)>now)return json({record:old,cached:true});
      if(!/^[a-f\d]{32}$/i.test(String(data.apiKey||'')))return json({error:'Enter a valid Last.fm API key.'},400);
      const attempt=new Date().toISOString();
      try{
        const query=new URLSearchParams({method:'artist.getinfo',artist:lookupName,api_key:data.apiKey,format:'json',autocorrect:'0'});if(data.mbid)query.set('mbid',String(data.mbid));
        const headers={'User-Agent':'Encore/1.0 (personal live music archive)'};if(old?.etag&&!changed)headers['If-None-Match']=old.etag;
        const response=await fetch('https://ws.audioscrobbler.com/2.0/?'+query,{headers,signal:AbortSignal.timeout(20000)});
        if(response.status===304&&old){const r=await putCached(db,user,{...old,checkedAt:attempt,nextRefreshAt:expiryFromHeaders(response.headers,data.days),lastAttemptAt:attempt,lastError:''},name);return json({record:r,cached:true});}
        if(!response.ok)throw Error('Last.fm request failed (HTTP '+response.status+').');
        if(/no-store/i.test(response.headers.get('cache-control')||''))throw Error('Last.fm marked this response as non-storable; saved values were retained.');
        const value=await response.json();if(value.error){const failure=Error(String(value.message||'Last.fm artist lookup failed.'));failure.terminal=[4,10,26,29].includes(value.error);throw failure;}
        if(!value.artist)throw Error('Last.fm did not return an artist.');const a=value.artist;
        const r={name:a.name,listeners:a.stats?.listeners!=null?Number(a.stats.listeners):null,playcount:a.stats?.playcount!=null?Number(a.stats.playcount):null,genres:(a.tags?.tag||[]).map(t=>t.name),url:a.url,mbid:a.mbid||'',provider:'lastfm',source:'Last.fm',fetchedAt:attempt,checkedAt:attempt,nextRefreshAt:expiryFromHeaders(response.headers,Math.min(365,Math.max(1,+data.days||30))),status:old?.status==='confirmed'&&old.name===a.name?'confirmed':'unreviewed',aliases:[alias],lastAttemptAt:attempt,lastError:'',etag:response.headers.get('etag')||''};
        r.lookupName=lookupName;r.lookupNames={...(old?.lookupNames||{}),[alias]:lookupName};r.matchMethod=data.bindMatch?'manual-search':old?.matchMethod||'name';r.matchedAt=data.bindMatch?attempt:old?.matchedAt||'';if(data.bindMatch)r.status='confirmed';
        return json({record:await putCached(db,user,r,name),cached:false});
      }catch(error){
        // Preserve the entire previous successful record on timeouts, missing artists,
        // API-key errors and upstream failures. Never replace it with empty statistics.
        const message=error.name==='TimeoutError'?'Last.fm timed out.':String(error.message);
        if(old){const record=await putCached(db,user,{...old,lastAttemptAt:attempt,lastError:message},name);return json({record,error:message,retained:true,terminal:!!error.terminal});}
        return json({error:message,terminal:!!error.terminal},502);
      }
    }
    return json({error:'Route not found.'},404);
  }catch(error){return json({error:error instanceof SyntaxError?'Invalid JSON.':String(error.message||'Unable to save data.')},400);}
}

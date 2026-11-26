import {safeRecord,validateArchive,makeBackup,readBackup} from './cache-core.mjs';
import {artistKey} from './core.mjs';
const KEY='encore.archive.v1';
let dbPromise;
function database(){return dbPromise??=new Promise((resolve,reject)=>{const request=indexedDB.open('encore-cache',1);request.onupgradeneeded=()=>{request.result.createObjectStore('state');};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Another tab is preventing IndexedDB from opening.'));});}
async function localRead(){const db=await database();return new Promise((resolve,reject)=>{const request=db.transaction('state').objectStore('state').get('current');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function localWrite(value){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(value,'current');tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('Local save failed.'));});}
async function request(path,options={}){const response=await fetch('/api/'+path,{...options,headers:{'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(path.startsWith('lastfm')?25000:12000)});const result=await response.json().catch(()=>({error:'Cloud storage is unavailable.'}));if(!response.ok){const e=Error(result.error||'Cloud request failed.');e.status=response.status;e.terminal=!!result.terminal;throw e;}return result;}

export function createCacheStore({getState,onState,onStatus,onConflict}){
  let revision=0,dirty=false,remoteAvailable=false,conflict=false,initializing=true,timer,saveChain=Promise.resolve(),records=new Map(),settings={days:30},change=0,cacheDirty=new Set();
  const status=message=>onStatus?.(message);
  function remember(meta){for(const [name,m] of Object.entries(meta||{})){if(m.source!=='Last.fm')continue;const r=safeRecord(m,name),prior=records.get(r.providerId);const merged={...r,aliases:[...new Set([...(prior?.aliases||[]),...r.aliases])]};if(JSON.stringify(prior)!==JSON.stringify(merged)){records.set(r.providerId,merged);cacheDirty.add(r.providerId);}}}
  function applyCached(archive){for(const row of archive.rows){const k=artistKey(row.artist),current=archive.meta[k];if(current?.status==='excluded'||current?.status==='lookup-pending')continue;const record=[...records.values()].filter(r=>r.aliases?.includes(k)).sort((a,b)=>(Date.parse(b.fetchedAt)||0)-(Date.parse(a.fetchedAt)||0))[0];if(current?.lookupName&&current.lookupName!==(record?.lookupNames?.[k]||record?.lookupName||record?.name))continue;if(record&&(!current||(Date.parse(record.fetchedAt)||0)>(Date.parse(current.fetchedAt)||0)))archive.meta[k]={...record,lookupName:record.lookupNames?.[k]||record.lookupName,status:current?.status==='confirmed'?'confirmed':record.status};}return archive;}
  async function writeLocal(){try{await localWrite({archive:getState(),revision,dirty,records:[...records.values()],settings});try{localStorage.removeItem(KEY);}catch{}return true;}catch{status('Browser database unavailable. Keep a full backup until cloud sync succeeds.');return false;}}
  async function sync(){
    if(initializing||conflict)return;remember(getState().meta);await writeLocal();
    if(getState().demo){status('Demo collection · browser database ready');return;}
    const seq=change;
    try{
      const ids=[...cacheDirty];for(let i=0;i<ids.length;i+=50){const chunk=ids.slice(i,i+50);await request('artists',{method:'PUT',body:JSON.stringify({records:chunk.map(id=>records.get(id))})});chunk.forEach(id=>cacheDirty.delete(id));}
      if(dirty){const result=await request('archive',{method:'PUT',body:JSON.stringify({archive:getState(),revision})});revision=result.revision;if(change===seq)dirty=false;}
      remoteAvailable=true;const localSaved=await writeLocal();status(dirty?'More changes waiting to sync…':localSaved?'Saved to private database and this browser':'Saved to private database · browser database unavailable');
    }catch(e){if(e.status===409){conflict=true;status('Another device changed the cloud archive. Choose which copy to keep.');onConflict?.();}else{remoteAvailable=false;status('Saved in this browser · cloud unavailable; sync will retry');}}
  }
  function queue(){clearTimeout(timer);timer=setTimeout(()=>{saveChain=saveChain.then(sync).catch(e=>status(e.message));},900);}
  return {
    async initialize(){
      let local;try{local=await localRead();}catch{status('IndexedDB is unavailable in this browser.');}
      if(local?.archive){try{validateArchive(local.archive);onState(local.archive);revision=local.revision||0;dirty=!!local.dirty;settings=local.settings||settings;records=new Map((local.records||[]).map(r=>[r.providerId,r]));}catch{status('The local cache could not be restored. Your existing spreadsheet backup can still be imported.');}}
      else {try{const old=JSON.parse(localStorage.getItem(KEY));if(old){validateArchive(old);onState(old);dirty=!old.demo;}}catch{} }
      remember(getState().meta);
      try{
        const [cloud,cached]=await Promise.all([request('archive'),request('artists')]);remoteAvailable=true;
        for(const r of cached.records){const old=records.get(r.providerId);if(!old||(Date.parse(r.fetchedAt)||0)>(Date.parse(old.fetchedAt)||0))records.set(r.providerId,r);}
        if(cloud.archive){if(dirty&&revision!==cloud.revision){conflict=true;onConflict?.();status('Cloud and browser have different changes. Choose a copy to continue syncing.');}else if(!dirty){validateArchive(cloud.archive);onState(applyCached(cloud.archive));revision=cloud.revision;settings=cloud.archive.cacheSettings||settings;}}
        else revision=0;
      }catch{remoteAvailable=false;status('Using your browser copy · cloud unavailable');}
      initializing=false;await writeLocal();if(!conflict)queue();return {settings};
    },
    save(){applyCached(getState());remember(getState().meta);dirty=!getState().demo;change++;void writeLocal();status('Saving changes…');queue();},
    async flush(){clearTimeout(timer);saveChain=saveChain.then(sync);await saveChain;},
    async reconnect(){if(!conflict){remoteAvailable=true;queue();}},
    get records(){return [...records.values()];},
    get days(){return settings.days||30;},
    setDays(days){settings.days=Math.min(365,Math.max(1,Number(days)||30));getState().cacheSettings={days:settings.days};this.save();},
    backup(){remember(getState().meta);return makeBackup(getState(),[...records.values()],settings);},
    async restore(text){const data=readBackup(text);records=new Map(data.artistCache.map(r=>[r.providerId,r]));for(const id of records.keys())cacheDirty.add(id);settings=data.settings;onState(data.archive);this.save();await writeLocal();return data;},
    async resolve(which){const cloud=await request('archive');revision=cloud.revision;conflict=false;if(which==='cloud'){if(!cloud.archive)throw Error('There is no cloud archive to load.');validateArchive(cloud.archive);onState(applyCached(cloud.archive));dirty=false;remember(getState().meta);await writeLocal();status('Loaded cloud copy.');}else{dirty=true;change++;await sync();}return !conflict;},
    async searchArtists(query,apiKey){return request('lastfm/search',{method:'POST',body:JSON.stringify({query,apiKey})});},
    async fetchArtist(artist,apiKey,{force=false,mbid,lookupName,bindMatch=false}={}){const result=await request('lastfm',{method:'POST',body:JSON.stringify({artist,apiKey,force,mbid,lookupName:lookupName||getState().meta[artistKey(artist)]?.lookupName,bindMatch,days:this.days})});if(result.record){const r=safeRecord(result.record,artist);records.set(r.providerId,r);getState().meta[artistKey(artist)]=r;}return result;},
    get online(){return remoteAvailable;}
  };
}

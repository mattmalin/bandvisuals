import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function openLocalDB(filename=':memory:'){
  const sqlite=new DatabaseSync(filename);
  if(!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='archives'").get())sqlite.exec(fs.readFileSync(new URL('../drizzle/0000_cache.sql',import.meta.url),'utf8'));
  return {sqlite,prepare(sql){return {bind(...params){return {async first(){return sqlite.prepare(sql).get(...params)||null;},async all(){return {results:sqlite.prepare(sql).all(...params)};},async run(){const result=sqlite.prepare(sql).run(...params);return {meta:{changes:Number(result.changes)}};},sql,params};}};},async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(s=>({meta:{changes:Number(sqlite.prepare(s.sql).run(...s.params).changes)}}));sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
}

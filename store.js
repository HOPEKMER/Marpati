import fs from 'fs';import path from 'path';import crypto from 'crypto';import pg from 'pg';
import { initAuthCreds, BufferJSON, proto } from '@whiskeysockets/baileys';
export const PREFIX='MARPATI_VITIHEN_MELRONE_';
export const newId=()=>PREFIX+crypto.randomBytes(16).toString('hex');
export const validId=id=>new RegExp('^'+PREFIX+'[a-f0-9]{32}$').test(id||'');
const key=()=>{const v=process.env.MASTER_KEY||'';if(!v)throw new Error('MASTER_KEY manquante');return /^[a-f0-9]{64}$/i.test(v)?Buffer.from(v,'hex'):crypto.createHash('sha256').update(v).digest()};
const enc=t=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);const b=Buffer.concat([c.update(t,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b])};
const dec=b=>{const d=crypto.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')};
// Stockage : PostgreSQL si DATABASE_URL existe (Neon, Supabase...), sinon fichiers locaux (tests)
const pool=process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:/@[^/:]+\./.test(process.env.DATABASE_URL)&&process.env.DATABASE_SSL!=='false'?{rejectUnauthorized:false}:false,max:3}):null;
const dir=path.resolve(process.env.SESSIONS_DIR||'sessions');
const chk=id=>{if(!validId(id))throw new Error('ID invalide')};
export async function initStore(){
  key();
  if(!pool){fs.mkdirSync(dir,{recursive:true});return}
  for(let i=1;;i++){
    try{await pool.query('create table if not exists wa_sessions(id text primary key,data bytea not null,created_at timestamptz default now(),updated_at timestamptz default now())');console.log('Base prête : table wa_sessions');return}
    catch(e){if(i>=10)throw e;console.log('Base indisponible, nouvel essai '+i+'/10 : '+e.message);await new Promise(r=>setTimeout(r,4000))}
  }
}
const read=async id=>{chk(id);if(pool)return (await pool.query('select data from wa_sessions where id=$1',[id])).rows[0]?.data||null;const f=path.join(dir,id+'.enc');return fs.existsSync(f)?fs.readFileSync(f):null};
const write=async(id,b)=>{chk(id);if(pool)await pool.query('insert into wa_sessions(id,data) values($1,$2) on conflict(id) do update set data=$2,updated_at=now()',[id,b]);else fs.writeFileSync(path.join(dir,id+'.enc'),b)};
export const removeSession=async id=>{chk(id);if(pool)await pool.query('delete from wa_sessions where id=$1',[id]);else fs.rmSync(path.join(dir,id+'.enc'),{force:true})};
// Etat d'authentification Baileys, chiffré (AES-256-GCM) avant écriture
export async function encState(id){
  let data={creds:null,keys:{}};
  const raw=await read(id);
  if(raw)data=JSON.parse(dec(raw),BufferJSON.reviver);
  const creds=data.creds||initAuthCreds();
  let q=Promise.resolve();
  const save=()=>{q=q.then(()=>write(id,enc(JSON.stringify({creds,keys:data.keys},BufferJSON.replacer)))).catch(e=>console.error('save',e.message));return q};
  const keys={
    get:async(type,ids)=>{const r={};for(const k of ids){let v=data.keys[type]?.[k];if(type==='app-state-sync-key'&&v)v=proto.Message.AppStateSyncKeyData.fromObject(v);r[k]=v}return r},
    set:async d=>{for(const t in d){data.keys[t]??={};for(const k in d[t]){const v=d[t][k];v?data.keys[t][k]=v:delete data.keys[t][k]}}await save()}};
  return{state:{creds,keys},saveCreds:save};
}

// Sessions actives : une seule connexion WhatsApp par session ID
import pino from 'pino';
import {makeWASocket,Browsers,DisconnectReason,fetchLatestBaileysVersion} from './baileys.js';
import {encState,sessionExists,removeSession} from './store.js';
const log=pino({level:'silent'}),live=new Map(),starting=new Map(),sent=new Map();

export async function createSocket(auth){
  const {version}=await fetchLatestBaileysVersion();
  const sock=makeWASocket({version,auth:auth.state,logger:log,printQRInTerminal:false,browser:Browsers.ubuntu('Chrome'),syncFullHistory:false,markOnlineOnConnect:false,
    getMessage:async k=>sent.get(k.id)});
  sock.ev.on('creds.update',auth.saveCreds);
  return sock;
}

export async function send(sock,jid,text,options){
  const m=await sock.sendMessage(jid,{text},options);
  sent.set(m.key.id,m.message);
  if(sent.size>500)sent.delete(sent.keys().next().value);
  return m;
}

// Enregistre une connexion, écoute les messages reçus et reconnecte si besoin
export function adopt(id,sock,open=true){
  const old=live.get(id);
  const s={sock,open,dead:false,inbox:old?.inbox||[]};
  live.set(id,s);
  if(old&&old.sock!==sock){old.dead=true;try{old.sock.end()}catch{}}
  sock.ev.on('messages.upsert',({messages,type})=>{
    if(type!=='notify')return;
    for(const m of messages){
      const text=m.message?.conversation||m.message?.extendedTextMessage?.text;
      if(!text||m.key.fromMe)continue;
      s.inbox.push({id:m.key.id,from:m.key.remoteJid,name:m.pushName||'',text,timestamp:Number(m.messageTimestamp)});
      if(s.inbox.length>200)s.inbox.shift();
    }
  });
  sock.ev.on('connection.update',({connection,lastDisconnect})=>{
    if(connection==='open')s.open=true;
    if(connection!=='close')return;
    s.open=false;
    if(s.dead||live.get(id)!==s)return;
    const c=lastDisconnect?.error?.output?.statusCode;
    if(c===DisconnectReason.loggedOut){live.delete(id);removeSession(id).catch(()=>{})}
    else if(c===DisconnectReason.connectionReplaced)live.delete(id);
    else setTimeout(()=>{if(live.get(id)===s)start(id,s).catch(e=>console.error('reconnexion',e.message))},3000);
  });
  return s;
}

async function start(id,previous){
  if(starting.has(id))return starting.get(id);
  const p=(async()=>{
    const sock=await createSocket(await encState(id));
    if(previous)previous.dead=true;
    return adopt(id,sock,false);
  })().finally(()=>starting.delete(id));
  starting.set(id,p);
  return p;
}

// Renvoie la session connectée, null si l'ID est inconnu
export async function getSession(id){
  let s=live.get(id);
  if(!s){if(!await sessionExists(id))return null;s=await start(id)}
  for(let i=0;i<40&&!s.open;i++){await new Promise(r=>setTimeout(r,500));s=live.get(id);if(!s)return null}
  return s;
}

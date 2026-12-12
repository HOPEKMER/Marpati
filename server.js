import express from 'express';import fs from 'fs';import crypto from 'crypto';import pino from 'pino';import QRCode from 'qrcode';
import rateLimit from 'express-rate-limit';
import {makeWASocket,Browsers,DisconnectReason,fetchLatestBaileysVersion} from './baileys.js';
import {encState,newId,initStore,removeSession} from './store.js';
await initStore();
const app=express(),pending=new Map(),log=pino({level:'silent'});
app.set('trust proxy',1);app.get('/health',(_,r)=>r.send('ok'));
app.use(express.json({limit:'2kb'}));app.use(express.static('public'));
app.use('/api',rateLimit({windowMs:60_000,max:30}));
const drop=(t,s)=>{try{s.sock?.end()}catch{}if(s.status!=='connected')removeSession(s.id).catch(()=>{});pending.delete(t)};
async function connect(t){
  const s=pending.get(t);if(!s)return;
  const {state,saveCreds}=s.auth||(s.auth=await encState(s.id));
  const {version}=await fetchLatestBaileysVersion();
  const sock=makeWASocket({version,auth:state,logger:log,printQRInTerminal:false,browser:Browsers.ubuntu('Chrome'),syncFullHistory:false,markOnlineOnConnect:false});
  s.sock=sock;sock.ev.on('creds.update',saveCreds);
  sock.ev.on('connection.update',async({connection,lastDisconnect,qr})=>{
    try{
      if(connection)console.log('[wa]',s.id.slice(-6),connection,lastDisconnect?.error?.output?.statusCode??'');
      if(qr){
        if(s.method==='qr')s.qr=await QRCode.toDataURL(qr,{margin:1,width:280});
        else if(!s.code&&!state.creds.registered){s.code=await sock.requestPairingCode(s.phone);console.log('[wa]',s.id.slice(-6),'code généré pour',s.phone.slice(0,5)+'***')}
      }
      if(connection==='open'){await saveCreds();s.status='connected';s.qr=s.code=null;setTimeout(()=>{try{sock.end()}catch{}},2000)}
      if(connection==='close'&&s.status!=='connected'){
        const c=lastDisconnect?.error?.output?.statusCode;
        const paired=!!state.creds.registered;
        if(c!==DisconnectReason.loggedOut&&(c===DisconnectReason.restartRequired||paired)&&(s.tries=(s.tries||0)+1)<=8){setTimeout(()=>connect(t),1500)}
        else{s.status='failed';s.reason=String(c??'');setTimeout(()=>drop(t,s),30_000)}
      }
    }catch(e){s.status='failed'}
  });
}
app.post('/api/connect',(req,res)=>{
  const {method,phone}=req.body||{};
  if(!['code','qr'].includes(method))return res.status(400).json({error:'Méthode invalide'});
  const p=String(phone||'').replace(/\D/g,'').replace(/^00/,'');
  if(method==='code'&&!/^\d{8,15}$/.test(p))return res.status(400).json({error:'Numéro invalide : saisissez l’indicatif pays puis le numéro.'});
  if(pending.size>200)return res.status(503).json({error:'Service saturé, réessayez dans quelques minutes.'});
  const t=crypto.randomBytes(16).toString('hex');
  pending.set(t,{id:newId(),method,phone:p,status:'waiting',qr:null,code:null,tries:0,at:Date.now()});
  connect(t).catch(()=>{const s=pending.get(t);if(s)s.status='failed'});
  res.json({ticket:t});
});
app.get('/api/status/:t',(req,res)=>{
  const s=pending.get(req.params.t);if(!s)return res.status(404).json({status:'expired'});
  res.json({status:s.status,reason:s.reason,qr:s.qr,code:s.code,sessionId:s.status==='connected'?s.id:undefined});
});
setInterval(()=>{for(const [t,s] of pending)if(Date.now()-s.at>(s.status==='connected'?60:10)*60_000)drop(t,s)},60_000);
app.listen(process.env.PORT||3000,()=>console.log('MARPATI WhatsApp : http://localhost:'+(process.env.PORT||3000)));

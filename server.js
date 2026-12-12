import express from 'express';import crypto from 'crypto';import QRCode from 'qrcode';
import rateLimit from 'express-rate-limit';
import {DisconnectReason} from './baileys.js';
import {encState,newId,idFor,initStore,removeSession} from './store.js';
import {createSocket,adopt,send,getSession} from './sessions.js';
import {api} from './api.js';
import {CONFIRMATION} from './message.js';
await initStore();
const app=express(),pending=new Map();
app.set('trust proxy',1);app.get('/health',(_,r)=>r.send('ok'));
app.use('/v1',rateLimit({windowMs:60_000,max:120}),api);
app.use(express.json({limit:'2kb'}));app.use(express.static('public'));
app.use('/api',rateLimit({windowMs:60_000,max:30}));
const drop=(t,s)=>{try{s.sock?.end()}catch{}if(!s.paired)removeSession(s.id).catch(()=>{});pending.delete(t)};
async function connect(t){
  const s=pending.get(t);if(!s)return;
  const auth=s.auth||(s.auth=await encState(s.id));
  const {state,saveCreds}=auth;
  const sock=await createSocket(auth);
  s.sock=sock;
  sock.ev.on('connection.update',async({connection,lastDisconnect,qr})=>{
    try{
      if(s.paired)return;
      if(connection)console.log('[wa]',s.id.slice(-6),connection,lastDisconnect?.error?.output?.statusCode??'');
      if(qr){
        if(s.method==='qr')s.qr=await QRCode.toDataURL(qr,{margin:1,width:280});
        else if(!s.code&&!state.creds.registered){s.code=await sock.requestPairingCode(s.phone);console.log('[wa]',s.id.slice(-6),'code généré pour',s.phone.slice(0,5)+'***')}
      }
      if(connection==='open'){
        s.paired=true;s.status='sending';s.qr=s.code=null;await saveCreds();
        const phone=sock.user.id.split(/[:@]/)[0],sid=idFor(phone);
        await auth.rename(sid);s.id=sid;
        adopt(sid,sock);s.sock=null;
        // WhatsApp synchronise juste après la liaison : on patiente, et on réessaie si besoin
        const self=phone+'@s.whatsapp.net';
        let ok=false;
        for(let n=1;n<=4&&!ok;n++){
          await new Promise(r=>setTimeout(r,5000));
          try{
            const wa=await getSession(sid);
            if(!wa?.open)throw new Error('WhatsApp non connecté');
            const msg=await send(wa.sock,self,sid);ok=true;
            // La confirmation répond au message de l'ID ; son échec ne doit pas renvoyer l'ID
            await send(wa.sock,self,CONFIRMATION,{quoted:msg}).catch(e=>console.error('[wa] confirmation :',e.message));
            console.log('[wa] session ID envoyée à',phone.slice(0,5)+'***');
          }catch(e){console.error('[wa] envoi, essai '+n+'/4 :',e.message,e.data??'')}
        }
        if(!ok)throw new Error('session ID non envoyée');
        s.status='connected';
      }
      if(connection==='close'){
        const c=lastDisconnect?.error?.output?.statusCode;
        const paired=!!state.creds.registered;
        if(c!==DisconnectReason.loggedOut&&(c===DisconnectReason.restartRequired||paired)&&(s.tries=(s.tries||0)+1)<=8){setTimeout(()=>connect(t),1500)}
        else{s.status='failed';s.reason=String(c??'');setTimeout(()=>drop(t,s),30_000)}
      }
    }catch(e){console.error('[wa] liaison',e.message);s.status='failed'}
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
  res.json({status:s.status,reason:s.reason,qr:s.qr,code:s.code});
});
setInterval(()=>{for(const [t,s] of pending)if(Date.now()-s.at>(s.status==='connected'?60:10)*60_000)drop(t,s)},60_000);
app.listen(process.env.PORT||3000,()=>console.log('MAPARTI v4 (envoi de la session ID) : http://localhost:'+(process.env.PORT||3000)));

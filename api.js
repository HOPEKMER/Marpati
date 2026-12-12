// API utilisée par le backend Python : Authorization: Bearer <session ID>
import express from 'express';
import {validId} from './store.js';
import {getSession,send} from './sessions.js';
export const api=express.Router();
api.use(express.json({limit:'32kb'}));
api.use(async(req,res,next)=>{
  try{
    const id=(req.get('authorization')||'').replace(/^Bearer\s+/i,'').trim();
    if(!validId(id))return res.status(401).json({error:'Session ID invalide'});
    const s=await getSession(id);
    if(!s)return res.status(401).json({error:'Session inconnue ou déconnectée'});
    if(!s.open)return res.status(503).json({error:'WhatsApp en cours de connexion, réessayez'});
    req.wa=s;next();
  }catch(e){next(e)}
});
api.get('/status',(req,res)=>res.json({connected:true,number:req.wa.sock.user?.id?.split(/[:@]/)[0]}));
api.post('/send',async(req,res,next)=>{
  try{
    const to=String(req.body?.to||''),text=String(req.body?.text||'');
    const jid=/@(s\.whatsapp\.net|g\.us|lid)$/.test(to)?to:to.replace(/\D/g,'')+'@s.whatsapp.net';
    if(!/^[\d-]{8,}@/.test(jid)||!text||text.length>4096)return res.status(400).json({error:'Champs "to" ou "text" invalides'});
    res.json({id:(await send(req.wa.sock,jid,text)).key.id});
  }catch(e){next(e)}
});
// Messages reçus depuis le dernier appel
api.get('/messages',(req,res)=>res.json({messages:req.wa.inbox.splice(0)}));
api.use((e,req,res,next)=>{console.error('api',e.message);res.status(500).json({error:'Erreur interne'})});

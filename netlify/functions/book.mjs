import { getStore } from '@netlify/blobs';
import { validateInitData } from './_telegram.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const store=()=>getStore({name:'poker-lounge-data',consistency:'strong'});

export default async (req)=>{
  if(req.method!=='POST')return json({ok:false,error:'method_not_allowed'},405);
  let body={};try{body=await req.json();}catch(_){}
  const token=process.env.TELEGRAM_BOT_TOKEN;const adminChatId=process.env.ADMIN_CHAT_ID;
  const check=validateInitData(body.initData,token);if(!check.ok)return json({ok:false,error:check.error},401);
  const b=body.booking||{};if(!b.title||!b.name||!b.phone)return json({ok:false,error:'invalid_booking'},400);
  const u=check.user||{};
  const storedBooking={bookingId:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,tournamentId:String(b.id||''),title:String(b.title).slice(0,100),date:String(b.date||'').slice(0,60),time:String(b.time||'').slice(0,20),name:String(b.name).slice(0,100),phone:String(b.phone).slice(0,60),experience:String(b.experience||'').slice(0,80),status:'Ожидает подтверждения',createdAt:new Date().toISOString(),telegram:{id:u.id||null,username:u.username||'',first_name:u.first_name||'',last_name:u.last_name||''}};
  let stored=false,storeError='';
  try{const s=store();const list=await s.get('bookings',{type:'json',consistency:'strong'})||[];list.push(storedBooking);await s.setJSON('bookings',list.slice(-500));stored=true;}catch(e){storeError=String(e?.message||e);console.error('booking store',e);}
  if(!adminChatId)return json({ok:true,delivered:false,stored,booking:storedBooking,note:'ADMIN_CHAT_ID is not configured',storeError});
  const text=['♠️ Новая запись Poker Lounge','',`Турнир: ${storedBooking.title}`,`Дата: ${storedBooking.date||'—'} • ${storedBooking.time||'—'}`,`Имя: ${storedBooking.name}`,`Телефон: ${storedBooking.phone}`,`Опыт: ${storedBooking.experience||'—'}`,'',`Telegram: ${u.username?'@'+u.username:'без username'}`,`ID: ${u.id||'—'}`].join('\n');
  try{const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:adminChatId,text})});const data=await r.json();return json({ok:true,delivered:!!(r.ok&&data.ok),stored,booking:storedBooking,note:(r.ok&&data.ok)?undefined:'telegram_send_failed',storeError});}catch(_){return json({ok:true,delivered:false,stored,booking:storedBooking,note:'telegram_unreachable',storeError});}
};
export const config={path:'/api/book'};

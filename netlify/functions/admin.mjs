import { getStore } from '@netlify/blobs';
import { validateInitData, isAdminUser } from './_telegram.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const store=()=>getStore({name:'poker-lounge-data',consistency:'strong'});

export default async(req)=>{
  if(!['GET','POST'].includes(req.method))return json({ok:false,error:'method_not_allowed'},405);
  let body={};if(req.method==='POST'){try{body=await req.json();}catch(_){}}
  const url=new URL(req.url);const initData=req.method==='GET'?(url.searchParams.get('initData')||''):(body.initData||'');
  const check=validateInitData(initData,process.env.TELEGRAM_BOT_TOKEN);if(!check.ok)return json({ok:false,error:check.error},401);if(!isAdminUser(check.user))return json({ok:false,error:'admin_only'},403);
  try{
    const s=store();let bookings=await s.get('bookings',{type:'json',consistency:'strong'})||[];
    if(req.method==='GET')return json({ok:true,bookings});
    if(body.action==='booking_status'){
      const id=String(body.id||'');const allowed=['Ожидает подтверждения','Подтверждено','Отклонено'];const status=allowed.includes(body.status)?body.status:'Ожидает подтверждения';
      bookings=bookings.map(b=>String(b.bookingId)===id?{...b,status,updatedAt:new Date().toISOString()}:b);await s.setJSON('bookings',bookings.slice(-500));return json({ok:true,bookings});
    }
    return json({ok:false,error:'unknown_action'},400);
  }catch(e){console.error('admin data',e);return json({ok:false,error:'admin_data_failed',detail:String(e?.message||e)},500);}
};
export const config={path:'/api/admin'};

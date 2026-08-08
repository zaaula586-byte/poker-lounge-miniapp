import { getStore } from '@netlify/blobs';
import { validateInitData, isAdminUser } from './_telegram.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
export default async(req)=>{
  const url=new URL(req.url);const check=validateInitData(url.searchParams.get('initData')||'',process.env.TELEGRAM_BOT_TOKEN);
  if(!check.ok)return json({ok:false,error:check.error},401);if(!isAdminUser(check.user))return json({ok:false,error:'admin_only'},403);
  try{const s=getStore({name:'poker-lounge-data',consistency:'strong'});const key='health-check';const value={at:new Date().toISOString(),userId:check.user.id};await s.setJSON(key,value);const read=await s.get(key,{type:'json',consistency:'strong'});return json({ok:true,blobs:true,writeReadMatch:read?.userId===check.user.id,read});}
  catch(e){return json({ok:false,error:'blob_health_failed',detail:String(e?.message||e)},500);}
};
export const config={path:'/api/health'};

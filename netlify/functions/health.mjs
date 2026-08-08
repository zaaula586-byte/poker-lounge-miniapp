import { getStore } from '@netlify/blobs';
import { validateInitData, isAdminUser, setupStatus } from './_telegram.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});

export default async(req)=>{
  const setup=setupStatus();
  const url=new URL(req.url);
  const initData=url.searchParams.get('initData')||'';

  // Safe public diagnostics: only booleans, never secret values.
  if(!initData) return json({ok:true,setup,functions:true});
  if(!setup.hasBotToken) return json({ok:false,error:'missing_bot_token',setup},503);
  const check=validateInitData(initData,process.env.TELEGRAM_BOT_TOKEN);
  if(!check.ok)return json({ok:false,error:check.error,setup},401);
  if(!isAdminUser(check.user))return json({ok:false,error:'admin_only',setup,telegramId:String(check.user?.id||'')},403);

  try{
    const s=getStore('poker-lounge-data');
    const key=`health-${check.user.id}`;
    const value={at:new Date().toISOString(),userId:String(check.user.id)};
    await s.setJSON(key,value);
    return json({ok:true,setup,blobs:true,writable:true});
  }catch(e){
    return json({ok:false,error:'blob_health_failed',setup,detail:String(e?.message||e)},500);
  }
};
export const config={path:'/api/health'};

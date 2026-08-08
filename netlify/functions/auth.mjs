import { validateInitData, isAdminUser, setupStatus } from './_telegram.mjs';

const json = (body,status=200) => Response.json(body,{status,headers:{'cache-control':'no-store'}});

export default async (req) => {
  if (req.method !== 'POST') return json({ok:false,error:'method_not_allowed'},405);
  let body={};
  try { body = await req.json(); } catch (_) {}

  const setup = setupStatus();
  if (!setup.hasBotToken) return json({ok:false,error:'missing_bot_token',setup},503);
  if (!setup.hasAdminId) {
    const check = validateInitData(body.initData,process.env.TELEGRAM_BOT_TOKEN);
    if (!check.ok) return json({ok:false,error:check.error,setup},401);
    return json({ok:true,user:check.user,isAdmin:false,setup,warning:'missing_admin_id'});
  }

  const check = validateInitData(body.initData,process.env.TELEGRAM_BOT_TOKEN);
  if (!check.ok) return json({ok:false,error:check.error,setup},401);
  return json({ok:true,user:check.user,isAdmin:isAdminUser(check.user),setup});
};

export const config = { path:'/api/auth' };

import { validateInitData, isAdminUser } from './_telegram.mjs';

export default async (req) => {
  if (req.method !== 'POST') return Response.json({ ok:false, error:'method_not_allowed' }, { status:405 });
  let body = {};
  try { body = await req.json(); } catch (_) {}
  const check = validateInitData(body.initData, process.env.TELEGRAM_BOT_TOKEN);
  if (!check.ok) return Response.json({ ok:false, error:check.error }, { status:401 });
  return Response.json({ ok:true, user:check.user, isAdmin:isAdminUser(check.user) }, { headers:{'cache-control':'no-store'} });
};

export const config = { path:'/api/auth' };

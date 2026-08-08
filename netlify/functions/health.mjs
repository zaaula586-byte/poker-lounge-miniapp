export default async () => Response.json({
  ok:true,
  functions:true,
  hasBotToken:!!process.env.TELEGRAM_BOT_TOKEN,
  hasAdminId:!!(process.env.ADMIN_TELEGRAM_ID || process.env.ADMIN_CHAT_ID),
  runtime:'netlify-functions',
  time:new Date().toISOString()
},{headers:{'cache-control':'no-store'}});

export const config = { path:'/api/health' };

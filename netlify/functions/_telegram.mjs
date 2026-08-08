import crypto from 'node:crypto';

export function validateInitData(initData, botToken, maxAgeSeconds = 86400) {
  if (!initData) return { ok:false, error:'missing_init_data' };
  if (!botToken) return { ok:false, error:'missing_bot_token' };

  const params = new URLSearchParams(initData);
  const receivedHash = params.get('hash');
  if (!receivedHash) return { ok:false, error:'missing_hash' };
  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([k,v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  let a, b;
  try {
    a = Buffer.from(calculatedHash, 'hex');
    b = Buffer.from(receivedHash, 'hex');
  } catch (_) {
    return { ok:false, error:'bad_hash' };
  }
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return { ok:false, error:'bad_hash' };

  const authDate = Number(params.get('auth_date') || 0);
  const now = Math.floor(Date.now()/1000);
  if (!authDate || now - authDate > maxAgeSeconds || authDate > now + 60) return { ok:false, error:'stale_auth_date' };

  let user = null;
  try { user = JSON.parse(params.get('user') || 'null'); } catch (_) {}
  if (!user?.id) return { ok:false, error:'missing_user' };
  return { ok:true, user, params:Object.fromEntries(params.entries()) };
}

export function adminIds() {
  return String(process.env.ADMIN_TELEGRAM_ID || process.env.ADMIN_CHAT_ID || '')
    .split(',').map(x => x.trim()).filter(Boolean);
}

export function isAdminUser(user) {
  return !!user?.id && adminIds().includes(String(user.id));
}

export function setupStatus() {
  return {
    hasBotToken: !!process.env.TELEGRAM_BOT_TOKEN,
    hasAdminId: adminIds().length > 0,
  };
}

# Poker Lounge Mini App — FINAL 6

Исправлено после FINAL 5:
- В ZIP реально включена папка `netlify/functions`.
- `/api/health` теперь публичный и мгновенный: не требует Telegram initData.
- Проверка показывает `functions`, `hasBotToken`, `hasAdminId`.
- Авторизация различает отсутствие токена и отсутствие Telegram initData.
- `content` больше не делает сильное повторное чтение после записи.
- Для Blobs добавлены короткие таймауты, чтобы запрос не зависал и не превращался в 499.
- После успешной записи сервер сразу возвращает сохранённый контент.
- Сохранён светлый тёплый визуал, дым, карты, падающие фишки и бегающая фишка «Приходи в Poker Lounge ♠️».

## Проверка после GitHub -> Netlify deploy
Открой в обычном браузере:
`https://ТВОЙ-САЙТ.netlify.app/api/health`

Правильный ответ:
```json
{"ok":true,"functions":true,"hasBotToken":true,"hasAdminId":true}
```

Если `hasBotToken:false` — добавь `TELEGRAM_BOT_TOKEN` в Environment variables.
Если `hasAdminId:false` — добавь `ADMIN_CHAT_ID` в Environment variables.

После изменения Environment variables сделай новый deploy.

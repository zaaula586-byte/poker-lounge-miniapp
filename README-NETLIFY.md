# Poker Lounge Mini App — Netlify FIX 4

ВАЖНО: эту версию нужно развернуть через Git-connected deploy в Netlify.
Обычный повторный drag-and-drop в Deploys для уже созданного сайта публикует output-папку и может не развернуть Netlify Functions. Без Functions не работают безопасная Telegram-авторизация, ADMIN_CHAT_ID и сохранение админки.

## Что сделать
1. Создать GitHub repository.
2. Загрузить ВСЕ файлы из этой папки в корень repository.
3. Netlify → Add new project / Import an existing project → GitHub → выбрать repository.
4. Environment variables:
   - TELEGRAM_BOT_TOKEN
   - ADMIN_CHAT_ID
5. Deploy.
6. После успешного deploy проверить Netlify → Functions: должны быть auth, content, admin, book, health.
7. В BotFather оставить URL этого Netlify-сайта.

## Визуал
Включены падающие 3D-like фишки, разлетающиеся карты, дым, золотые блики и лёгкие переходы.

## Безопасность
Не храните токен бота в коде. Он должен быть только в Netlify Environment variables.

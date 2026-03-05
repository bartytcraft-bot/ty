# BARRR — VIPC2 (Mini App)

Это статическая Telegram Mini App (визуальная новелла).

## Локальный запуск
1) Открой папку проекта
2) Запусти простой статический сервер:

### Вариант A (Python)
```bash
python3 -m http.server 8000
```

Открой в браузере:
- http://localhost:8000/miniapp/

### Вариант B (Node)
```bash
npx serve .
```

## Деплой на Vercel (через сайт)
1) Залей репозиторий на GitHub
2) Vercel → **New Project** → Import Git Repository
3) Framework Preset: **Other**
4) Build Command: пусто
5) Output Directory: пусто
6) Deploy

После деплоя твоя мини-аппа будет доступна по URL вида:
`https://<project>.vercel.app/miniapp/`

## Важно для Telegram
В BotFather укажи домен (Web App domain) на:
`https://<project>.vercel.app`

А в коде бота (когда подключишь лаунчер) открывай ссылку:
`https://<project>.vercel.app/miniapp/`


## Репозиторий целиком (GitHub → Vercel + бот)

### 1) Деплой мини‑аппа на Vercel
1. Создай репозиторий на GitHub и залей туда **весь** этот проект.
2. На Vercel → **Add New → Project → Import** репозиторий.
3. Ничего собирать не надо (это статик). Нажми Deploy.
4. Открывай мини‑апп по адресу:
   - `https://<project>.vercel.app/miniapp/`

> Важно: сцена фиксирована под **9:16** (портрет). На широких экранах добавятся мягкие поля, но контент всегда 9:16.

### 2) Запуск бота локально
```bash
cd bot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# отредактируй .env и вставь BOT_TOKEN + MINIAPP_URL

export $(cat .env | xargs)
python launcher_bot.py
```

Команды:
- `/start` — кнопка запуска мини‑аппа
- `/myid` — твой user_id
- `/stats` — статистика концовок (только ADMIN_IDS, если задан)

### 3) Где менять сюжет/ассеты
- Сюжет и ветки: `miniapp/app.js` (объект `STORY`)
- Фоны: `miniapp/assets/backgrounds/`
- Персонажи: `miniapp/assets/characters/`
- Звуки: `miniapp/assets/audio/` (клик/выбор/эмбиент)

### 4) Проверка локально
```bash
cd miniapp
python3 -m http.server 8080
```
Открой: `http://localhost:8080/`

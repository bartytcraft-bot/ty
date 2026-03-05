import os
import json
import asyncio
import sqlite3
from datetime import datetime

from aiogram import Bot, Dispatcher, F
from aiogram.filters import CommandStart, Command
from aiogram.types import Message, WebAppInfo, ReplyKeyboardMarkup, KeyboardButton

DB_PATH = os.getenv("DB_PATH", "barrr_stats.db")
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
MINIAPP_URL = os.getenv("MINIAPP_URL", "")
PRESAVE_URL = os.getenv("PRESAVE_URL", "")
ADMIN_IDS = set(
    int(x) for x in (os.getenv("ADMIN_IDS", "").split(",") if os.getenv("ADMIN_IDS") else [])
    if x.strip().isdigit()
)

if not BOT_TOKEN:
    raise RuntimeError("Нет BOT_TOKEN. Создай .env (см. .env.example) и экспортируй переменные окружения.")

def _db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS endings ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT,"
        "user_id INTEGER NOT NULL,"
        "ending TEXT NOT NULL,"
        "scene TEXT,"
        "created_at TEXT NOT NULL)"
    )
    conn.commit()
    return conn

def add_ending(user_id: int, ending: str, scene: str | None):
    conn = _db()
    conn.execute(
        "INSERT INTO endings(user_id, ending, scene, created_at) VALUES (?,?,?,?)",
        (user_id, ending, scene, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()

def stats_text() -> str:
    conn = _db()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM endings")
    total = cur.fetchone()[0]
    cur.execute("SELECT ending, COUNT(*) c FROM endings GROUP BY ending ORDER BY c DESC")
    rows = cur.fetchall()
    conn.close()
    lines = [f"Всего полученных концовок: {total}"]
    for ending, c in rows:
        lines.append(f"• {ending}: {c}")
    return "\n".join(lines)

bot = Bot(BOT_TOKEN)
dp = Dispatcher()

@dp.message(CommandStart())
async def start(m: Message):
    url = MINIAPP_URL
    if not url:
        await m.answer("MINIAPP_URL не задан. Укажи его в .env (см. bot/.env.example).")
        return

    # прокидываем пресейв в miniapp как query param
    if PRESAVE_URL:
        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}presave={PRESAVE_URL}"

    kb = ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text="🎮 Играть BARRR — VIPC2", web_app=WebAppInfo(url=url))]],
        resize_keyboard=True
    )
    await m.answer("Жми кнопку ниже и запускай мини‑апп:", reply_markup=kb)

@dp.message(Command("myid"))
async def myid(m: Message):
    await m.answer(f"Твой user_id: {m.from_user.id}")

@dp.message(Command("stats"))
async def stats(m: Message):
    if ADMIN_IDS and m.from_user.id not in ADMIN_IDS:
        return
    await m.answer(stats_text())

@dp.message(F.web_app_data)
async def webapp_data(m: Message):
    try:
        data = json.loads(m.web_app_data.data)
    except Exception:
        return

    if data.get("type") == "ending":
        ending = str(data.get("ending", "")).strip()
        scene = str(data.get("scene", "")).strip() or None
        if ending:
            add_ending(m.from_user.id, ending, scene)

async def main():
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())

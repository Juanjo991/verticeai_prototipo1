"""Bot de Telegram: cableado, autorización, edición y reinicio por inactividad.

Uso:
    python3 -m bot.app
    python3 -m bot.app --check      # valida configuración y conexión a la base
"""
import logging
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.error import BadRequest
from telegram.ext import (Application, CallbackQueryHandler, CommandHandler,
                          ContextTypes, MessageHandler, filters)

from bot.sesion import Sesion
from nucleo import Nucleo

# El .env vive en ~/developer/.env, no en el repo.
RUTA_ENV = Path(__file__).resolve().parents[4] / ".env"
if RUTA_ENV.exists():
    load_dotenv(RUTA_ENV)

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "").strip()
LOGGER = logging.getLogger("vertice")
ESPERA = 600


def teclado(botones):
    filas = []
    for i in range(0, len(botones), 2):
        filas.append([
            InlineKeyboardButton(etiqueta, callback_data=cb)
            for cb, etiqueta in botones[i:i + 2]
        ])
    return InlineKeyboardMarkup(filas) if filas else None


def sesion_de(app, chat_id):
    return app.bot_data["sesiones"].setdefault(
        chat_id, Sesion(app.bot_data["nucleo"]))


def programar_reset(app, chat_id):
    nombre = f"reset:{chat_id}"
    for job in app.job_queue.get_jobs_by_name(nombre):
        job.schedule_removal()
    app.job_queue.run_once(reiniciar, when=ESPERA, name=nombre,
                           data={"chat_id": chat_id})


async def reiniciar(contexto):
    app = contexto.application
    chat_id = contexto.job.data["chat_id"]
    sesion = app.bot_data["sesiones"].get(chat_id)
    panel = app.bot_data["paneles"].get(chat_id)
    if not sesion or not panel:
        return
    r = sesion.inicio()
    try:
        await app.bot.edit_message_text(
            chat_id=chat_id, message_id=panel, text=r["texto"],
            reply_markup=teclado(r["botones"]),
        )
    except BadRequest:
        # El mensaje se borró o no se puede editar: no mandamos nada.
        pass


async def mostrar(update, contexto, r, editar):
    chat_id = update.effective_chat.id
    app = contexto.application
    markup = teclado(r["botones"])
    texto = r["texto"]

    if editar and update.callback_query is not None:
        try:
            await update.callback_query.edit_message_text(texto, reply_markup=markup)
            panel = update.callback_query.message.message_id
        except BadRequest as ex:
            if "message is not modified" in str(ex).lower():
                panel = update.callback_query.message.message_id
            else:
                mensaje = await update.effective_chat.send_message(
                    texto, reply_markup=markup)
                panel = mensaje.message_id
    else:
        mensaje = await update.effective_chat.send_message(texto, reply_markup=markup)
        panel = mensaje.message_id

    app.bot_data["paneles"][chat_id] = panel
    programar_reset(app, chat_id)


async def on_start(update, contexto):
    sesion = sesion_de(contexto.application, update.effective_chat.id)
    await mostrar(update, contexto, sesion.inicio(), editar=False)


async def on_help(update, contexto):
    texto = (
        "Puedo anotar ventas, pedidos, consumo, compras de stock, gastos y ajustes.\n"
        "También muestro el día, el mes, el stock, la plata y lo que te deben.\n"
        "Usa /menu para volver al inicio."
    )
    await update.effective_chat.send_message(
        texto, reply_markup=teclado([("menu", "🏠 Menú")]))
    programar_reset(contexto.application, update.effective_chat.id)


async def on_boton(update, contexto):
    consulta = update.callback_query
    chat_id = update.effective_chat.id
    app = contexto.application

    if str(chat_id) != CHAT_ID:
        await consulta.answer("No estás autorizado.", show_alert=True)
        return

    panel = app.bot_data["paneles"].get(chat_id)
    if panel and consulta.message.message_id != panel:
        await consulta.answer("Ese botón ya no está activo.", show_alert=False)
        return

    ahora = time.monotonic()
    ultimo = app.bot_data["ultimo"].get(chat_id)
    if ultimo and ultimo[0] == consulta.data and ahora - ultimo[1] < 1.2:
        await consulta.answer()
        return
    app.bot_data["ultimo"][chat_id] = (consulta.data, ahora)

    await consulta.answer()
    sesion = sesion_de(app, chat_id)
    r = sesion.callback(consulta.data)
    await mostrar(update, contexto, r, editar=True)


async def on_texto(update, contexto):
    chat_id = update.effective_chat.id
    sesion = sesion_de(contexto.application, chat_id)
    r = sesion.texto(update.message.text)
    await mostrar(update, contexto, r, editar=False)


async def no_autorizado(update, contexto):
    if update.effective_message:
        await update.effective_message.reply_text("No estás autorizado.")


async def on_error(update, contexto):
    LOGGER.exception("Error no controlado", exc_info=contexto.error)
    try:
        if update and update.effective_chat:
            await update.effective_chat.send_message(
                "Algo falló y no guardé nada. Usa /menu.")
    except Exception:
        pass


def main():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    # httpx registra la URL completa, y la URL del bot lleva el token.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    if not TOKEN or not CHAT_ID:
        raise SystemExit("Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID.")
    try:
        chat_id = int(CHAT_ID)
    except ValueError:
        raise SystemExit("TELEGRAM_CHAT_ID no es un número.")

    nucleo = Nucleo()
    app = (Application.builder()
           .token(TOKEN)
           .concurrent_updates(False)
           .build())
    app.bot_data["nucleo"] = nucleo
    app.bot_data["sesiones"] = {}
    app.bot_data["paneles"] = {}
    app.bot_data["ultimo"] = {}

    if "--check" in sys.argv:
        print(f"Config OK. Chat autorizado: {chat_id}. Base: {nucleo.ruta}")
        return

    autorizado = filters.Chat(chat_id)
    app.add_handler(CommandHandler("start", on_start, filters=autorizado))
    app.add_handler(CommandHandler("menu", on_start, filters=autorizado))
    app.add_handler(CommandHandler("help", on_help, filters=autorizado))
    app.add_handler(CommandHandler("cancel", on_start, filters=autorizado))
    app.add_handler(CallbackQueryHandler(on_boton, pattern="^", block=True))
    app.add_handler(MessageHandler(
        filters.TEXT & ~filters.COMMAND & autorizado, on_texto))
    app.add_handler(MessageHandler(filters.ALL & ~autorizado, no_autorizado))
    app.add_error_handler(on_error)

    LOGGER.info("Bot iniciado para el chat %s", chat_id)
    app.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()

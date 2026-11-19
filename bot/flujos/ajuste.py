"""Ajuste de stock: salidas por regalo o pérdida, y entradas por sobrante."""
from bot import estados
from reportes import gramos, parsear_gramos

CANCELAR = ("cancelar", "❌ Cancelar")

MOTIVOS_SALIDA = (
    ("ajuste:motivo:regalé", "🎁 Regalé"),
    ("ajuste:motivo:se perdió", "⚠️ Se perdió"),
    ("ajuste:motivo:otro", "📝 Otro"),
)
MOTIVOS_ENTRADA = (
    ("ajuste:motivo:sobrante del proveedor", "📦 Sobrante del proveedor"),
    ("ajuste:motivo:recuento", "🔢 Recuento"),
    ("ajuste:motivo:otro", "📝 Otro"),
)


def iniciar():
    return estados.respuesta(
        "¿Qué pasó con el stock?",
        [("ajuste:sale", "📤 Salió"), ("ajuste:entra", "📥 Entró"), CANCELAR],
        estados.nuevo("ajuste", "direccion"),
    )


def _pedir_gramos(estado):
    return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                             estados.nuevo("ajuste", "gramos", dict(estado["datos"])))


def _confirmar(n, estado):
    d = estado["datos"]
    antes = n.stock()["gramos"]
    if d["tipo"] == "faltante":
        despues = antes - d["gramos"]
        texto = f"Salida de {gramos(d['gramos'])} ({d['motivo']})."
    else:
        despues = antes + d["gramos"]
        texto = f"Entrada de {gramos(d['gramos'])} ({d['motivo']})."
    texto += f"\nStock {gramos(antes)} → {gramos(despues)}."
    return estados.respuesta(
        texto,
        [("ajuste:guardar", "✅ Guardar"), ("ajuste:corregir", "✏️ Corregir"), CANCELAR],
        estados.nuevo("ajuste", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.registrar_ajuste(d["tipo"], d["gramos"], d["motivo"])
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    stock = n.stock()["gramos"]
    return estados.respuesta(
        f"Listo. Stock {gramos(stock)}.",
        [("a:ajuste", "⚖️ Anotar otro"),
         (f"anular:ajuste:{res['id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


def texto(n, estado, entrada):
    if estado["paso"] != "gramos":
        return estados.respuesta("Usa los botones.", [CANCELAR], estado)
    g = parsear_gramos(entrada)
    if g is None:
        return estados.respuesta("No entendí. Escríbelo así: 200, 200 g o 0,2 kg.",
                                 [CANCELAR], estado)
    datos = {**estado["datos"], "gramos": g}
    return _confirmar(n, estados.nuevo("ajuste", "confirmar", datos))


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "ajuste:sale":
        return estados.respuesta("¿Por qué salió?",
                                 list(MOTIVOS_SALIDA) + [CANCELAR],
                                 estados.nuevo("ajuste", "motivo",
                                               {**d, "direccion": "sale"}))

    if callback == "ajuste:entra":
        return estados.respuesta("¿Por qué entró?",
                                 list(MOTIVOS_ENTRADA) + [CANCELAR],
                                 estados.nuevo("ajuste", "motivo",
                                               {**d, "direccion": "entra"}))

    if callback.startswith("ajuste:motivo:"):
        motivo = callback.split(":", 2)[-1]
        tipo = "sobrante" if d.get("direccion") == "entra" else "faltante"
        return _pedir_gramos(estados.nuevo("ajuste", "gramos",
                                           {**d, "tipo": tipo, "motivo": motivo}))

    if callback == "ajuste:guardar":
        return _guardar(n, estado)

    if callback == "ajuste:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("ajuste:corregir:gramos", "⚖️ Gramos"),
             ("ajuste:corregir:motivo", "📝 Motivo"),
             ("ajuste:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("ajuste", "corregir", dict(d)),
        )

    if callback == "ajuste:corregir:gramos":
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("ajuste", "gramos", dict(d)))

    if callback == "ajuste:corregir:motivo":
        motivos = MOTIVOS_ENTRADA if d.get("tipo") == "sobrante" else MOTIVOS_SALIDA
        return estados.respuesta("¿Por qué?", list(motivos) + [CANCELAR],
                                 estados.nuevo("ajuste", "motivo", dict(d)))

    if callback == "ajuste:volver":
        return _confirmar(n, estados.nuevo("ajuste", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)

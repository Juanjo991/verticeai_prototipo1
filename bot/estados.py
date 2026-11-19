"""Estado de una captura en curso y forma de las respuestas.

El estado vive en memoria, por chat. No es un dato del negocio y no va a la base.
"""


def nuevo(flujo, paso, datos=None):
    return {"flujo": flujo, "paso": paso, "datos": dict(datos or {})}


def cambiar(estado, paso, **datos):
    actualizado = dict(estado)
    actualizado["paso"] = paso
    actualizado["datos"] = {**estado["datos"], **datos}
    return actualizado


def respuesta(texto, botones=None, estado=None):
    return {"texto": texto, "botones": list(botones or []), "estado": estado}

---
id: 0014
fecha: 2026-11-21
tipo: decision
estado: aceptada
ambito: verticeai_prototipo1
tags: [api, fastapi, autenticacion, idempotencia, pwa]
resumen: La PWA habla con una API FastAPI; la API no tiene SQL, abre una conexión por request, usa cookie HttpOnly e idempotencia obligatoria en escrituras.
---

# FastAPI como fachada de la PWA

## Contexto

La app móvil no puede hablar con SQLite ni con el bot. Necesita un contrato
HTTP estable, autenticación y protección contra reintentos de red. El núcleo ya
tiene las reglas y las cuentas; falta una fachada que las exponga.

## Decisión

- `api/` es una API FastAPI; `servicios/` arma JSON. Ninguna de las dos tiene
  SQL: llaman al núcleo.
- Una conexión SQLite por request. `Nucleo` no se comparte entre hilos.
- Autenticación de un solo usuario: `VERTICE_CLAVE_HASH` (scrypt) y cookie
  HttpOnly, Secure en producción y SameSite=Strict, firmada con HMAC. Sin JWT ni
  tokens en localStorage.
- `Idempotency-Key` obligatorio en las escrituras. La misma clave con el mismo
  cuerpo devuelve la respuesta guardada; con otro cuerpo, 409.
- Lectura y escritura separadas en `api/rutas/lectura.py` y `escritura.py`.
- Errores con código HTTP estable; el cliente no parsea textos.
- La API se publica por Tailscale Serve; nunca se abre el puerto a internet.

## Por qué

- La PWA necesita datos, no los textos de Telegram de `reportes.py`.
- La conexión SQLite de Python no es segura entre hilos; compartirla daría
  errores intermitentes bajo carga.
- Un reintento por mala red no puede duplicar una venta; la idempotencia es
  obligatoria, no opcional.
- Una cookie HttpOnly no queda expuesta a JavaScript como un token en
  localStorage.
- La API puede probarse por terminal antes de construir la interfaz.

## Consecuencias

- `scripts/clave.py` genera el hash de la contraseña.
- La tabla `operaciones_idempotentes` guarda las respuestas de escritura.
- La documentación viva queda en `/api/docs` y el contrato en
  `/api/openapi.json`.
- El bot sigue funcionando como cliente del mismo núcleo; la PWA será otro.
- Cuando llegue el agente, hablará con FastAPI, no directo con OpenCode.

## Descartado

- Acceso directo de la PWA a SQLite: imposible de asegurar y de auditar.
- Compartir una instancia `Nucleo`: SQLite no lo soporta entre hilos.
- JWT en localStorage: más superficie de robo.
- API sin idempotencia: un reintento de red duplica plata.
- Multiusuario y roles en v1: cada instancia es de un dueño.
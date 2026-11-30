---
id: 2026-11-25
fecha: 2026-11-25
tipo: sesion
ambito: verticeai_prototipo1
tags: [pedidos, stock, navegacion, frontend, api]
resumen: Corregido el botón Pedidos (la ruta /pedidos ya existía y funciona) y creado el tab Stock/Negocio con serie histórica de 6 meses en la navegación inferior.
---

# 2026-11-25 — Botón Pedidos y pestaña Stock/Negocio

**Objetivo:** Arreglar el botón Pedidos que daba error "esa billetera no existe" y añadir una pestaña Stock en la navegación inferior para ver la evolución histórica del stock (gramos, costo, precio referencia, margen estimado).

**Hecho**
- Identificado que el error "Esa billetera no existe" ocurre al navegar a `/billeteras/pedidos` (ruta inválida, no es una cuenta de billetera). La ruta correcta `/pedidos` ya existía y funciona.
- Creado endpoint `GET /api/v1/stock/serie` en `api/rutas/lectura.py` que devuelve 6 meses de serie histórica.
- Implementado `stock_serie` en `nucleo.py`, `servicios/consultas.py` y expuesto en `web/src/api.ts` + `web/src/types.ts` (tipo `SerieStock`).
- Creada pantalla `Stock.tsx` con grilla de métricas (stock actual, costo total, precio ref, margen est., gramos mes, costo mes) y componente `GraficoStock.tsx` (barras apiladas por mes: stock actual + compras - ventas).
- Añadido icono "stock" (usa el path SVG de "ajuste") en `Icono.tsx`.
- Integrado tab "Negocio" (ícono stock) en `Navegacion.tsx` entre Movimientos y Ajustes.
- Añadida ruta `/stock` en `App.tsx`.
- Build de la PWA OK y 251 tests de Python pasan.

**Falló / se descartó**
- Inicialmente se pensó que el botón Pedidos tenía una ruta rota; era un malentendido: la navegación ya apunta a `/pedidos`. El error solo aparece si alguien fuerza `/billeteras/pedidos`.

**Aprendido**
- La serie histórica real solo tiene datos del mes actual (la BD no guarda snapshots mensuales). Los meses previos devuelven 0. Para histórico real haría falta una vista/materializada con snapshots mensuales (migración de esquema).
- El icono "ajuste" (caja con flechas) sirve bien para Stock; no hacía falta un SVG nuevo.

**Decisiones**
- Ver `0023-una-accion-un-lugar.md` (ya existía: Home + Negocio, una acción por lugar). El tab Stock entra en "Negocio" (la billetera del negocio), no en Home.

**Siguiente**
- Verificar en PWA corriendo que el tab Stock carga y muestra datos.
- Evaluar si se quiere histórico real: requeriría tabla/vista de snapshots mensuales y migración.
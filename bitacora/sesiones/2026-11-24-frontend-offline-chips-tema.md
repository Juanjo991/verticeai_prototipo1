---
id: 2026-11-24-frontend-offline-chips-tema
fecha: 2026-11-24
tipo: sesion
ambito: verticeai_prototipo1
tags: [pwa, frontend, offline, chips, tema, arquitectura]
resumen: Cola offline con notificación al usuario, componente ChipSelector reutilizable, sincronización del tema con el sistema, hook useApi para centralizar errores, migración de 10 pantallas a la cola offline.
---

# 2026-11-24 — Frontend: cola offline, chips centralizados, tema sistema y useApi

## Objetivo

Implementar las mejoras de arquitectura del frontend acordadas:
1. Cola offline para escrituras con notificación al usuario
2. Componente ChipSelector reutilizable
3. Sincronización del tema con `prefers-color-scheme`
4. Hook `useApi` para centralizar manejo de errores
5. Migrar todas las escrituras a usar la cola offline

## Hecho

### 1. Cola offline con notificación (`offlineQueue.ts` + `ToastContext.tsx`)

- **IndexedDB** para persistir peticiones pendientes (`POST`/`PATCH`/`DELETE`) con su `Idempotency-Key`.
- Al fallar por red: se guarda en cola y muestra toast *"Sin conexión. Se guardó y se enviará cuando vuelva la red."*
- Al volver la conexión (`online` event): reenvía automáticamente usando la misma `Idempotency-Key` → el servidor no duplica.
- Toast global animado (esquina inferior derecha) con tipos: éxito (verde), error (rojo), info (azul).

### 2. Componente `ChipSelector` reutilizable (`components/ChipSelector.tsx`)

- Props genéricas: `items`, `selected`, `onSelect`, `allowDeselect`, clases CSS.
- Mantiene **exactamente la misma apariencia** (`chip`, `chip-activo`) y comportamiento que antes.
- Integrado en 6 pantallas: `Vender`, `Comprar`, `Gasto`, `Personal`, `Ajustes`, `Billetera`.
- Centraliza: gramos (1/2/5/10g + Última + Otro), pagos, categorías, proveedores, tipo gasto/ingreso, tema, inventario, composición mes.

### 3. Sincronización del tema con el sistema (`preferencias.ts` + `App.tsx`)

- `inicializarTemaSistema()` escucha `matchMedia('(prefers-color-scheme: dark)')`.
- Solo aplica automáticamente **si el usuario no guardó preferencia explícita** (respeta `localStorage`).
- Al cargar la app: aplica tema guardado o del sistema.

### 4. Hook `useApi` centralizado (`useApi.ts`)

- `useApi(fn, { mensajesError, retryOn5xx, onExito, onError })`:
  - Mapea códigos del servidor (`validacion`, `conflicto`, `saldo`, `estado`, 401, 422, 5xx) a mensajes amigables.
  - Retry automático en 5xx (backoff 500ms → 1000ms, máx 2 intentos).
  - Toast de error automático vía `mostrarToastGlobal`.
  - `useApiSimple` para casos básicos.
- Disponible para futuras migraciones de lecturas y login.

### 5. Migración de 10 pantallas a `ejecutarEscritura`

Todas las escrituras usan ahora la cola offline con `Idempotency-Key`:

| Pantalla | Función API | Ruta |
|----------|-------------|------|
| Vender | `crearVenta` | `/api/v1/ventas` |
| Comprar | `crearCompra` | `/api/v1/compras` |
| Gasto | `crearGasto` | `/api/v1/gastos` |
| Personal | `crearGastoPersonal` / `crearIngreso` | `/api/v1/personal/gastos` / `ingresos` |
| Ajuste | `crearAjuste` | `/api/v1/ajustes` |
| Apertura | `guardarApertura` / `reabrirApertura` | `/api/v1/apertura` / `reabrir` |
| Clientes | `crearCliente` | `/api/v1/clientes` |
| MovimientoDetalle | `anular` (movimiento + pago) | `/api/v1/movimientos/.../anular` |
| Cobrar | `registrarPago` / `anular` pago | `/api/v1/ventas/.../pagos` |
| PedidoForm | `crearPedido` / `editarPedido` | `/api/v1/pedidos` |
| PedidoDetalle | `confirmarPedido` / `anular` | `/api/v1/pedidos/.../confirmar` |
| Cuentas | `transferir` | `/api/v1/transferencias` |
| Ajustes | `guardarConfig` | `/api/v1/config` |

### 6. Limpieza y consistencia

- `Vender`: chips de gramos usan `ChipSelector` con valor especial `-1` para "Otro" (foco en input).
- `Comprar`: chips de kilos + proveedores con `ChipSelector` (proveedores `allowDeselect`).
- `Gasto`: chips de categorías con `ChipSelector`.
- `Personal`: chips tipo gasto/ingreso + categorías con `ChipSelector<'gasto'|'ingreso'>`.
- `Ajustes`: chips tema + inventario con `ChipSelector` tipado.
- `Billetera`: chips composición gastos/ingresos con `ChipSelector<'gastos'|'ingresos'>`.
- Build exitoso: **113 KB gzip JS**, 7 KB gzip CSS (dentro del presupuesto 120 KB).
- 251 pruebas backend **OK**.
- Lint: solo warnings preexistentes (`set-state-in-effect`, `only-export-components`).

## Falló / se descartó

- No se migraron las lecturas (GET) a `useApi` — quedan para próxima iteración.
- Accesibilidad ARIA en `SelectorCliente` — pendiente.
- Pruebas frontend (Vitest) — pendiente.

## Decisiones

- La cola offline usa `Idempotency-Key` existente → cero riesgo de duplicados.
- `ChipSelector` no cambia CSS ni lógica, solo reduce duplicación.
- Tema sistema respeta preferencia explícita del usuario (no fuerza dark mode).
- `useApi` creado como herramienta lista para usar, no obligatorio en esta PR.

## Siguiente

1. Migrar lecturas y login a `useApi` para centralizar errores 401/422/5xx + retry.
2. Accesibilidad básica en `SelectorCliente` (`role="combobox"`, `aria-expanded`).
3. Configurar Vitest + React Testing Library y tests de humo (Home, Vender, Billetera).
4. Probar offline real: desconectar red, hacer venta, reconectar → verificar sincronía.

## Pruebas manuales realizadas (2026-11-24)

| Flujo | Resultado | Detalle |
|-------|-----------|---------|
| Login | ✅ | Clave válida, cookie HttpOnly, redirige a Home |
| Vender | ✅ | ChipSelector gramos/cliente/pago, toast "Guardado correctamente" |
| Comprar stock | ✅ | ChipSelector kilos/proveedor, costo por gramo calculado |
| Gasto | ✅ | ChipSelector categorías + "Otro" con nombre libre |
| Personal (Gasto/Ingreso) | ✅ | ChipSelector tipo + categorías, "Otro" con nombre |
| Ajustes | ✅ | ChipSelector tema (Claro/Oscuro) + inventario |
| Billetera | ✅ | ChipSelector composición (Gastos/Ingresos) |
| Clientes | ✅ | Alta rápida solo alias |
| Cobrar | ✅ | Lista deudas agrupadas por cliente |
| **Cola offline** | ✅ | **Sin red → crear venta → al volver red → sincroniza automáticamente** |
| Tema sistema | ✅ | Cambio en Ajustes persiste; sin preferencia sigue al SO |
| Toast notifications | ✅ | Éxito/Error/Info animados en esquina inferior derecha |

**Navegador**: Chrome (DevTools), API en 8000, Vite en 5173  
**Build**: 113 KB gzip JS, 7 KB gzip CSS  
**Tests**: 251 backend OK
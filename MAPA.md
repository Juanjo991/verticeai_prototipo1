# Mapa del código

Para orientarse sin leer todo. Se actualiza a mano cuando cambia la estructura.

```mermaid
graph TD
  PWA[web/src: PWA] -->|HTTP /api/v1| API[api/main.py]
  PWA -->|sin red| COLA[offlineQueue.ts]
  COLA --> API
  API --> AUTH[auth.py / deps.py]
  API --> LEC[rutas/lectura.py]
  API --> ESC[rutas/escritura.py]
  API --> RES[rutas/respaldo.py]
  ESC --> IDEM[idempotencia.py]
  IDEM --> N[nucleo.py]
  ESC --> N
  LEC --> CON[servicios/consultas.py]
  CON --> N
  LEC --> N
  RES --> SR[servicios/respaldo.py]
  RES --> GD[servicios/google_drive.py]
  N --> DB[(negocio.db: esquema.sql)]
  MIG[scripts/migrar.py + migraciones/] --> DB
```

## Dónde tocar

| Quiero cambiar | Núcleo | API | PWA | Prueba |
|---|---|---|---|---|
| Venta o pedido | `registrar_venta`, `confirmar_pedido` | `escritura.py` | `Vender`, `Pedido*` | `test_nucleo` |
| Cobros | `registrar_pago` | `escritura.py` | `Cobrar` | `test_api` |
| Stock y costo | `registrar_compra`, `registrar_ajuste`, `_costo_fifo` | `escritura.py` | `Comprar`, `Ajuste`, `Stock` | `test_nucleo` |
| Categorías | `categorias`, `crear_categoria`, `archivar_categoria` | `/categorias` | `categorias.ts`, `SelectorCategoria`, `Reparto` | `test_categorias` |
| Consumo personal | `registrar_ajuste` (faltante, motivo "Consumo personal"), `consumo_propio` | `/ajustes` | `Consumo` | `test_nucleo` |
| Apertura | `guardar_apertura` | `/apertura` | `Apertura`, `OnboardingApertura` | `test_apertura` |
| Ajustes del negocio | `actualizar_config` | `/config` | `Ajustes` | `test_categorias`, `test_api` |
| Respaldo | — | `respaldo.py` | `Respaldo` | `test_respaldo` |

## PWA

- `App.tsx`: sesión y rutas. `api.ts`: llamadas y caché de 10 s. `types.ts`: contratos.
- `screens/`: una por ruta. `components/`: piezas compartidas.
- `index.css`: todo el sistema visual.

## Verificar

`./scripts/verificar.sh`. No hay pruebas automáticas de la PWA: las pantallas se revisan en el navegador.

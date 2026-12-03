import { HttpError, reenviarPendiente } from './api'

// Tipos para la cola offline
export interface PeticionCola {
  id: string
  metodo: 'POST' | 'PATCH' | 'DELETE'
  ruta: string
  cuerpo: unknown
  claveIdempotencia: string
  timestamp: number
  reintentos: number
}

// Nombre de la base de datos y store
const DB_NAME = 'vertice-offline'
const STORE_NAME = 'peticiones'
const DB_VERSION = 1

// Inicializar IndexedDB
function abrirDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
  })
}

// Suscripción de la interfaz al tamaño de la cola: la nav muestra
// cuántos pendientes hay y la pantalla de pendientes se refresca sola.
const suscriptoresCola = new Set<(n: number) => void>()

function notificarCola(): void {
  obtenerCola()
    .then((cola) => {
      suscriptoresCola.forEach((cb) => cb(cola.length))
    })
    .catch(() => {})
}

export function suscribirCola(cb: (n: number) => void): () => void {
  suscriptoresCola.add(cb)
  obtenerCola()
    .then((cola) => cb(cola.length))
    .catch(() => cb(0))
  return () => {
    suscriptoresCola.delete(cb)
  }
}

// Etiquetas legibles para la pantalla de pendientes. Van de la más
// específica a la más general: las rutas dinámicas primero.
const ETIQUETAS_PENDIENTE: Array<{ prefijo: string; etiqueta: string }> = [
  { prefijo: '/api/v1/movimientos/pago/', etiqueta: 'Anular pago' },
  { prefijo: '/api/v1/movimientos/venta/', etiqueta: 'Anular venta' },
  { prefijo: '/api/v1/movimientos/', etiqueta: 'Anulación' },
  { prefijo: '/api/v1/ventas/', etiqueta: 'Cobrar' },
  { prefijo: '/api/v1/pedidos/', etiqueta: 'Pedido' },
  { prefijo: '/api/v1/apertura/reabrir', etiqueta: 'Reabrir apertura' },
  { prefijo: '/api/v1/apertura', etiqueta: 'Apertura' },
  { prefijo: '/api/v1/gastos', etiqueta: 'Costo del negocio' },
  { prefijo: '/api/v1/ajustes', etiqueta: 'Ajuste de stock' },
  { prefijo: '/api/v1/compras', etiqueta: 'Compra de stock' },
  { prefijo: '/api/v1/transferencias', etiqueta: 'Mover plata' },
  { prefijo: '/api/v1/clientes', etiqueta: 'Cliente' },
  { prefijo: '/api/v1/config', etiqueta: 'Configuración' },
  { prefijo: '/api/v1/ventas', etiqueta: 'Venta' },
  { prefijo: '/api/v1/pedidos', etiqueta: 'Pedido' },
]

export function etiquetaPendiente(ruta: string): string {
  for (const { prefijo, etiqueta } of ETIQUETAS_PENDIENTE) {
    if (ruta.startsWith(prefijo)) return etiqueta
  }
  return 'Operación'
}

// Guardar una petición en la cola
export async function guardarEnCola(peticion: PeticionCola): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.put(peticion)
    request.onsuccess = () => {
      resolve()
      notificarCola()
    }
    request.onerror = () => reject(request.error)
  })
}

// Obtener todas las peticiones pendientes
export async function obtenerCola(): Promise<PeticionCola[]> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Eliminar una petición de la cola
export async function eliminarDeCola(id: string): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.delete(id)
    request.onsuccess = () => {
      resolve()
      notificarCola()
    }
    request.onerror = () => reject(request.error)
  })
}

// Actualizar reintentos
export async function actualizarReintentos(id: string, reintentos: number): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.get(id)
    request.onsuccess = () => {
      const peticion = request.result
      if (peticion) {
        peticion.reintentos = reintentos
        const updateRequest = store.put(peticion)
        updateRequest.onsuccess = () => resolve()
        updateRequest.onerror = () => reject(updateRequest.error)
      } else {
        resolve()
      }
    }
    request.onerror = () => reject(request.error)
  })
}

// Verificar si estamos online
export function estaOnline(): boolean {
  return navigator.onLine
}

// Usaremos el contexto de Toast desde React
// Esta función será llamada desde componentes que tienen acceso al contexto
export let mostrarToastGlobal: ((mensaje: string, tipo: 'exito' | 'error' | 'info') => void) | null = null

export function inicializarToast(cb: (mensaje: string, tipo: 'exito' | 'error' | 'info') => void) {
  mostrarToastGlobal = cb
}

function mostrarToast(mensaje: string, tipo: 'exito' | 'error' | 'info' = 'info') {
  if (mostrarToastGlobal) {
    mostrarToastGlobal(mensaje, tipo)
  }
}

// Resultado de una escritura
export type ResultadoEscritura<T> =
  | { ok: true; data: T }
  | { ok: false; error: { mensaje: string; codigo: string }; status: number }

// Función principal para ejecutar una escritura con soporte offline
// NO lanza excepción en 4xx/5xx: devuelve { ok: false, error, status }
// Solo lanza en errores de red (para que vayan a la cola offline)
export async function ejecutarEscritura<T>(
  fn: () => Promise<T>,
  opciones: {
    metodo: 'POST' | 'PATCH' | 'DELETE'
    ruta: string
    cuerpo: unknown
    claveIdempotencia: string
    onExito?: (resultado: T) => void
    onError?: (error: { mensaje: string; codigo: string }) => void
  }
): Promise<ResultadoEscritura<T>> {
  try {
    const resultado = await fn()
    mostrarToast('Guardado correctamente', 'exito')
    opciones.onExito?.(resultado)
    return { ok: true, data: resultado }
  } catch (error) {
    // Si es error de red (HttpError con status 0 o network error)
    const esErrorRed = error instanceof HttpError && error.status === 0
    const esErrorFetch = error instanceof TypeError && error.message.includes('fetch')
    
    if (esErrorRed || esErrorFetch) {
      // Sin conexión: guardar en cola
      const peticion: PeticionCola = {
        id: crypto.randomUUID(),
        metodo: opciones.metodo,
        ruta: opciones.ruta,
        cuerpo: opciones.cuerpo,
        claveIdempotencia: opciones.claveIdempotencia,
        timestamp: Date.now(),
        reintentos: 0,
      }
      await guardarEnCola(peticion)
      mostrarToast('Sin conexión. Se guardó y se enviará cuando vuelva la red.', 'info')
      opciones.onError?.({ mensaje: 'Sin conexión', codigo: 'red' })
      return { ok: false, error: { mensaje: 'Sin conexión. Se enviará cuando vuelva la red.', codigo: 'red' }, status: 0 }
    }
    // Errores 4xx/5xx del servidor: NO lanzamos, devolvemos objeto con error
    if (error instanceof HttpError) {
      return { ok: false, error: { mensaje: error.message, codigo: error.codigo }, status: error.status }
    }
    // Error desconocido
    return { ok: false, error: { mensaje: 'Error inesperado', codigo: 'desconocido' }, status: -1 }
  }
}

// Mutex para evitar procesar la cola en paralelo
let procesandoCola = false

// Procesar la cola cuando vuelve la conexión. Con soloId, procesa
// únicamente ese pendiente (botón "Enviar" de la pantalla de pendientes).
export async function procesarCola(soloId?: string): Promise<void> {
  if (!estaOnline() || procesandoCola) return

  procesandoCola = true
  try {
    const cola = await obtenerCola()
    const porProcesar = soloId ? cola.filter((p) => p.id === soloId) : cola
    for (const peticion of porProcesar) {
      try {
        // Reenviar con la misma Idempotency-Key: el backend devuelve el
        // resultado original si ya la conoció, así no se duplica.
        await reenviarPendiente(
          peticion.metodo,
          peticion.ruta,
          peticion.cuerpo,
          peticion.claveIdempotencia,
        )
        await eliminarDeCola(peticion.id)
        mostrarToast(`Pendiente enviado: ${etiquetaPendiente(peticion.ruta)}`, 'exito')
      } catch (ex) {
        if (ex instanceof HttpError) {
          if (ex.status === 0) {
            // Error de red al reintentar: queda en cola para la próxima.
            await actualizarReintentos(peticion.id, peticion.reintentos + 1)
          } else if (ex.status === 401) {
            // Sesión vencida: queda en cola; se reenvía al volver a entrar.
            await actualizarReintentos(peticion.id, peticion.reintentos + 1)
            mostrarToast('Sesión vencida. Vuelve a entrar para reenviar los pendientes.', 'error')
          } else if (ex.status >= 500) {
            // Error del servidor: reintentar más tarde.
            await actualizarReintentos(peticion.id, peticion.reintentos + 1)
          } else {
            // 409 (sin stock, sin saldo) y otros 4xx: error de negocio.
            // NO se elimina de la cola: el usuario revisa y decide.
            mostrarToast(
              `${etiquetaPendiente(peticion.ruta)} pendiente: ${ex.message}`,
              'error',
            )
          }
        } else {
          await actualizarReintentos(peticion.id, peticion.reintentos + 1)
        }
      }
    }
  } finally {
    procesandoCola = false
    notificarCola()
  }
}

// Escuchar eventos de conexión
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    procesarCola()
  })
  
  // Procesar al cargar la app por si hubo peticiones pendientes
  window.addEventListener('load', () => {
    setTimeout(() => procesarCola(), 1000)
  })
}
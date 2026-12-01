import { HttpError } from './api'

// Tipos para la cola offline
interface PeticionCola {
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

// Guardar una petición en la cola
export async function guardarEnCola(peticion: PeticionCola): Promise<void> {
  const db = await abrirDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.put(peticion)
    request.onsuccess = () => resolve()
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
    request.onsuccess = () => resolve()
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

// Procesar la cola cuando vuelve la conexión
export async function procesarCola(): Promise<void> {
  if (!estaOnline() || procesandoCola) return
  
  procesandoCola = true
  try {
    const cola = await obtenerCola()
    for (const peticion of cola) {
      try {
        // Reenviar la petición con la misma Idempotency-Key
        const respuesta = await fetch(peticion.ruta, {
          method: peticion.metodo,
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': peticion.claveIdempotencia,
          },
          body: JSON.stringify(peticion.cuerpo),
          credentials: 'include',
          cache: 'no-store',
        })
        
        if (respuesta.ok) {
          // Éxito real: eliminar de la cola
          await eliminarDeCola(peticion.id)
          mostrarToast('Pendiente enviado: ' + peticion.ruta, 'exito')
        } else if (respuesta.status === 409) {
          // 409 = conflicto real (sin stock, saldo, etc.), NO es idempotencia
          // El backend devuelve 200 en idempotencia, 409 es error de negocio
          // NO eliminamos de la cola, mostramos error, el usuario decide reintentar
          const datos = await respuesta.json().catch(() => ({}))
          mostrarToast(`Error: ${datos.mensaje || 'Conflicto'}`, 'error')
          // Dejamos en cola para que el usuario pueda ver qué falló y reintentar manualmente
        } else if (respuesta.status === 401) {
          // 401 = sesión vencida: NO eliminamos, marcamos para reintentar al loguear
          await actualizarReintentos(peticion.id, peticion.reintentos + 1)
          mostrarToast('Sesión vencida. Inicia sesión para reenviar pendientes.', 'error')
        } else if (respuesta.status >= 500) {
          // Error de servidor: reintentar luego
          await actualizarReintentos(peticion.id, peticion.reintentos + 1)
        } else {
          // Otros 4xx: error de validación, no reintentar automáticamente
          // NO eliminamos, mostramos error para que el usuario lo vea
          const datos = await respuesta.json().catch(() => ({}))
          mostrarToast(`Error: ${datos.mensaje || 'Datos inválidos'}`, 'error')
        }
      } catch {
        // Error de red al reintentar: dejar en cola para la próxima vez
        await actualizarReintentos(peticion.id, peticion.reintentos + 1)
      }
    }
  } finally {
    procesandoCola = false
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
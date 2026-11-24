import { useCallback, useState } from 'react'
import { HttpError } from './api'
import { mostrarToastGlobal } from './offlineQueue'

interface UseApiOptions<T> {
  /** Función a ejecutar (devuelve una promesa) */
  fn: () => Promise<T>
  /** Mapeo de códigos de error a mensajes amigables */
  mensajesError?: Record<string, string>
  /** Si true, reintenta automáticamente en errores 5xx (hasta 2 veces) */
  retryOn5xx?: boolean
  /** Callback al éxito */
  onExito?: (resultado: T) => void
  /** Callback al error (después de mostrar toast) */
  onError?: (error: Error) => void
}

interface UseApiResult<T> {
  /** Función para ejecutar la petición */
  ejecutar: () => Promise<T | null>
  /** Estado de carga */
  cargando: boolean
  /** Error si falló */
  error: Error | null
  /** Resetear el estado */
  reset: () => void
}

const MENSAJES_POR_DEFECTO: Record<string, string> = {
  validacion: 'Revisa los datos enviados.',
  no_encontrado: 'No se encontró lo que buscas.',
  conflicto: 'Ya existe un registro con esos datos.',
  saldo: 'No hay saldo suficiente.',
  estado: 'La operación no es posible en el estado actual.',
  401: 'Tu sesión expiró. Vuelve a entrar.',
  403: 'No tienes permiso para esto.',
  404: 'No encontrado.',
  422: 'Los datos no son válidos.',
  500: 'Error del servidor. Intenta de nuevo.',
  503: 'El servicio no está disponible. Intenta más tarde.',
}

function obtenerMensaje(error: Error, mensajesPersonalizados: Record<string, string>): string {
  if (error instanceof HttpError) {
    // Primero buscar por código del servidor
    if (error.codigo && mensajesPersonalizados[error.codigo]) {
      return mensajesPersonalizados[error.codigo]
    }
    if (error.codigo && MENSAJES_POR_DEFECTO[error.codigo]) {
      return MENSAJES_POR_DEFECTO[error.codigo]
    }
    // Luego por status HTTP
    const statusKey = String(error.status)
    if (mensajesPersonalizados[statusKey]) {
      return mensajesPersonalizados[statusKey]
    }
    if (MENSAJES_POR_DEFECTO[statusKey]) {
      return MENSAJES_POR_DEFECTO[statusKey]
    }
    // Fallback al mensaje del servidor
    return error.message
  }
  // Errores de red / TypeError
  return 'No hay conexión con el servidor. Revisa la red e intenta de nuevo.'
}

export function useApi<T>(opciones: UseApiOptions<T>): UseApiResult<T> {
  const { fn, mensajesError = {}, retryOn5xx = true, onExito, onError } = opciones
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const ejecutar = useCallback(async (): Promise<T | null> => {
    setCargando(true)
    setError(null)
    let reintentos = 0
    const maxReintentos = retryOn5xx ? 2 : 0

    while (true) {
      try {
        const resultado = await fn()
        onExito?.(resultado)
        setCargando(false)
        return resultado
      } catch (ex) {
        const err = ex instanceof Error ? ex : new Error(String(ex))
        
        // Reintentar en 5xx si está habilitado
        if (
          retryOn5xx &&
          err instanceof HttpError &&
          err.status >= 500 &&
          reintentos < maxReintentos
        ) {
          reintentos++
          // Esperar con backoff exponencial: 500ms, 1000ms
          await new Promise((r) => setTimeout(r, 500 * reintentos))
          continue
        }

        // No reintentar más: mostrar toast y callback de error
        const mensaje = obtenerMensaje(err, mensajesError)
        if (mostrarToastGlobal) {
          mostrarToastGlobal(mensaje, 'error')
        }
        onError?.(err)
        setError(err)
        setCargando(false)
        return null
      }
    }
  }, [fn, mensajesError, retryOn5xx, onExito, onError])

  const reset = useCallback(() => {
    setError(null)
    setCargando(false)
  }, [])

  return { ejecutar, cargando, error, reset }
}

// Hook simplificado para peticiones que no necesitan retry ni callbacks complejos
export function useApiSimple<T>(fn: () => Promise<T>) {
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [datos, setDatos] = useState<T | null>(null)

  const ejecutar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const resultado = await fn()
      setDatos(resultado)
      if (mostrarToastGlobal) {
        mostrarToastGlobal('Guardado correctamente', 'exito')
      }
      setCargando(false)
      return resultado
    } catch (ex) {
      const err = ex instanceof Error ? ex : new Error(String(ex))
      const mensaje = obtenerMensaje(err, {})
      if (mostrarToastGlobal) {
        mostrarToastGlobal(mensaje, 'error')
      }
      setError(err)
      setCargando(false)
      return null
    }
  }, [fn])

  const reset = useCallback(() => {
    setError(null)
    setCargando(false)
    setDatos(null)
  }, [])

  return { ejecutar, cargando, error, datos, reset }
}
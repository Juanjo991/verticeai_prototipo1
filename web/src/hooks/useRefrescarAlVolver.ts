import { useEffect, useRef } from 'react'

export function useRefrescarAlVolver(
  recargar: () => void,
  minimoMs = 15000,
) {
  const callback = useRef(recargar)
  const ultimo = useRef(0)

  useEffect(() => {
    callback.current = recargar
  }, [recargar])

  useEffect(() => {
    ultimo.current = Date.now()
  }, [])

  useEffect(() => {
    function alVolver() {
      if (document.visibilityState !== 'visible') return
      const ahora = Date.now()
      if (ahora - ultimo.current < minimoMs) return
      ultimo.current = ahora
      callback.current()
    }

    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('focus', alVolver)
    return () => {
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('focus', alVolver)
    }
  }, [minimoMs])
}

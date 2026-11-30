import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

// El service worker puede tardar en reemplazar la versión anterior. En vez de
// recargar sola (y perder un formulario), la app avisa y deja decidir.
export function Actualizacion() {
  const [oculto, setOculto] = useState(false)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh || oculto) return null

  return (
    <div className="actualizacion fila" role="status">
      <p className="text-sm font-semibold">Versión nueva</p>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => void updateServiceWorker(true)}
          aria-label="Recargar con la versión nueva de Vértice"
        >
          Recargar
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOculto(true)}
        >
          Después
        </button>
      </div>
    </div>
  )
}

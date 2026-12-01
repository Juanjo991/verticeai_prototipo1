import { useCallback, useEffect, useState } from 'react'
import {
  eliminarDeCola,
  estaOnline,
  etiquetaPendiente,
  obtenerCola,
  procesarCola,
  suscribirCola,
  type PeticionCola,
} from '../offlineQueue'
import { Icono } from '../components/Icono'

function horaPendiente(timestamp: number): string {
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

// Las operaciones que se guardaron sin conexión y todavía no llegan al
// servidor. Se pueden reenviar una a una o todas, y descartar con cuidado.
export function ColaPendientes() {
  const [items, setItems] = useState<PeticionCola[]>([])
  const [confirmarId, setConfirmarId] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [online, setOnline] = useState(estaOnline())

  const recargar = useCallback(() => {
    obtenerCola()
      .then(setItems)
      .catch(() => setItems([]))
  }, [])

  useEffect(() => {
    recargar()
    return suscribirCola(() => recargar())
  }, [recargar])

  useEffect(() => {
    const alConectar = () => setOnline(true)
    const alDesconectar = () => setOnline(false)
    window.addEventListener('online', alConectar)
    window.addEventListener('offline', alDesconectar)
    return () => {
      window.removeEventListener('online', alConectar)
      window.removeEventListener('offline', alDesconectar)
    }
  }, [])

  async function enviar(id?: string) {
    setEnviando(true)
    await procesarCola(id)
    setEnviando(false)
    recargar()
  }

  async function descartar(id: string) {
    if (confirmarId !== id) {
      setConfirmarId(id)
      return
    }
    setConfirmarId(null)
    await eliminarDeCola(id)
    recargar()
  }

  return (
    <div className="aparece">
      <header className="fila">
        <h1 className="text-h2">Pendientes</h1>
        <Icono nombre="nube" tamano={24} className="text-[var(--ink-faint)]" />
      </header>
      <p className="text-small mt-2 max-w-[40ch] text-[var(--ink-muted)]">
        Operaciones que se guardaron sin conexión. Se envían solas cuando
        vuelve la red; acá puedes reenviarlas o descartarlas.
      </p>

      {!online && (
        <p className="aviso mt-3" role="alert">
          Sin conexión ahora: se enviarán cuando vuelva la red.
        </p>
      )}

      {items.length === 0 ? (
        <div className="empty-state mt-8">
          <Icono nombre="nube" tamano={48} className="empty-state-icon" />
          <h2 className="empty-state-title">Nada pendiente</h2>
          <p className="empty-state-message">
            Todo lo que registraste ya llegó al servidor.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <article key={item.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-h3">{etiquetaPendiente(item.ruta)}</h2>
                  <p className="text-micro text-[var(--ink-muted)]">
                    {horaPendiente(item.timestamp)}
                    {item.reintentos > 0
                      ? ` · ${item.reintentos} ${item.reintentos === 1 ? 'intento' : 'intentos'}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  disabled={enviando || !online}
                  onClick={() => void enviar(item.id)}
                >
                  Enviar
                </button>
              </div>
              <button
                type="button"
                className={`btn btn-sm mt-3 w-full ${
                  confirmarId === item.id ? 'btn-destructive' : 'btn-ghost'
                }`}
                onClick={() => void descartar(item.id)}
              >
                {confirmarId === item.id
                  ? 'Tocar de nuevo para descartar'
                  : 'Descartar'}
              </button>
            </article>
          ))}

          <button
            type="button"
            className="btn btn-md btn-primary w-full"
            disabled={enviando || !online}
            onClick={() => void enviar()}
          >
            {enviando ? 'Enviando…' : `Enviar todo (${items.length})`}
          </button>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { api, HttpError } from '../api'

export function Entrar({
  onEntrar,
  aviso,
}: {
  onEntrar: (hoy: string) => void
  aviso?: string
}) {
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    if (!clave.trim()) {
      setError('Escribe tu clave.')
      return
    }
    setEnviando(true)
    setError('')
    try {
      const r = await api.entrar(clave)
      onEntrar(r.hoy)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No se pudo entrar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="tapa tapa-sin-nav flex flex-col justify-center">
      <div className="aparece">
        <div className="mb-8 flex items-center gap-3">
          <span
            className="grid h-11 w-11 place-items-center border border-[var(--tinta)] text-xl font-bold"
            aria-hidden="true"
          >
            V
          </span>
          <div>
            <p className="etiqueta">Vértice</p>
            <p className="text-sm text-[var(--tinta-suave)]">Tu negocio y tu bolsillo</p>
          </div>
        </div>

        <h1 className="titulo max-w-[9ch] text-[3.6rem]">
          Todo en orden, sin cuaderno.
        </h1>
        <p className="mt-4 max-w-[34ch] text-[var(--tinta-suave)]">
          Ventas, stock, deudas y la plata que tienes disponible. Todo en un solo lugar.
        </p>

        {aviso && (
          <p className="aviso mt-4 text-sm" role="status">
            {aviso}
          </p>
        )}

        <form onSubmit={enviar} className="mt-10">
          <input
            type="text"
            autoComplete="username"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            defaultValue="vertice"
          />
          <label htmlFor="clave" className="etiqueta mb-2 block">
            Clave
          </label>
          <input
            id="clave"
            type="password"
            className="input"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            autoComplete="current-password"
            autoFocus
            placeholder="Tu clave de Vértice"
          />
          {error && (
            <p className="aviso mt-3 text-sm" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn btn-primary btn-lg mt-4 w-full"
            disabled={enviando}
          >
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <p className="mt-8 border-t border-[var(--linea)] pt-4 text-xs text-[var(--tinta-suave)]">
          Acceso privado por Tailscale. Si no eres tú, cierra esta pestaña.
        </p>
      </div>
    </main>
  )
}
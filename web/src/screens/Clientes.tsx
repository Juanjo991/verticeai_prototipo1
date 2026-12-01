import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp, fechaCorta } from '../formato'
import type { Cliente } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

export function Clientes() {
  const [items, setItems] = useState<Cliente[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [alias, setAlias] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [cargando, setCargando] = useState(true)
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [total, setTotal] = useState(0)
  const [claveAlta, setClaveAlta] = useState<string | null>(null)

  async function cargar(
    q = '',
    paginaNueva = 1,
    acumular = false,
  ) {
    setCargando(true)
    try {
      const r = await api.clientes(q, paginaNueva)
      setItems((antes) => {
        if (!acumular) return r.items
        const vistos = new Set(antes.map((c) => c.persona_id))
        return [
          ...antes,
          ...r.items.filter((c) => !vistos.has(c.persona_id)),
        ]
      })
      setPagina(r.pagina)
      setPaginas(r.paginas)
      setTotal(r.total)
      setError('')
    } catch (ex) {
      setError(
        ex instanceof HttpError ? ex.message : 'No pude cargar los clientes.',
      )
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      void cargar(busqueda.trim(), 1)
    }, 150)
    return () => window.clearTimeout(t)
  }, [busqueda])

  useRefrescarAlVolver(() => {
    void cargar(busqueda.trim(), 1)
  })

  async function crear(evento: React.FormEvent) {
    evento.preventDefault()
    if (!alias.trim()) return
    setError('')
    setOk('')
    const clave = claveAlta ?? crypto.randomUUID()
    setClaveAlta(clave)

    const aliasNuevo = alias.trim()

    await ejecutarEscritura<{ ok: boolean; creada?: boolean }>(
      () => api.crearCliente(aliasNuevo, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/clientes',
        cuerpo: { alias: aliasNuevo },
        claveIdempotencia: clave,
        onExito: (r) => {
          setAlias('')
          setClaveAlta(null)
          const mensaje = r.creada !== false ? 'Cliente guardado.' : 'Ese cliente ya existía.'
          setOk(mensaje)
          void cargar(busqueda.trim(), 1)
        },
        onError: (ex) => {
          setError(ex instanceof HttpError ? ex.message : 'No se pudo crear.')
        },
      }
    )
  }

  if (error && items.length === 0 && !cargando) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => void cargar(busqueda.trim(), 1)}
      />
    )
  }

  return (
    <div className="aparece">
      <header>
        <p className="etiqueta">Gente</p>
        <h1 className="text-h2 mt-1">Clientes</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {total} {total === 1 ? 'cliente' : 'clientes'}. Los que te compran,
          lo que deben y cuándo fue la última vez.
        </p>
      </header>

      <form
        className="mt-5"
        onSubmit={(evento) => {
          evento.preventDefault()
          void cargar(busqueda.trim(), 1)
        }}
      >
        <input
          className="input"
          type="search"
          aria-label="Buscar cliente por alias o contacto"
          placeholder="Buscar por alias o contacto"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </form>

      <form className="mt-3 flex gap-2" onSubmit={crear}>
        <input
          className="input"
          placeholder="Alias del cliente nuevo"
          value={alias}
          onChange={(e) => {
            setAlias(e.target.value)
            setClaveAlta(null)
          }}
        />
        <button className="btn btn-primary btn-sm" type="submit">
          Agregar
        </button>
      </form>

      {error && <p className="aviso mt-3 text-sm">{error}</p>}
      {ok && <p className="mt-3 text-sm text-[var(--signal)]">{ok}</p>}

      {cargando && items.length === 0 ? (
        <p className="etiqueta mt-6">Cargando clientes…</p>
      ) : items.length === 0 ? (
        <p className="vacio mt-6">No hay clientes con ese nombre.</p>
      ) : (
        <>
          <div className="mt-6 space-y-2">
            {items.map((c) => (
              <Link
                key={c.persona_id}
                to={`/clientes/${c.persona_id}`}
                className="dato-card block"
                aria-label={`Abrir la ficha de ${c.alias}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{c.alias}</p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      {c.compras} {c.compras === 1 ? 'compra' : 'compras'}
                      {c.ultima_compra
                        ? `, última ${fechaCorta(c.ultima_compra)}`
                        : ', sin compras'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num text-sm">{clp(c.deuda_clp)}</p>
                    <p
                      className={`text-xs ${
                        c.deuda_clp > 0
                          ? 'text-[var(--destructive)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {c.deuda_clp > 0 ? 'debe' : 'al día'}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>
                    Ticket promedio{' '}
                    <span className="num">{clp(c.ticket_promedio)}</span>
                  </span>
                  <span className="font-semibold text-[var(--ink)]">
                    Ver ficha
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {pagina < paginas && (
            <button
              className="btn btn-md btn-outline mt-4 w-full"
              onClick={() => void cargar(busqueda.trim(), pagina + 1, true)}
              disabled={cargando}
            >
              {cargando ? 'Cargando…' : 'Ver más clientes'}
            </button>
          )}
        </>
      )}

      <p className="mt-6 text-xs text-[var(--ink-muted)]">
        El alta rápida solo pide el alias. Origen y contacto se completan después.
      </p>
    </div>
  )
}
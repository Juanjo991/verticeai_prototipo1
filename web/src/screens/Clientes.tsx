import { useEffect, useState } from 'react'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp } from '../formato'
import type { Cliente } from '../types'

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
    void cargar()
  }, [])

  useRefrescarAlVolver(() => {
    void cargar(busqueda.trim(), 1)
  })

  async function buscar(evento: React.FormEvent) {
    evento.preventDefault()
    await cargar(busqueda.trim(), 1)
  }

  async function crear(evento: React.FormEvent) {
    evento.preventDefault()
    if (!alias.trim()) return
    setError('')
    setOk('')
    const clave = claveAlta ?? crypto.randomUUID()
    setClaveAlta(clave)

    let creada = true
    try {
      const r = await api.crearCliente(alias.trim(), clave)
      creada = r.creada !== false
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No se pudo crear.')
      return
    }

    setAlias('')
    setClaveAlta(null)
    const mensaje = creada ? 'Cliente guardado.' : 'Ese cliente ya existía.'
    setOk(mensaje)
    await cargar(busqueda.trim(), 1)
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
        <h1 className="titulo mt-1 text-3xl">Clientes.</h1>
        <p className="mt-1 text-sm text-[var(--tinta-suave)]">
          {total} {total === 1 ? 'cliente' : 'clientes'} · los que te compran,
          lo que deben y cuándo fue la última vez.
        </p>
      </header>

      <form className="mt-5 flex gap-2" onSubmit={buscar}>
        <input
          className="campo"
          placeholder="Buscar por alias o contacto"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <button className="boton px-4" type="submit">
          Buscar
        </button>
      </form>

      <form className="mt-3 flex gap-2" onSubmit={crear}>
        <input
          className="campo"
          placeholder="Alias del cliente nuevo"
          value={alias}
          onChange={(e) => {
            setAlias(e.target.value)
            setClaveAlta(null)
          }}
        />
        <button className="boton px-4" type="submit">
          Agregar
        </button>
      </form>

      {error && <p className="aviso mt-3 text-sm">{error}</p>}
      {ok && <p className="mt-3 text-sm text-[var(--verde)]">{ok}</p>}

      {cargando && items.length === 0 ? (
        <p className="etiqueta mt-6">Cargando clientes…</p>
      ) : items.length === 0 ? (
        <p className="vacio mt-6">No hay clientes con ese nombre.</p>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-[var(--linea)] border-y border-[var(--linea)]">
            {items.map((c) => (
              <li key={c.persona_id} className="py-3">
                <div className="fila">
                  <div>
                    <p className="font-semibold">{c.alias}</p>
                    <p className="text-xs text-[var(--tinta-suave)]">
                      {c.compras} {c.compras === 1 ? 'compra' : 'compras'} ·{' '}
                      {c.contacto || 'sin contacto'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-sm">{clp(c.deuda_clp)}</p>
                    <p className="text-xs text-[var(--tinta-suave)]">
                      {c.deuda_clp > 0 ? 'debe' : 'al día'}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {pagina < paginas && (
            <button
              className="boton mt-4 w-full"
              onClick={() => void cargar(busqueda.trim(), pagina + 1, true)}
              disabled={cargando}
            >
              {cargando ? 'Cargando…' : 'Ver más clientes'}
            </button>
          )}
        </>
      )}

      <p className="mt-6 text-xs text-[var(--tinta-suave)]">
        El alta rápida solo pide el alias. Origen y contacto se completan después.
      </p>
    </div>
  )
}
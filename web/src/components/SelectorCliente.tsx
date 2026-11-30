import { useEffect, useRef, useState, useCallback } from 'react'
import { api, HttpError } from '../api'
import type { Cliente } from '../types'
import { Icono } from './Icono'

export function SelectorCliente({
  seleccionado,
  aliasSeleccionado,
  onElegir,
  permitirAnonimo = true,
  onCrearCliente,
}: {
  seleccionado: number | null
  aliasSeleccionado?: string | null
  onElegir: (cliente: Cliente | null) => void
  permitirAnonimo?: boolean
  onCrearCliente?: (alias: string) => Promise<Cliente | null>
}) {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [visibles, setVisibles] = useState(8)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [expandido, setExpandido] = useState(false)
  const secuencia = useRef(0)
  const montado = useRef(true)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  const anunciar = useCallback((mensaje: string) => {
    const anuncio = document.createElement('div')
    anuncio.setAttribute('role', 'status')
    anuncio.setAttribute('aria-live', 'polite')
    anuncio.className = 'sr-only'
    anuncio.textContent = mensaje
    document.body.appendChild(anuncio)
    setTimeout(() => document.body.removeChild(anuncio), 1000)
  }, [])

  async function cargar(
    q: string,
    paginaNueva: number,
    acumular: boolean,
  ) {
    const solicitud = ++secuencia.current
    setCargando(true)
    try {
      const r = await api.clientes(q, paginaNueva)
      if (!montado.current || solicitud !== secuencia.current) return
      setClientes((antes) => {
        if (!acumular) return r.items
        const vistos = new Set(antes.map((c) => c.persona_id))
        return [
          ...antes,
          ...r.items.filter((c) => !vistos.has(c.persona_id)),
        ]
      })
      setPagina(r.pagina)
      setPaginas(r.paginas)
      if (!acumular) setVisibles(8)
      else setVisibles(999)
      setError('')
      anunciar(`${r.items.length} clientes encontrados`)
    } catch (ex) {
      if (!montado.current || solicitud !== secuencia.current) return
      setError(
        ex instanceof HttpError ? ex.message : 'No pude cargar los clientes.',
      )
    } finally {
      if (solicitud === secuencia.current) setCargando(false)
    }
  }

  useEffect(() => {
    const retraso = busqueda.trim() ? 120 : 0
    const t = window.setTimeout(() => {
      void cargar(busqueda.trim(), 1, false)
    }, retraso)
    return () => window.clearTimeout(t)
  }, [busqueda])

  useEffect(() => {
    if (expandido && inputRef.current) {
      inputRef.current.focus()
    }
  }, [expandido])

  const nombre = seleccionado === null
    ? (permitirAnonimo ? 'Anónimo' : 'Sin cliente')
    : (clientes.find((c) => c.persona_id === seleccionado)?.alias
      ?? aliasSeleccionado
      ?? 'Cliente')

  const mostrados = clientes.slice(0, visibles)

  function manejarElegir(cliente: Cliente | null) {
    onElegir(cliente)
    setExpandido(false)
    anunciar(cliente === null ? 'Cliente: Anónimo' : `Cliente: ${cliente.alias}`)
  }

  return (
    <div className="mt-5">
      <div className="fila">
        <p className="etiqueta">Cliente</p>
        <span className="text-sm font-semibold">{nombre}</span>
      </div>

      {error && (
        <div className="aviso mt-2 text-sm">
          <p>{error}</p>
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={() => void cargar(busqueda.trim(), 1, false)}
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-2" role="listbox" aria-label="Clientes rápidos" ref={listRef}>
        {permitirAnonimo && (
          <button
            type="button"
            role="option"
            aria-selected={seleccionado === null}
            className={`chip ${seleccionado === null ? 'chip-activo' : ''}`}
            onClick={() => manejarElegir(null)}
          >
            Anónimo
          </button>
        )}
        {mostrados.map((c) => (
          <button
            type="button"
            role="option"
            aria-selected={seleccionado === c.persona_id}
            key={c.persona_id}
            className={`chip ${seleccionado === c.persona_id ? 'chip-activo' : ''}`}
            onClick={() => manejarElegir(c)}
          >
            {c.alias}
          </button>
        ))}
      </div>

      {visibles < clientes.length && (
        <button
          type="button"
          className="mt-2 text-sm font-semibold underline underline-offset-4"
          onClick={() => setVisibles(clientes.length)}
        >
          Ver más resultados
        </button>
      )}
      {visibles >= clientes.length && pagina < paginas && (
        <button
          type="button"
          className="mt-2 text-sm font-semibold underline underline-offset-4"
          onClick={() => void cargar(busqueda.trim(), pagina + 1, true)}
          disabled={cargando}
        >
          {cargando ? 'Buscando…' : 'Ver más clientes'}
        </button>
      )}

      <label htmlFor="buscar-cliente" className="sr-only">
        Buscar cliente
      </label>
      <div className="relative mt-2">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tinta-suave)]">
          <Icono nombre="buscar" tamano={18} />
        </span>
        <input
          ref={inputRef}
          id="buscar-cliente"
          className="input input-with-icon"
          placeholder={cargando ? 'Buscando clientes…' : 'Buscar cliente'}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onFocus={() => setExpandido(true)}
          aria-expanded={expandido}
          aria-controls="buscar-cliente-resultados"
          aria-describedby={cargando ? 'buscar-cliente-estado' : undefined}
        />
        {cargando && (
          <span id="buscar-cliente-estado" className="sr-only" aria-live="polite">
            Buscando clientes…
          </span>
        )}
      </div>
      {onCrearCliente && busqueda.trim() && (
        <button
          type="button"
          className="btn btn-sm mt-2 w-full"
          onClick={async () => {
            const nuevo = await onCrearCliente(busqueda.trim())
            if (nuevo) {
              setBusqueda('')
              setExpandido(false)
            }
          }}
          disabled={cargando}
        >
          + Crear cliente "{busqueda.trim()}"
        </button>
      )}
    </div>
  )
}

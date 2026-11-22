import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import type { Cliente } from '../types'
import { Icono } from './Icono'

export function SelectorCliente({
  seleccionado,
  aliasSeleccionado,
  onElegir,
  permitirAnonimo = true,
}: {
  seleccionado: number | null
  aliasSeleccionado?: string | null
  onElegir: (cliente: Cliente | null) => void
  permitirAnonimo?: boolean
}) {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  function cargar() {
    setCargando(true)
    api
      .clientes()
      .then((r) => {
        setClientes(r.items)
        setError('')
      })
      .catch(() => setError('No pude cargar los clientes.'))
      .finally(() => setCargando(false))
  }

  useEffect(() => {
    cargar()
  }, [])

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return clientes.slice(0, 8)
    return clientes
      .filter((c) => c.alias.toLowerCase().includes(texto))
      .slice(0, 8)
  }, [clientes, busqueda])

  const nombre = seleccionado === null
    ? (permitirAnonimo ? 'Anónimo' : 'Sin cliente')
    : (clientes.find((c) => c.persona_id === seleccionado)?.alias
      ?? aliasSeleccionado
      ?? 'Cliente')

  return (
    <div className="mt-5">
      <div className="fila">
        <p className="etiqueta">Cliente</p>
        <span className="text-sm font-semibold">{nombre}</span>
      </div>

      {error && (
        <div className="aviso mt-2 text-sm">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={cargar}>
            Reintentar
          </button>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        {permitirAnonimo && (
          <button
            type="button"
            className={`chip ${seleccionado === null ? 'chip-activo' : ''}`}
            onClick={() => onElegir(null)}
          >
            Anónimo
          </button>
        )}
        {filtrados.map((c) => (
          <button
            type="button"
            key={c.persona_id}
            className={`chip ${seleccionado === c.persona_id ? 'chip-activo' : ''}`}
            onClick={() => onElegir(c)}
          >
            {c.alias}
          </button>
        ))}
      </div>

      <label htmlFor="buscar-cliente" className="sr-only">
        Buscar cliente
      </label>
      <div className="relative mt-2">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tinta-suave)]">
          <Icono nombre="buscar" tamano={18} />
        </span>
        <input
          id="buscar-cliente"
          className="campo campo-con-icono"
          placeholder={cargando ? 'Cargando clientes…' : 'Buscar cliente'}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          disabled={cargando}
        />
      </div>
    </div>
  )
}

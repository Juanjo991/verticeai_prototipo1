import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { fechaCorta, nombreTipo, valorMovimiento } from '../formato'
import type { Movimiento } from '../types'

export function Movimientos() {
  const [items, setItems] = useState<Movimiento[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  async function cargar(paginaNueva: number, acumular = false) {
    setCargando(true)
    try {
      const r = await api.movimientos(paginaNueva)
      setItems((antes) => (acumular ? [...antes, ...r.items] : r.items))
      setPagina(r.pagina)
      setPaginas(r.paginas)
      setTotal(r.total)
      setError('')
    } catch (ex) {
      setError(
        ex instanceof HttpError
          ? ex.message
          : 'No pude cargar los movimientos.',
      )
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    void cargar(1)
  }, [])

  useRefrescarAlVolver(() => {
    void cargar(1)
  })

  if (error && items.length === 0 && !cargando) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => void cargar(1)}
      />
    )
  }

  return (
    <div className="aparece">
      <header>
        <p className="etiqueta">Historial</p>
        <h1 className="text-h2 mt-1">Movimientos</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {total} {total === 1 ? 'movimiento' : 'movimientos'} anotados.
          Toca uno para verlo o anularlo.
        </p>
      </header>

      {error && <p className="aviso mt-4">{error}</p>}

      <ul className="mt-6 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {items.map((m) => (
          <li key={`${m.tipo}-${m.id}`}>
            <Link
              to={`/movimientos/${m.tipo}/${m.id}`}
              className="fila w-full py-3 text-left"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {nombreTipo(m.tipo)} · {m.detalle || '—'}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {fechaCorta(m.fecha)}
                  {m.cuenta ? ` · ${m.cuenta}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-right">
                <div>
                  <p className="num text-sm">{valorMovimiento(m)}</p>
                  {m.anulado ? <p className="text-xs text-[var(--destructive)]">anulado</p> : null}
                </div>
                <Icono
                  nombre="flecha"
                  tamano={16}
                  className="text-[var(--ink-muted)]"
                />
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {items.length === 0 && !cargando && (
        <p className="vacio mt-6">Todavía no hay movimientos.</p>
      )}

      {pagina < paginas && (
        <button
          className="btn btn-md btn-outline mt-4 w-full"
          onClick={() => void cargar(pagina + 1, true)}
          disabled={cargando}
        >
          {cargando ? 'Cargando…' : 'Ver más'}
        </button>
      )}

      <p className="mt-6 text-xs text-[var(--ink-muted)]">
        Para corregir algo, se anula con motivo y se registra de nuevo. Nada se borra.
      </p>
    </div>
  )
}
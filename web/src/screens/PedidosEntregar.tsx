import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { BotonVolver } from '../navegacion'
import { clp, fechaCorta, gramos, textoEntrega } from '../formato'
import type { Pedido } from '../types'

export function PedidosEntregar() {
  const [items, setItems] = useState<Pedido[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  async function cargar() {
    setCargando(true)
    try {
      const r = await api.pedidosEntregar()
      setItems(r.items)
      setError('')
    } catch (ex) {
      setError(
        ex instanceof HttpError ? ex.message : 'No pude cargar los pedidos.',
      )
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    void cargar()
  }, [])

  useRefrescarAlVolver(() => {
    void cargar()
  })

  if (error && items.length === 0 && !cargando) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => void cargar()}
      />
    )
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Pedidos por entregar</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Pedidos para hoy</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Confírmalos como venta cuando los entregues, o descártalos si ya no se
        van a entregar.
      </p>

      {error && (
        <div className="aviso mt-4 text-sm">
          <p>{error}</p>
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={() => void cargar()}
          >
            Reintentar
          </button>
        </div>
      )}

      {cargando && items.length === 0 ? (
        <p className="etiqueta mt-6">Cargando pedidos…</p>
      ) : items.length === 0 ? (
        <div className="vacio mt-6">
          <p>No hay pedidos para entregar hoy.</p>
          <Link to="/pedidos" className="mt-2 inline-block font-semibold underline">
            Ver todos los pedidos
          </Link>
        </div>
      ) : (
        <>
          <p className="etiqueta mt-6">
            {items.length} {items.length === 1 ? 'pedido' : 'pedidos'} para hoy
          </p>
          {items.map((p) => {
            const entrega = textoEntrega(p.fecha_entrega)
            const color = p.atrasado
              ? 'text-[var(--oxido)]'
              : entrega === 'Para hoy'
                ? 'text-[var(--tabaco)]'
                : 'text-[var(--tinta-suave)]'
            return (
              <Link
                key={p.id}
                to={`/pedidos/${p.id}`}
                className="tarjeta mt-3 block p-4 transition active:translate-y-px"
              >
                <div className="fila items-start">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {p.alias || 'Sin cliente'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--tinta-suave)]">
                      {gramos(p.gramos)} · entrega {fechaCorta(p.fecha_entrega)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num">{clp(p.monto_clp)}</p>
                    <p className={`mt-1 text-xs font-semibold ${color}`}>
                      {entrega}
                    </p>
                  </div>
                </div>
              </Link>
            )
          })}
        </>
      )}
    </div>
  )
}
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp, fechaCorta, gramos, textoEntrega } from '../formato'
import type { Pedido } from '../types'

export function Pedidos() {
  const [items, setItems] = useState<Pedido[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  async function cargar(paginaNueva: number, acumular = false) {
    setCargando(true)
    try {
      const r = await api.pedidos(paginaNueva)
      setItems((antes) => (acumular ? [...antes, ...r.items] : r.items))
      setPagina(r.pagina)
      setPaginas(r.paginas)
      setTotal(r.total)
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
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="boton flex items-center gap-2 px-3">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
        <p className="etiqueta">Pedidos</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Pedidos abiertos.</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Lo que te encargaron y todavía no entregas. Un pedido no mueve stock
        hasta que lo confirmas.
      </p>

      <Link
        to="/pedidos/nuevo"
        className="boton boton-verde mt-5 flex w-full items-center justify-center gap-2"
      >
        <Icono nombre="mas" tamano={18} />
        Nuevo pedido
      </Link>

      {error && (
        <div className="aviso mt-4 text-sm">
          <p>{error}</p>
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={() => void cargar(1)}
          >
            Reintentar
          </button>
        </div>
      )}

      {cargando && items.length === 0 ? (
        <p className="etiqueta mt-6">Cargando pedidos…</p>
      ) : items.length === 0 ? (
        <div className="vacio mt-6">
          <p>No hay pedidos abiertos.</p>
          <Link to="/pedidos/nuevo" className="mt-2 inline-block font-semibold underline">
            Crear el primero
          </Link>
        </div>
      ) : (
        <>
          <p className="etiqueta mt-6">
            {total} {total === 1 ? 'pedido abierto' : 'pedidos abiertos'}
          </p>
          {items.map((p) => {
            const entrega = textoEntrega(p.fecha_entrega)
            const color = p.fecha_entrega === null
              ? 'text-[var(--tinta-suave)]'
              : p.atrasado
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

      {pagina < paginas && (
        <button
          className="boton mt-4 w-full"
          onClick={() => void cargar(pagina + 1, true)}
          disabled={cargando}
        >
          {cargando ? 'Cargando…' : 'Ver más'}
        </button>
      )}
    </div>
  )
}

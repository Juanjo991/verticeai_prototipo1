import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp, fechaLarga, fechaCorta, gramos, nombreTipo, valorMovimiento } from '../formato'
import type { Movimiento, Panel } from '../types'

const NOMBRES_CUENTA: Record<string, string> = {
  empresa: 'Empresa',
  bolsillo: 'Bolsillo',
  ahorro: 'Ahorro',
}

export function Inicio({ onSalir }: { onSalir: () => void }) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [error, setError] = useState('')

  const cargar = useCallback((silencioso = false, hayPanel = false) => {
    Promise.all([api.panel(), api.movimientos(1)])
      .then(([p, m]) => {
        setPanel(p)
        setMovimientos(m.items.slice(0, 5))
        setError('')
      })
      .catch((ex) => {
        if (ex instanceof HttpError && ex.status === 401) return
        if (silencioso && hayPanel) return
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar el panel. Revisa la conexión.',
        )
      })
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(() => {
    cargar(true, panel !== null)
  })

  if (error) {
    return (
      <div className="py-10">
        <p className="aviso">{error}</p>
        <button className="boton mt-4" onClick={() => cargar()}>
          Reintentar
        </button>
      </div>
    )
  }

  if (!panel) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando…</p>
      </div>
    )
  }

  const cuentasNegativas = Object.entries(panel.saldos).filter(
    ([, saldo]) => saldo < 0,
  )

  return (
    <div className="aparece">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="etiqueta">Hola {panel.duenio_nombre || ''}</p>
          <h1 className="titulo text-3xl">Tu plata, hoy.</h1>
          <p className="mt-1 text-sm text-[var(--tinta-suave)]">{fechaLarga(panel.hoy)}</p>
        </div>
        <button className="boton px-3 text-xs" onClick={onSalir}>
          Salir
        </button>
      </header>

      <section className="tarjeta mt-6 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="etiqueta">Total en tu poder</p>
            <p className="num mt-1 text-[2.7rem] leading-none">{clp(panel.plata.total)}</p>
          </div>
          <span className="punto mt-3" aria-hidden="true" />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--linea)] pt-4">
          <div>
            <p className="etiqueta">Empresa</p>
            <p className="num mt-1 text-sm">{clp(panel.saldos.empresa)}</p>
          </div>
          <div>
            <p className="etiqueta">Bolsillo</p>
            <p className="num mt-1 text-sm">{clp(panel.saldos.bolsillo)}</p>
          </div>
          <div>
            <p className="etiqueta">Ahorro</p>
            <p className="num mt-1 text-sm">{clp(panel.saldos.ahorro)}</p>
          </div>
        </div>
      </section>

      {panel.apertura.estado === 'pendiente' && (
        <Link
          to="/apertura"
          className="tarjeta mt-3 flex items-center justify-between p-4"
        >
          <span>
            <span className="etiqueta">
              {panel.apertura.puede_vender
                ? 'Apertura pendiente'
                : 'Falta stock y costo'}
            </span>
            <span className="mt-1 block text-sm text-[var(--tinta-suave)]">
              {panel.apertura.puede_vender
                ? 'Completa bolsillo y ahorro cuando puedas. Vender ya está disponible.'
                : 'Para vender, carga el stock y lo que pagaste por él.'}
            </span>
          </span>
          <Icono nombre="flecha" tamano={20} />
        </Link>
      )}

      {cuentasNegativas.length > 0 && (
        <p className="aviso mt-3 text-sm" role="status">
          Hay una cuenta en negativo:{' '}
          {cuentasNegativas
            .map(
              ([cuenta, saldo]) =>
                `${NOMBRES_CUENTA[cuenta] ?? cuenta} ${clp(saldo)}`,
            )
            .join(' · ')}
          . Revisa Movimientos o registra la plata que falta.
        </p>
      )}

      <section className="mt-3 grid grid-cols-3 gap-2">
        <div className="tarjeta p-3">
          <p className="etiqueta">Ventas hoy</p>
          <p className="num mt-1 text-lg">{panel.ventas_hoy.ventas}</p>
        </div>
        <div className="tarjeta p-3">
          <p className="etiqueta">Hoy entró</p>
          <p className="num mt-1 text-lg">{clp(panel.pagos_hoy.monto)}</p>
        </div>
        <Link to="/cobrar" className="tarjeta block p-3">
          <p className="etiqueta">Te deben</p>
          <p className="num mt-1 text-sm">{clp(panel.deuda_total_clp)}</p>
        </Link>
      </section>

      <Link to="/vender" className="boton boton-verde mt-4 flex w-full items-center justify-between px-5 text-lg">
        <span>Vender</span>
        <Icono nombre="flecha" tamano={22} />
      </Link>

      <section className="mt-5 grid grid-cols-2 gap-2">
        <Link to="/registrar" className="boton boton-tabaco flex items-center justify-center gap-2">
          <Icono nombre="mas" tamano={18} />
          Registrar
        </Link>
        <Link to="/movimientos" className="boton flex items-center gap-2">
          <Icono nombre="reloj" tamano={18} />
          Historial
        </Link>
        <Link to="/cuentas" className="boton flex items-center gap-2">
          <Icono nombre="billetera" tamano={18} />
          Mover
        </Link>
        <Link to="/clientes" className="boton flex items-center gap-2">
          <Icono nombre="gente" tamano={18} />
          Clientes
        </Link>
      </section>

      {(panel.pedidos_hoy > 0 || panel.pedidos_pendientes > 0) && (
        <Link
          to="/pedidos"
          className="tarjeta mt-5 flex items-center justify-between p-4"
        >
          <span>
            <span className="etiqueta">Pendientes</span>
            <span className="mt-1 block text-sm">
              {panel.pedidos_hoy} para hoy · {panel.pedidos_pendientes} pedidos abiertos
            </span>
          </span>
          <Icono nombre="flecha" tamano={20} />
        </Link>
      )}

      <section className="mt-6">
        <div className="fila mb-2">
          <h2 className="titulo text-xl">Lo último</h2>
          <Link to="/movimientos" className="text-sm font-semibold underline underline-offset-4">
            Ver todo
          </Link>
        </div>
        {movimientos.length === 0 ? (
          <p className="vacio">Todavía no hay movimientos.</p>
        ) : (
          <ul className="divide-y divide-[var(--linea)] border-y border-[var(--linea)]">
            {movimientos.map((m) => (
              <li key={`${m.tipo}-${m.id}`} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {nombreTipo(m.tipo)} · {m.detalle || '—'}
                  </p>
                  <p className="text-xs text-[var(--tinta-suave)]">{fechaCorta(m.fecha)}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm">{valorMovimiento(m)}</p>
                  {m.anulado ? <p className="text-xs text-[var(--oxido)]">anulado</p> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="mt-8 border-t border-[var(--linea)] pt-3 text-xs text-[var(--tinta-suave)]">
        Stock {gramos(panel.stock.gramos)} · {clp(panel.stock.capital_clp)} en mercadería
      </footer>
    </div>
  )
}
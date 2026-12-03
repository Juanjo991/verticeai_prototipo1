import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { EsqueletoHome } from '../components/Esqueleto'
import { Icono } from '../components/Icono'
import { Monto } from '../components/Monto'
import { estadoVolver } from '../navegacion'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp, fechaLarga, gramos, textoDiasStock } from '../formato'
import type { Panel } from '../types'

const CUENTAS = [
  {
    codigo: 'empresa',
    nombre: 'Negocio',
    emoji: '🍀',
    sub: 'caja del negocio',
  },
  {
    codigo: 'bolsillo',
    nombre: 'Bolsillo',
    emoji: '👛',
    sub: 'gastos personales',
  },
  {
    codigo: 'ahorro',
    nombre: 'Ahorro',
    emoji: '🐷',
    sub: 'guardado',
  },
] as const

const NOMBRES_CUENTA: Record<string, string> = {
  empresa: 'Negocio',
  bolsillo: 'Bolsillo',
  ahorro: 'Ahorro',
}

const ACCIONES = [
  { ruta: '/cobrar', nombre: 'Cobrar', icono: 'plata' },
  { ruta: '/gasto', nombre: 'Costo', icono: 'gasto' },
  { ruta: '/comprar', nombre: 'Comprar', icono: 'compra' },
  { ruta: '/pedidos/nuevo', nombre: 'Pedido', icono: 'pedido' },
] as const

export function Inicio() {
  const [panel, setPanel] = useState<Panel | null>(
    () => cacheLeer<Panel>('/panel'),
  )
  const [error, setError] = useState('')

  const cargar = useCallback((silencioso = false, hayPanel = false) => {
    api
      .panel()
      .then((p) => {
        setPanel(p)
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

  if (error && !panel) {
    return <EstadoError mensaje={error} onReintentar={() => cargar()} />
  }

  if (!panel) {
    return <EsqueletoHome />
  }

  const total =
    panel.saldos.empresa + panel.saldos.bolsillo + panel.saldos.ahorro
  const cuentasNegativas = Object.entries(panel.saldos).filter(
    ([, saldo]) => saldo < 0,
  )

  return (
    <>
      <div className="aparece pb-44">
      <header>
        <p className="etiqueta">{fechaLarga(panel.hoy)}</p>
        <h1 className="text-h2 mt-1">{panel.nombre_negocio || 'Hoy'}</h1>
      </header>

      <section className="canto mt-4 p-4" aria-label="Total en tus carteras">
        <p className="etiqueta">Total en tus carteras</p>
        <Monto
          valor={total}
          cifra
          className={total < 0 ? 'negativo mt-1' : 'mt-1'}
        />
        <p className="mt-1 text-micro tinta-suave">Plata disponible hoy</p>
      </section>

      <nav className="acciones-inicio mt-3" aria-label="Acciones">
        {ACCIONES.map((a) => (
          <Link
            key={a.ruta}
            to={a.ruta}
            state={estadoVolver('/', 'Inicio')}
            className="accion"
          >
            <Icono nombre={a.icono} tamano={26} />
            <span>{a.nombre}</span>
          </Link>
        ))}
      </nav>

      <section className="card mt-3 overflow-hidden" aria-label="Carteras">
        {CUENTAS.map((cuenta) => {
          const saldo = panel.saldos[cuenta.codigo]
          return (
            <Link
              key={cuenta.codigo}
              to={`/billeteras/${cuenta.codigo}`}
              className="fila-cartera"
              data-tipo={cuenta.codigo}
            >
              <span
                className="marca-cuenta"
                data-tipo={cuenta.codigo}
                aria-hidden="true"
              >
                {cuenta.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {cuenta.nombre}
                </span>
                <span className="block text-micro tinta-suave">
                  {cuenta.sub}
                </span>
              </span>
              <span className={saldo < 0 ? 'negativo' : ''}>
                <Monto valor={saldo} className="text-mono text-right" />
              </span>
              <Icono
                nombre="flecha"
                tamano={18}
                className="shrink-0 tinta-tenue"
              />
            </Link>
          )
        })}
      </section>

      <section className="cinta-hoy mt-5" aria-label="Hoy">
        <div>
          <p className="etiqueta">Vendido</p>
          <Monto valor={panel.ventas_hoy.monto} className="mt-1 block text-mono-sm" />
          <p className="mt-1 text-micro tinta-suave">
            {panel.ventas_hoy.ventas}{' '}
            {panel.ventas_hoy.ventas === 1 ? 'venta' : 'ventas'}
          </p>
        </div>
        <div>
          <p className="etiqueta">Cobrado</p>
          <Monto valor={panel.pagos_hoy.monto} className="mt-1 block text-mono-sm" />
          <p className="mt-1 text-micro tinta-suave">
            {panel.pagos_hoy.pagos}{' '}
            {panel.pagos_hoy.pagos === 1 ? 'pago' : 'pagos'}
          </p>
        </div>
        <div>
          <p className="etiqueta">Gramos</p>
          <p className="num text-mono-sm mt-1">
            {gramos(panel.ventas_hoy.gramos)}
          </p>
          <p className="mt-1 text-micro tinta-suave">vendidos hoy</p>
        </div>
      </section>

      <div className="mt-2 flex justify-end">
        <Link
          to="/movimientos"
          className="text-sm font-semibold underline"
        >
          Ver movimientos
        </Link>
      </div>

      <section className="mt-6" aria-label="Pendientes">
        <hr className="regla-doble mb-2" />
        <Link to="/cobrar" className="fila-dato">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Te deben</span>
            <span className="block text-micro tinta-suave">
              {panel.clientes_con_deuda === 0
                ? 'Sin deudas'
                : `${panel.clientes_con_deuda} ${
                    panel.clientes_con_deuda === 1 ? 'cliente' : 'clientes'
                  }`}
              {panel.por_cobrar_pedidos_clp > 0
                ? ` · de pedidos ${clp(panel.por_cobrar_pedidos_clp)}`
                : ''}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className={panel.deuda_total_clp > 0 ? 'deuda' : ''}>
              <Monto valor={panel.deuda_total_clp} className="text-mono" />
            </span>
            <Icono nombre="flecha" tamano={18} />
          </span>
        </Link>

        <Link to="/pedidos/entregar" className="fila-dato">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              Pedidos por entregar
            </span>
            <span className="block text-micro tinta-suave">
              {panel.pedidos_hoy > 0
                ? `${panel.pedidos_hoy} para hoy`
                : 'Sin entregas para hoy'}
              {panel.pedidos_pendientes_clp > 0
                ? ` · ${clp(panel.pedidos_pendientes_clp)}`
                : ''}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="num text-mono">{panel.pedidos_pendientes}</span>
            <Icono nombre="flecha" tamano={18} />
          </span>
        </Link>

        <Link to="/billeteras/empresa" className="fila-dato">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Stock</span>
            <span
              className={`block text-micro ${
                panel.alerta_stock?.bajo
                  ? 'font-semibold deuda'
                  : 'tinta-suave'
              }`}
            >
              {panel.alerta_stock?.bajo
                ? 'Bajo el mínimo'
                : textoDiasStock(panel.dias_stock ?? null)}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="num text-mono">{gramos(panel.stock.gramos)}</span>
            <Icono nombre="flecha" tamano={18} />
          </span>
        </Link>

        <Link to="/clientes" className="fila-dato">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Clientes</span>
            <span className="block text-micro tinta-suave">
              Fichas, compras y deudas
            </span>
          </span>
          <Icono nombre="flecha" tamano={18} />
        </Link>
      </section>

      {cuentasNegativas.length > 0 && (
        <p className="aviso mt-4 text-sm" role="status">
          Hay una cuenta en negativo:{' '}
          {cuentasNegativas
            .map(
              ([cuenta, saldo]) =>
                `${NOMBRES_CUENTA[cuenta] ?? cuenta} ${clp(saldo)}`,
            )
            .join(', ')}
          . Revisa Movimientos o registra la plata que falta.
        </p>
      )}

      {panel.apertura?.estado === 'pendiente' && (
        <Link
          to="/apertura"
          className="fila-dato mt-2"
        >
          <span className="text-sm">
            {panel.apertura.puede_vender
              ? 'Apertura pendiente: completa bolsillo y ahorro cuando puedas.'
              : 'Falta stock y costo para vender.'}
          </span>
          <Icono nombre="flecha" tamano={18} />
        </Link>
      )}

      </div>
      <div className="barra-accion barra-doble">
        <Link to="/vender" className="btn btn-primary btn-lg">
          Vender
        </Link>
        <Link
          to="/consumo"
          state={estadoVolver('/', 'Inicio')}
          className="btn btn-outline btn-lg"
        >
          Consumo
        </Link>
      </div>
    </>
  )
}

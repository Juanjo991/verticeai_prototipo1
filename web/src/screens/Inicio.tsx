import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { EsqueletoHome } from '../components/Esqueleto'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { leerInventario } from '../preferencias'
import {
  clp,
  clpCorto,
  fechaLarga,
  gramos,
  textoDiasStock,
} from '../formato'
import type { Panel } from '../types'

const NOMBRES_CUENTA: Record<string, string> = {
  empresa: 'Negocio',
  bolsillo: 'Bolsillo',
  ahorro: 'Ahorro',
}

const CLASES_PESTANA: Record<string, string> = {
  empresa: 'pestana-empresa',
  bolsillo: 'pestana-bolsillo',
  ahorro: 'pestana-ahorro',
}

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
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => cargar()}
      />
    )
  }

  if (!panel) {
    return <EsqueletoHome />
  }

  const total = panel.saldos.empresa + panel.saldos.bolsillo + panel.saldos.ahorro
  const inventario = leerInventario() === 'venta'
    ? panel.stock_venta_clp
    : panel.stock.capital_clp
  const cuentas = (['empresa', 'bolsillo', 'ahorro'] as const).map((codigo) => ({
    codigo,
    nombre: NOMBRES_CUENTA[codigo],
    saldo: panel.saldos[codigo],
    clase: CLASES_PESTANA[codigo],
  }))
  const cuentasNegativas = Object.entries(panel.saldos).filter(
    ([, saldo]) => saldo < 0,
  )

  return (
    <div className="aparece">
      <header>
        <h1 className="text-h2">Tu plata, hoy.</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {fechaLarga(panel.hoy)}
        </p>
      </header>

      <section className="mt-6">
        <div className="card-flat p-card rounded-xl border-l-4 border-[var(--signal)] bg-[var(--surface-raised)]">
          <p className="etiqueta text-[0.68rem] font-semibold tracking-wide uppercase text-[var(--signal)]">
            Total disponible
          </p>
          <p className="num mt-1 text-[2.8rem] leading-none sm:text-[3.5rem] font-bold">
            {clp(total)}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--ink-muted)]">
            <span>por cobrar {clp(panel.deuda_total_clp)}</span>
            <span>en inventario {clp(inventario)}</span>
          </p>
          {(panel.por_cobrar_pedidos_clp ?? 0) > 0 && (
            <p className="mt-1 text-xs text-[var(--signal)] font-medium">
              De pedidos: {clp(panel.por_cobrar_pedidos_clp)}
            </p>
          )}
        </div>
      </section>

      <section className="mt-3 grid grid-cols-2 gap-2" aria-label="Hoy">
        <div className="metrica">
          <p className="etiqueta">Vendido hoy</p>
          <p className="num mt-1 text-xl">{clp(panel.ventas_hoy.monto)}</p>
          <p className="mt-1 text-[0.68rem] text-[var(--ink-muted)]">
            {panel.ventas_hoy.ventas}{' '}
            {panel.ventas_hoy.ventas === 1 ? 'venta' : 'ventas'} ·{' '}
            {gramos(panel.ventas_hoy.gramos)}
          </p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Cobrado hoy</p>
          <p className="num mt-1 text-xl">{clp(panel.pagos_hoy.monto)}</p>
          <p className="mt-1 text-[0.68rem] text-[var(--ink-muted)]">
            {panel.pagos_hoy.pagos}{' '}
            {panel.pagos_hoy.pagos === 1 ? 'pago' : 'pagos'}
          </p>
        </div>
      </section>

      <section className="mt-6" aria-label="Billeteras">
        <div className="fila mb-3 items-center justify-between">
          <p className="etiqueta text-[0.75rem] font-bold tracking-wide uppercase text-[var(--ink)]">
            Tus carteras
          </p>
          <div className="fila gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--tab-negocio)' }} />
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--tab-bolsillo)' }} />
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--tab-ahorro)' }} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {cuentas.map((c) => (
            <Link
              key={c.codigo}
              to={`/billeteras/${c.codigo}`}
              className={`nav-tab ${c.clase} relative overflow-hidden`}
            >
              <div className="absolute inset-0 opacity-5" style={{ backgroundColor: `var(--${c.codigo === 'empresa' ? 'tab-negocio' : c.codigo === 'bolsillo' ? 'tab-bolsillo' : 'tab-ahorro'})` }} />
              <p className="etiqueta text-[0.62rem] relative z-10">{c.nombre}</p>
              <p className="num mt-1 truncate text-sm font-semibold relative z-10">
                {clpCorto(c.saldo)}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/cobrar" className="btn btn-primary btn-md w-full">
          Cobrar
        </Link>
        <Link to="/clientes" className="btn btn-ghost btn-md w-full">
          Clientes
        </Link>
      </div>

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
          className="fila-libro mt-4 flex items-center justify-between py-3 text-sm"
        >
          <span>
            {panel.apertura.puede_vender
              ? 'Apertura pendiente: completa bolsillo y ahorro cuando puedas.'
              : 'Falta stock y costo para vender.'}
          </span>
          <Icono nombre="flecha" tamano={18} />
        </Link>
      )}

      <section className="mt-6">
        <h2 className="text-h3">Resumen</h2>
        <div className="metrica-grid mt-3">
          <Link to="/cobrar" className="metrica block">
            <p className="etiqueta">Por cobrar</p>
            <p className="mt-1 text-sm font-semibold">
              {(panel.clientes_con_deuda ?? 0) === 0
                ? 'Sin deudas'
                : `${panel.clientes_con_deuda} ${
                    panel.clientes_con_deuda === 1 ? 'cliente' : 'clientes'
                  }`}
            </p>
            {(panel.por_cobrar_pedidos_clp ?? 0) > 0 && (
              <p className="mt-1 text-[0.68rem] text-[var(--ink-muted)]">
                De pedidos {clp(panel.por_cobrar_pedidos_clp)}
              </p>
            )}
          </Link>

          <Link to="/pedidos/entregar" className="metrica block">
            <p className="etiqueta">Pedidos por entregar</p>
            <p className="num mt-1 text-lg">
              {panel.pedidos_pendientes}
            </p>
            <p className="mt-1 text-[0.68rem] text-[var(--ink-muted)]">
              {clp(panel.pedidos_pendientes_clp ?? 0)}
              {(panel.pedidos_hoy ?? 0) > 0
                ? ` · ${panel.pedidos_hoy} para hoy`
                : ''}
            </p>
          </Link>

          <Link to="/billeteras/empresa" className="metrica block">
            <p className="etiqueta">Stock disponible</p>
            <p className="num mt-1 text-lg">{gramos(panel.stock.gramos)}</p>
            <p
              className={`mt-1 text-[0.68rem] ${
                panel.alerta_stock?.bajo
                  ? 'text-[var(--destructive)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              {panel.alerta_stock?.bajo
                ? 'Bajo el mínimo'
                : textoDiasStock(panel.dias_stock ?? null)}
            </p>
          </Link>

          <div className="metrica">
            <p className="etiqueta">Consumo propio</p>
            <p className="num mt-1 text-lg">
              {gramos(panel.consumo_propio_mes ?? 0)}
            </p>
            <p className="mt-1 text-[0.68rem] text-[var(--ink-muted)]">
              Este mes
            </p>
          </div>
        </div>
      </section>

      <div className="mt-6">
        <Link to="/vender" className="btn btn-primary btn-lg w-full">
          Vender
        </Link>
      </div>
    </div>
  )
}

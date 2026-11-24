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
        <p className="etiqueta">Hola {panel.duenio_nombre || ''}</p>
        <h1 className="titulo text-3xl">Tu plata, hoy.</h1>
        <p className="mt-1 text-sm text-[var(--tinta-suave)]">
          {fechaLarga(panel.hoy)}
        </p>
      </header>

      <section className="mt-6">
        <p className="etiqueta">Total disponible</p>
        <p className="num mt-1 text-[2.4rem] leading-none sm:text-[2.9rem]">
          {clp(total)}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--tinta-suave)]">
          <span>por cobrar {clp(panel.deuda_total_clp)}</span>
          <span>en inventario {clp(inventario)}</span>
        </p>
        {(panel.por_cobrar_pedidos_clp ?? 0) > 0 && (
          <p className="mt-1 text-xs text-[var(--tinta-suave)]">
            De pedidos: {clp(panel.por_cobrar_pedidos_clp)}
          </p>
        )}
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2" aria-label="Billeteras">
        {cuentas.map((c) => (
          <Link key={c.codigo} to={`/billeteras/${c.codigo}`} className={`pestana ${c.clase}`}>
            <p className="etiqueta text-[0.62rem]">{c.nombre}</p>
            <p className="num mt-1 truncate text-sm font-semibold">
              {clpCorto(c.saldo)}
            </p>
          </Link>
        ))}
      </section>

      <Link
        to="/vender"
        className="boton boton-verde mt-4 flex w-full items-center justify-center text-lg"
      >
        Vender
      </Link>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/cobrar" className="boton flex items-center justify-center text-sm">
          Cobrar
        </Link>
        <Link to="/clientes" className="boton flex items-center justify-center text-sm">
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
        <h2 className="titulo text-xl">Resumen</h2>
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
              <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
                De pedidos {clp(panel.por_cobrar_pedidos_clp)}
              </p>
            )}
          </Link>

          <Link to="/billeteras/empresa" className="metrica block">
            <p className="etiqueta">Pedidos por entregar</p>
            <p className="num mt-1 text-lg">
              {panel.pedidos_pendientes}
            </p>
            <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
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
                  ? 'text-[var(--oxido)]'
                  : 'text-[var(--tinta-suave)]'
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
            <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
              Este mes
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-6 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--linea)] pt-3 text-xs text-[var(--tinta-suave)]">
        <span>Vendido hoy {clp(panel.ventas_hoy.monto)}</span>
        <span>Cobrado hoy {clp(panel.pagos_hoy.monto)}</span>
      </footer>
    </div>
  )
}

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

const CUENTAS = {
  empresa: { nombre: 'Negocio', emoji: '🍀', sub: 'Caja del negocio' },
  bolsillo: { nombre: 'Bolsillo', icono: 'billetera', sub: 'Lo tuyo' },
  ahorro: { nombre: 'Ahorro', icono: 'boveda', sub: 'Guardado' },
} as const

// "2026-10-04" → "4/10": la deuda vieja se ve sin ocupar dos líneas.
function diaMes(iso: string) {
  return `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`
}

function inicial(alias: string) {
  return alias.trim().charAt(0).toUpperCase() || '?'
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
    return <EstadoError mensaje={error} onReintentar={() => cargar()} />
  }

  if (!panel) {
    return <EsqueletoHome />
  }

  const total =
    panel.saldos.empresa + panel.saldos.bolsillo + panel.saldos.ahorro
  const cuentasNegativas = (
    Object.keys(CUENTAS) as (keyof typeof CUENTAS)[]
  ).filter((c) => panel.saldos[c] < 0)
  const otrosDeudores = panel.clientes_con_deuda - panel.deudores.length

  return (
    <>
      <div className="aparece pb-44">
        <header>
          <p className="etiqueta">{fechaLarga(panel.hoy)}</p>
          <h1 className="text-h1 mt-1">{panel.nombre_negocio || 'Hoy'}</h1>
          <p className="mt-2 text-sm tinta-suave">
            Tienes{' '}
            <Monto
              valor={total}
              className={`text-mono-sm ${total < 0 ? 'negativo' : 'tinta'}`}
            />{' '}
            entre tus tres carteras.
          </p>
        </header>

        <Link
          to="/billeteras/empresa"
          className="cartera cartera-grande mt-5"
          data-cuenta="empresa"
        >
          <span className="cartera-cabeza">
            <span className="cartera-emoji" aria-hidden="true">
              {CUENTAS.empresa.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="cartera-nombre">{CUENTAS.empresa.nombre}</span>
              <span className="block text-micro tinta-suave">
                {CUENTAS.empresa.sub}
              </span>
            </span>
            <Icono nombre="flecha" tamano={20} className="tinta-suave" />
          </span>
          <span className={panel.saldos.empresa < 0 ? 'negativo' : ''}>
            <Monto valor={panel.saldos.empresa} cifra className="mt-4 block" />
          </span>
          <span className="cartera-pie">
            Hoy vendiste {clp(panel.ventas_hoy.monto)} ·{' '}
            {gramos(panel.ventas_hoy.gramos)}
          </span>
        </Link>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {(['bolsillo', 'ahorro'] as const).map((codigo) => {
            const cuenta = CUENTAS[codigo]
            const saldo = panel.saldos[codigo]
            return (
              <Link
                key={codigo}
                to={`/billeteras/${codigo}`}
                className="cartera"
                data-cuenta={codigo}
              >
                <span className="cartera-emoji" aria-hidden="true">
                  <Icono nombre={cuenta.icono} tamano={24} />
                </span>
                <span className="cartera-nombre mt-3">{cuenta.nombre}</span>
                <span className={saldo < 0 ? 'negativo' : ''}>
                  <Monto valor={saldo} className="mt-1 block text-mono-lg" />
                </span>
                <span className="text-micro tinta-suave">{cuenta.sub}</span>
              </Link>
            )
          })}
        </div>

        {cuentasNegativas.length > 0 && (
          <p className="aviso mt-3 text-sm" role="status">
            {cuentasNegativas.map((c) => CUENTAS[c].nombre).join(' y ')}{' '}
            {cuentasNegativas.length === 1 ? 'está' : 'están'} en negativo.
            Revisa Movimientos o anota la plata que falta.
          </p>
        )}

        {panel.apertura?.estado === 'pendiente' && (
          <Link to="/apertura" className="bloque-aviso mt-3">
            <span className="text-sm font-semibold">
              {panel.apertura.puede_vender
                ? 'Completa la apertura del Bolsillo y el Ahorro.'
                : 'Falta stock y costo para vender.'}
            </span>
            <Icono nombre="flecha" tamano={18} />
          </Link>
        )}

        <section className="mt-8" aria-labelledby="titulo-deben">
          <div className="fila items-baseline">
            <h2 id="titulo-deben" className="text-h3">
              Te deben
            </h2>
            <span className={panel.deuda_total_clp > 0 ? 'deuda' : 'tinta-suave'}>
              <Monto valor={panel.deuda_total_clp} className="text-mono" />
            </span>
          </div>
          {panel.deudores.length === 0 ? (
            <p className="vacio mt-3">Nadie te debe. Bien ahí.</p>
          ) : (
            <ul className="lista-bloque mt-3">
              {panel.deudores.map((d) => (
                <li key={d.persona_id}>
                  <Link
                    to={`/clientes/${d.persona_id}`}
                    state={estadoVolver('/', 'Inicio')}
                    className="fila-bloque"
                  >
                    <span className="avatar" aria-hidden="true">
                      {inicial(d.alias)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {d.alias}
                      </span>
                      <span className="block text-micro tinta-suave">
                        {d.ventas} {d.ventas === 1 ? 'compra' : 'compras'} ·
                        desde {diaMes(d.desde)}
                      </span>
                    </span>
                    <span className="deuda">
                      <Monto valor={d.deuda_clp} className="text-mono-sm" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {panel.clientes_con_deuda > 0 && (
            <Link
              to="/cobrar"
              state={estadoVolver('/', 'Inicio')}
              className="btn btn-outline btn-md mt-3 w-full"
            >
              {otrosDeudores > 0
                ? `Cobrar · ${otrosDeudores} ${otrosDeudores === 1 ? 'cliente' : 'clientes'} más`
                : 'Cobrar'}
            </Link>
          )}
        </section>

        {panel.pedidos_pendientes > 0 && (
          <Link
            to="/pedidos/entregar"
            state={estadoVolver('/', 'Inicio')}
            className="bloque-aviso mt-4"
          >
            <span className="min-w-0">
              <span className="block font-semibold">
                {panel.pedidos_hoy > 0
                  ? `${panel.pedidos_hoy} ${panel.pedidos_hoy === 1 ? 'pedido' : 'pedidos'} para hoy`
                  : `${panel.pedidos_pendientes} ${panel.pedidos_pendientes === 1 ? 'pedido' : 'pedidos'} por entregar`}
              </span>
              <span className="block text-micro tinta-suave">
                {clp(panel.pedidos_pendientes_clp)} comprometidos
              </span>
            </span>
            <Icono nombre="flecha" tamano={18} />
          </Link>
        )}

        <section className="mt-8" aria-labelledby="titulo-resumen">
          <div className="fila items-baseline">
            <h2 id="titulo-resumen" className="text-h3">
              Resumen
            </h2>
            <Link
              to="/movimientos"
              className="inline-flex min-h-11 items-center text-sm font-semibold tinta-suave"
            >
              Movimientos
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="metrica">
              <p className="etiqueta">Vendido hoy</p>
              <Monto
                valor={panel.ventas_hoy.monto}
                className="mt-1 block text-mono"
              />
              <p className="mt-1 text-micro tinta-suave">
                {panel.ventas_hoy.ventas}{' '}
                {panel.ventas_hoy.ventas === 1 ? 'venta' : 'ventas'}
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Cobrado hoy</p>
              <Monto
                valor={panel.pagos_hoy.monto}
                className="mt-1 block text-mono"
              />
              <p className="mt-1 text-micro tinta-suave">
                {panel.pagos_hoy.pagos}{' '}
                {panel.pagos_hoy.pagos === 1 ? 'pago' : 'pagos'}
              </p>
            </div>
            <Link
              to="/billeteras/empresa?ver=stock"
              className="metrica metrica-enlace"
            >
              <p className="etiqueta">Stock</p>
              <p className="num text-mono mt-1">{gramos(panel.stock.gramos)}</p>
              <p
                className={`mt-1 text-micro ${
                  panel.alerta_stock?.bajo ? 'deuda font-semibold' : 'tinta-suave'
                }`}
              >
                {panel.alerta_stock?.bajo
                  ? 'Bajo el mínimo'
                  : textoDiasStock(panel.dias_stock ?? null)}
              </p>
            </Link>
            <Link to="/consumo" className="metrica metrica-enlace">
              <p className="etiqueta">Fumaste este mes</p>
              <p className="num text-mono mt-1">
                {gramos(panel.consumo_propio_mes)}
              </p>
              <p className="mt-1 text-micro tinta-suave">Sale del stock</p>
            </Link>
          </div>
        </section>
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

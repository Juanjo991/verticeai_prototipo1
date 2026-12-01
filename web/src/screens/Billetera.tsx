import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Esqueleto } from '../components/Esqueleto'
import { GraficoBarras } from '../components/GraficoBarras'
import { GraficoNegocio } from '../components/GraficoNegocio'
import { Icono } from '../components/Icono'
import { BilleteraTabs } from '../components/BilleteraTabs'
import { ModalMover } from '../components/ModalMover'
import { ModalGastoPersonal } from '../components/ModalGastoPersonal'
import { ModalIngresoPersonal } from '../components/ModalIngresoPersonal'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { estadoVolver } from '../navegacion'
import {
  clp,
  fechaCorta,
  gramos,
  mesCorto,
  porcentaje,
  textoDiasStock,
} from '../formato'
import type { BilleteraResumen } from '../types'

const CUENTAS = ['empresa', 'bolsillo', 'ahorro'] as const

function nombreCategoria(categoria: string): string {
  if (!categoria) return 'Otro'
  return categoria.charAt(0).toUpperCase() + categoria.slice(1)
}

function Metrica({
  etiqueta,
  valor,
  detalle,
  accionable,
  onClick,
}: {
  etiqueta: string
  valor: string
  detalle?: string
  accionable?: boolean
  onClick?: () => void
}) {
  return (
    <div className={`metrica ${accionable ? 'metrica-accionable' : ''}`} onClick={onClick} role={accionable ? 'button' : undefined} tabIndex={accionable ? 0 : undefined} onKeyDown={accionable ? (e) => { if (e.key === 'Enter' || e.key === ' ') onClick?.() } : undefined}>
      <p className="etiqueta text-[0.66rem]">{etiqueta}</p>
      <p className="num mt-1 text-lg leading-tight">{valor}</p>
      {detalle && (
        <p className="mt-0.5 text-[0.68rem] text-[var(--ink-muted)]">
          {detalle}
        </p>
      )}
      {accionable && <Icono nombre="flecha" tamano={14} className="mt-2 text-[var(--ink-muted)]" />}
    </div>
  )
}

export function Billetera() {
  const { cuenta = '' } = useParams()
  const navigate = useNavigate()
  const valida = (CUENTAS as readonly string[]).includes(cuenta)
  const [datos, setDatos] = useState<BilleteraResumen | null>(() =>
    cacheLeer<BilleteraResumen>(`/cuentas/${cuenta}/resumen?meses=6`),
  )
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modalMoverAbierto, setModalMoverAbierto] = useState(false)
  const [modalMoverDireccion, setModalMoverDireccion] = useState<{ origen: string; destino: string } | null>(null)
  const [modalGastoAbierto, setModalGastoAbierto] = useState(false)
  const [modalIngresoAbierto, setModalIngresoAbierto] = useState(false)

  const abrirGasto = useCallback(() => setModalGastoAbierto(true), [])
  const abrirIngreso = useCallback(() => setModalIngresoAbierto(true), [])

  const abrirMoverPlata = useCallback((origen?: string, destino?: string) => {
    if (origen && destino) {
      setModalMoverDireccion({ origen, destino })
    } else {
      setModalMoverDireccion(null)
    }
    setModalMoverAbierto(true)
  }, [])

  const cargar = useCallback(() => {
    if (!valida) {
      setCargando(false)
      setError('Esa billetera no existe.')
      return
    }
    setCargando(true)
    setError('')
    api
      .billetera(cuenta)
      .then(setDatos)
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar la billetera.',
        )
      })
      .finally(() => setCargando(false))
  }, [cuenta, valida])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(cargar)

  const moverPlata = useCallback(async (
    origen: string,
    destino: string,
    monto: number,
    nota: string,
    motivo: string
  ) => {
    await api.transferir({
      desde: origen,
      hacia: destino,
      motivo,
      monto_clp: monto,
      nota,
    })
    cargar()
  }, [cargar])

  const guardarGastoPersonal = useCallback(async (datosGasto: {
    categoria: string
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }) => {
    await api.crearGastoPersonal(datosGasto)
    cargar()
  }, [cargar])

  const guardarIngresoPersonal = useCallback(async (datosIngreso: {
    tipo: string
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }) => {
    await api.crearIngreso(datosIngreso)
    cargar()
  }, [cargar])

  if (cargando && !datos) {
    return (
      <div className="py-8">
        <Esqueleto className="h-4 w-28" />
        <Esqueleto className="mt-4 h-12 w-2/3" />
        <Esqueleto className="mt-3 h-3 w-1/2" />
        <Esqueleto className="mt-6 h-28 w-full" />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Esqueleto className="h-11" />
          <Esqueleto className="h-11" />
        </div>
      </div>
    )
  }

  if (error || !datos) {
    return (
      <EstadoError
        mensaje={error || 'No encontré esa billetera.'}
        onReintentar={cargar}
      />
    )
  }

  const neto = datos.mes.neto_clp
  const empresa = datos.empresa
  const serieNegocio = empresa?.serie_negocio ?? []
  const actual = serieNegocio[serieNegocio.length - 1]
  const gastos = empresa?.gastos_categoria ?? []
  const maxGasto = Math.max(...gastos.map((g) => g.monto_clp), 1)
  const caja = empresa?.caja
  const salidasCaja = caja
    ? caja.compras + caja.gastos + caja.retiros + caja.ahorro
    : 0
  const origenNegocio = estadoVolver('/billeteras/empresa', 'Negocio')
  const stockMinimo = empresa?.stock_minimo_g ?? 0
  const stockGramos = empresa?.stock_gramos ?? 0
  const bajoMinimo = stockMinimo > 0 && stockGramos <= stockMinimo
  const escalaStock = Math.max(stockMinimo * 2, stockGramos, 1)
  const porcentajeStock = Math.round((100 * stockGramos) / escalaStock)
  const porcentajeMinimo = Math.round((100 * stockMinimo) / escalaStock)

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-md btn-outline">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
      </header>

      <div className="mt-6">
        <p className="etiqueta">
          {datos.cuenta === 'empresa' ? 'Caja del negocio' : 'Saldo'}
        </p>
        <h1 className="text-h2 mt-1">{datos.nombre}</h1>
        <p className="num mt-2 text-[2.4rem] leading-none">
          {clp(datos.saldo_clp)}
        </p>
        {datos.cuenta !== 'empresa' && (
          <p
            className={`mt-2 text-sm ${
              neto < 0 ? 'text-[var(--destructive)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            {neto === 0
              ? 'Sin cambios este mes.'
              : `${neto > 0 ? '+' : '−'}${clp(Math.abs(neto))} este mes, ` +
                `entradas ${clp(datos.mes.entradas_clp)}, ` +
                `salidas ${clp(datos.mes.salidas_clp)}`}
          </p>
        )}
      </div>

      <section className="mt-6">
        <div className="fila">
          <h2 className="etiqueta">Últimos 6 meses</h2>
          <span className="etiqueta">
            {datos.cuenta === 'empresa' ? 'Ventas y gramos' : 'Entradas y salidas'}
          </span>
        </div>
        {datos.cuenta === 'empresa' ? (
          <GraficoNegocio serie={serieNegocio} />
        ) : (
          <GraficoBarras serie={datos.serie} />
        )}
        {datos.cuenta === 'empresa' && actual && (
          <p className="mt-2 text-xs text-[var(--ink-muted)]">
            {mesCorto(actual.periodo)}:{' '}
            <span className="num">{clp(actual.monto)}</span> vendidos ·{' '}
            <span className="num">{clp(actual.ganancia)}</span> de ganancia ·{' '}
            {gramos(actual.gramos)}
          </p>
        )}
      </section>

      {datos.cuenta === 'empresa' && empresa && (
        <>
          <section className="mt-5">
            <h2 className="text-h3">Operar</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                to="/comprar"
                state={origenNegocio}
                className="btn btn-primary btn-sm flex items-center justify-center"
              >
                Comprar stock
              </Link>
              <Link
                to="/gasto"
                state={origenNegocio}
                className="btn btn-destructive btn-sm flex items-center justify-center"
              >
                Gasto
              </Link>
              <Link
                to="/ajuste"
                state={origenNegocio}
                className="btn btn-warning btn-sm flex items-center justify-center"
              >
                Ajuste de stock
              </Link>
              <Link
                to="/pedidos/nuevo"
                state={origenNegocio}
                className="btn btn-secondary btn-sm flex items-center justify-center gap-2"
              >
                <Icono nombre="mas" tamano={16} />
                Pedidos
              </Link>
              <button
                type="button"
                onClick={() => abrirMoverPlata('empresa', 'bolsillo')}
                className="btn btn-outline btn-sm flex items-center justify-center gap-2"
              >
                <Icono nombre="billetera" tamano={16} />
                Retirar ganancia
              </button>
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-h3">Este mes</h2>
            <div className="metrica-grid mt-3">
              <Metrica
                etiqueta="Ventas"
                valor={clp(empresa.ganancia.monto)}
                detalle={`${empresa.ganancia.ventas} ventas`}
                accionable
                onClick={() => navigate('/ventas/historial')}
              />
              <Metrica
                etiqueta="Ganancia"
                valor={clp(empresa.ganancia.ganancia)}
                detalle="Después de costo y gastos"
              />
              <Metrica
                etiqueta="Gastos y compras"
                valor={clp(
                  empresa.ganancia.gastos + (empresa.caja?.compras ?? 0),
                )}
                detalle={`Gastos ${clp(empresa.ganancia.gastos)} · Compras ${clp(empresa.caja?.compras ?? 0)}`}
              />
              <Metrica
                etiqueta="Margen"
                valor={`${porcentaje(actual?.margen_pct ?? 0)}%`}
                detalle="Ganancia sobre ventas"
              />
            </div>
          </section>

          {caja && (
            <section className="mt-5">
              <h2 className="text-h3">Flujo del mes</h2>
              <div className="flujo mt-2">
                <div>
                  <p className="etiqueta text-[0.62rem]">Entró</p>
                  <p className="num mt-1 text-[0.78rem]">
                    {clp(caja.entradas + caja.inversiones)}
                  </p>
                </div>
                <div>
                  <p className="etiqueta text-[0.62rem]">Salió</p>
                  <p className="num mt-1 text-[0.78rem]">
                    {clp(salidasCaja)}
                  </p>
                </div>
                <div>
                  <p className="etiqueta text-[0.62rem]">Neto</p>
                  <p className="num mt-1 text-[0.78rem]">{clp(caja.caja)}</p>
                </div>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Movimiento de la billetera, no el saldo.
              </p>
            </section>
          )}

          <section className="mt-6">
            <div className="dato-card">
              <div className="fila">
                <p className="etiqueta">Stock</p>
                <p className="num text-lg">{gramos(stockGramos)}</p>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {textoDiasStock(empresa.dias_stock)}
              </p>
              {stockMinimo > 0 ? (
                <>
                  <div className="progress-bar mt-3">
                    <span
                      className={`progress-fill ${
                        bajoMinimo
                          ? 'progress-fill-danger'
                          : 'progress-fill-primary'
                      }`}
                      style={{ width: `${porcentajeStock}%` }}
                    />
                    <i
                      className="progress-mark"
                      style={{ left: `${porcentajeMinimo}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      bajoMinimo
                        ? 'text-[var(--destructive)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {bajoMinimo ? 'Bajo el mínimo' : 'Sobre el mínimo'} de{' '}
                    {gramos(stockMinimo)}.
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Sin mínimo configurado.
                </p>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <p className="etiqueta text-[0.62rem]">A costo</p>
                  <p className="num mt-1 text-sm">
                    {clp(empresa.stock_costo_clp)}
                  </p>
                </div>
                <div>
                  <p className="etiqueta text-[0.62rem]">A venta</p>
                  <p className="num mt-1 text-sm">
                    {clp(empresa.stock_venta_clp)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link
                to="/cobrar"
                state={origenNegocio}
                className="dato-card"
              >
                <p className="etiqueta">Por cobrar</p>
                <p className="num mt-1 text-lg">
                  {clp(empresa.por_cobrar_clp)}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {empresa.clientes_con_deuda}{' '}
                  {empresa.clientes_con_deuda === 1
                    ? 'cliente'
                    : 'clientes'}
                </p>
                {(empresa.por_cobrar_pedidos_clp ?? 0) > 0 && (
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    De pedidos {clp(empresa.por_cobrar_pedidos_clp)}
                  </p>
                )}
              </Link>
              <Link
                to="/pedidos/entregar"
                state={origenNegocio}
                className="dato-card"
              >
                <p className="etiqueta">Pedidos</p>
                <p className="num mt-1 text-lg">
                  {empresa.pedidos_pendientes}
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {clp(empresa.pedidos_pendientes_clp ?? 0)} por entregar
                </p>
                {(empresa.pedidos_hoy ?? 0) > 0 && (
                  <p className="mt-1 text-xs font-semibold text-[var(--pending)]">
                    {empresa.pedidos_hoy} para hoy
                  </p>
                )}
              </Link>
            </div>
          </section>

          {gastos.length > 0 && (
            <section className="mt-6">
              <h2 className="text-h3">Gastos del mes</h2>
              <div className="mt-2">
                {gastos.map((g) => (
                  <div key={g.categoria} className="fila-libro py-3">
                    <div className="fila">
                      <span className="text-sm font-semibold">
                        {nombreCategoria(g.categoria)}
                      </span>
                      <span className="num text-sm">{clp(g.monto_clp)}</span>
                    </div>
                    <div className="progress-bar mt-1">
                      <span
                        className="progress-fill progress-fill-danger"
                        style={{
                          width: `${Math.max(
                            4,
                            Math.round((100 * g.monto_clp) / maxGasto),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {datos.cuenta === 'bolsillo' && (
        <BilleteraTabs
          datos={datos}
          onMoverPlata={abrirMoverPlata}
          onAbrirGasto={abrirGasto}
          onAbrirIngreso={abrirIngreso}
        />
      )}

      {datos.cuenta === 'ahorro' && (
        <section className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => abrirMoverPlata('bolsillo', 'ahorro')}
            className="btn btn-primary btn-sm flex items-center justify-center gap-2"
          >
            <Icono nombre="mas" tamano={16} />
            Ingresar ahorro
          </button>
          <button
            type="button"
            onClick={() => abrirMoverPlata('ahorro', 'bolsillo')}
            className="btn btn-outline btn-sm flex items-center justify-center gap-2"
          >
            <Icono nombre="billetera" tamano={16} />
            Sacar ahorro
          </button>
        </section>
      )}

      {datos.cuenta === 'ahorro' && datos.movimientos.length > 0 && (
        <section className="mt-6">
          <div className="fila mb-2">
            <h2 className="text-h3">Historial</h2>
            <Link
              to="/movimientos"
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-4"
            >
              Ver todo
            </Link>
          </div>
          <ul className="border-y border-[var(--border)]">
            {datos.movimientos.slice(0, 6).map((m) => (
              <li
                key={`${m.tipo}-${m.origen_id}`}
                className="fila-libro flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.detalle}</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {fechaCorta(m.fecha)}
                  </p>
                </div>
                <p
                  className={`num shrink-0 text-sm ${
                    m.signo > 0 ? 'text-[var(--positive)]' : 'text-[var(--destructive)]'
                  }`}
                >
                  {m.signo > 0 ? '+' : '−'}{clp(m.monto_clp)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {datos.cuenta === 'bolsillo' && (
        <section className="mt-6">
          <div className="fila mb-2">
            <h2 className="text-h3">Movimientos</h2>
            <Link
              to="/movimientos"
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-4"
            >
              Ver todo
            </Link>
          </div>
          {datos.movimientos.length === 0 ? (
            <p className="vacio">Todavía no hay movimientos en esta billetera.</p>
          ) : (
            <ul className="border-y border-[var(--border)]">
              {datos.movimientos.slice(0, 4).map((m) => (
                <li
                  key={`${m.tipo}-${m.origen_id}`}
                  className="fila-libro flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.detalle}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {fechaCorta(m.fecha)}
                    </p>
                  </div>
                  <p
                    className={`num shrink-0 text-sm ${
                      m.signo > 0 ? 'text-[var(--signal)]' : 'text-[var(--destructive)]'
                    }`}
                  >
                    {m.signo > 0 ? '+' : '−'}{clp(m.monto_clp)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ModalMover
        abierto={modalMoverAbierto}
        onCerrar={() => setModalMoverAbierto(false)}
        onConfirmar={moverPlata}
        cuentaOrigen={cuenta as 'empresa' | 'bolsillo' | 'ahorro'}
        saldoOrigen={datos.saldo_clp}
        direccion={modalMoverDireccion as { origen: 'empresa' | 'bolsillo' | 'ahorro'; destino: 'empresa' | 'bolsillo' | 'ahorro' } | undefined}
      />
      <ModalGastoPersonal
        abierto={modalGastoAbierto}
        onCerrar={() => setModalGastoAbierto(false)}
        onConfirmar={guardarGastoPersonal}
      />
      <ModalIngresoPersonal
        abierto={modalIngresoAbierto}
        onCerrar={() => setModalIngresoAbierto(false)}
        onConfirmar={guardarIngresoPersonal}
      />

    </div>
  )
}

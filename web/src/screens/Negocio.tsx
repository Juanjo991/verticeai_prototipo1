import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Esqueleto } from '../components/Esqueleto'
import { Icono } from '../components/Icono'
import { ModalMover } from '../components/ModalMover'
import { ListaMovimientos } from '../components/ListaMovimientos'
import { Monto } from '../components/Monto'
import { Pestanas } from '../components/Pestanas'
import { Reparto } from '../components/Reparto'
import { Seccion } from '../components/Seccion'
import { usePestana } from '../hooks/usePestana'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { estadoVolver } from '../navegacion'
import {
  clp,
  gramos,
  mesCorto,
  porcentaje,
  textoDiasStock,
} from '../formato'
import type { BilleteraResumen } from '../types'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

function mesLargo(periodo: string | undefined): string {
  if (!periodo) return 'Este mes'
  const [anio, mes] = periodo.split('-').map(Number)
  return `${MESES[mes - 1] ?? mesCorto(periodo)} ${anio}`
}

const PESTANAS = [
  { valor: 'resumen', nombre: 'Resumen' },
  { valor: 'movimientos', nombre: 'Movimientos' },
  { valor: 'stock', nombre: 'Stock' },
] as const

const DIRECCION_RETIRO: {
  origen: 'empresa'
  destino: 'bolsillo'
} = { origen: 'empresa', destino: 'bolsillo' }

const OPERAR = [
  {
    ruta: '/comprar',
    icono: 'compra' as const,
    titulo: 'Comprar',
    detalle: 'Entra tabaco',
  },
  {
    ruta: '/gasto',
    icono: 'gasto' as const,
    titulo: 'Costo',
    detalle: 'Envíos, arriendo',
  },
  {
    ruta: '/ajuste',
    icono: 'ajuste' as const,
    titulo: 'Ajuste',
    detalle: 'Merma, conteo',
  },
  {
    ruta: '/pedidos',
    icono: 'pedido' as const,
    titulo: 'Pedidos',
    detalle: 'Por entregar',
  },
]

export function Negocio() {
  const [datos, setDatos] = useState<BilleteraResumen | null>(() =>
    cacheLeer<BilleteraResumen>('/cuentas/empresa/resumen?meses=6'),
  )
  const [totalClientes, setTotalClientes] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [moverAbierto, setMoverAbierto] = useState(false)
  const pestana = usePestana(PESTANAS.map((p) => p.valor))

  const cargar = useCallback(() => {
    setCargando(true)
    setError('')
    Promise.allSettled([api.billetera('empresa'), api.clientes('', 1)])
      .then(([billetera, clientes]) => {
        if (billetera.status === 'fulfilled') {
          setDatos(billetera.value)
        } else {
          const ex = billetera.reason
          setError(
            ex instanceof HttpError
              ? ex.message
              : 'No pude cargar el Negocio. Revisa la conexión.',
          )
        }
        if (clientes.status === 'fulfilled') {
          setTotalClientes(clientes.value.total)
        }
      })
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(cargar)

  const retirarGanancia = useCallback(
    async (
      origen: string,
      destino: string,
      monto: number,
      nota: string,
      motivo: string,
    ) => {
      await api.transferir({
        desde: origen,
        hacia: destino,
        motivo,
        monto_clp: monto,
        nota,
      })
      cargar()
    },
    [cargar],
  )

  if (cargando && !datos) {
    return (
      <div className="py-8">
        <Esqueleto className="h-4 w-28" />
        <Esqueleto className="mt-4 h-12 w-2/3" />
        <Esqueleto className="mt-3 h-3 w-1/2" />
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Esqueleto className="h-24" />
          <Esqueleto className="h-24" />
          <Esqueleto className="h-24" />
          <Esqueleto className="h-24" />
        </div>
        <Esqueleto className="mt-6 h-28 w-full" />
      </div>
    )
  }

  if (error || !datos) {
    return (
      <EstadoError
        mensaje={error || 'No encontré el Negocio.'}
        onReintentar={cargar}
      />
    )
  }

  const empresa = datos.empresa
  if (!empresa) {
    return (
      <EstadoError
        mensaje="El Negocio no tiene datos para mostrar."
        onReintentar={cargar}
      />
    )
  }

  const caja = empresa.caja
  const salidasCaja = caja.compras + caja.gastos + caja.retiros + caja.ahorro
  const margen = empresa.serie_negocio[empresa.serie_negocio.length - 1]
  const gastosTotales = empresa.ganancia.gastos + caja.compras
  const stockMinimo = empresa.stock_minimo_g
  const stockGramos = empresa.stock_gramos
  const bajoMinimo = Boolean(empresa.alerta_stock?.bajo)
  const escalaStock = Math.max(stockMinimo * 2, stockGramos, 1)
  const avanceStock = Math.min(1, stockGramos / escalaStock)
  const marcaMinimo = Math.min(1, stockMinimo / escalaStock)
  const origenNegocio = estadoVolver('/billeteras/empresa', 'Negocio')

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-sm btn-outline">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
        <span className="text-micro tinta-suave">{mesLargo(caja.periodo)}</span>
      </header>

      <div className="mt-5">
        <p className="etiqueta">Caja del negocio</p>
        <h1 className="text-h2 mt-1">Negocio</h1>
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
          <span className="text-micro tinta-suave">Saldo hoy</span>
          <span className={datos.saldo_clp < 0 ? 'negativo' : ''}>
            <Monto valor={datos.saldo_clp} cifra />
          </span>
        </div>
        <button
          type="button"
          className="fila-dato mt-1 w-full text-left"
          onClick={() => setMoverAbierto(true)}
        >
          <span className="text-sm">Retirar ganancia a mi bolsillo</span>
          <Icono nombre="flecha" tamano={18} />
        </button>
      </div>

      <Pestanas opciones={PESTANAS} etiqueta="Secciones del Negocio" className="mt-6" />

      {pestana === 'resumen' && (
        <>
        <Seccion
          titulo="Operar"
          className="mt-5"
        >
          <div className="grilla-operar mt-3">
            {OPERAR.map((accion) => (
              <Link
                key={accion.ruta + accion.titulo}
                to={accion.ruta}
                state={origenNegocio}
                className="celda-operar"
              >
                <span className="celda-operar-marca" aria-hidden="true">
                  <Icono nombre={accion.icono} tamano={18} />
                </span>
                <span className="min-w-0">
                  <span className="celda-operar-titulo">{accion.titulo}</span>
                  <span className="celda-operar-detalle">{accion.detalle}</span>
                </span>
              </Link>
            ))}
          </div>
        </Seccion>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link to="/cobrar" state={origenNegocio} className="dato-card">
            <p className="etiqueta">Te deben</p>
            <span className={empresa.por_cobrar_clp > 0 ? 'deuda' : ''}>
              <Monto
                valor={empresa.por_cobrar_clp}
                className="mt-1 block text-mono-sm"
              />
            </span>
            <p className="mt-1 text-micro tinta-suave">
              {empresa.clientes_con_deuda === 0
                ? 'Sin deudas'
                : empresa.clientes_con_deuda === 1
                  ? '1 cliente debe'
                  : `${empresa.clientes_con_deuda} clientes deben`}
            </p>
          </Link>

          <Link
            to="/pedidos/entregar"
            state={origenNegocio}
            className="dato-card"
          >
            <p className="etiqueta">Pedidos por entregar</p>
            <span className="mt-1 block text-mono-sm">
              {empresa.pedidos_pendientes}
            </span>
            <p className="mt-1 text-micro tinta-suave">
              {clp(empresa.pedidos_pendientes_clp)} comprometidos
              {empresa.pedidos_hoy > 0
                ? ` · ${empresa.pedidos_hoy} para hoy`
                : ''}
            </p>
          </Link>
        </div>

        <Link to="/clientes" state={origenNegocio} className="fila-dato mt-2">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Clientes</span>
            <span className="block text-micro tinta-suave">
              {totalClientes === null
                ? 'Fichas, compras y deudas'
                : `${totalClientes} fichas, compras y deudas`}
            </span>
          </span>
          <Icono nombre="flecha" tamano={18} />
        </Link>

        <Seccion
          titulo="Este mes"
          className="mt-7"
          extra={
            <Link
              to="/ventas/historial"
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              Ventas
            </Link>
          }
        >
          <div className="metrica-grid mt-3">
            <div className="metrica">
              <p className="etiqueta">Ventas</p>
              <Monto
                valor={empresa.ganancia.monto}
                className="mt-1 block text-mono-sm"
              />
              <p className="mt-1 text-micro tinta-suave">
                {empresa.ganancia.ventas}{' '}
                {empresa.ganancia.ventas === 1 ? 'venta' : 'ventas'} ·{' '}
                {gramos(empresa.ganancia.gramos)}
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Ganancia</p>
              <span className={empresa.ganancia.ganancia < 0 ? 'negativo' : ''}>
                <Monto
                  valor={empresa.ganancia.ganancia}
                  className="mt-1 block text-mono-sm"
                />
              </span>
              <p className="mt-1 text-micro tinta-suave">
                Ventas menos tabaco y costos
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Costos y compras</p>
              <Monto
                valor={gastosTotales}
                className="mt-1 block text-mono-sm"
              />
              <p className="mt-1 text-micro tinta-suave">
                Costos {clp(empresa.ganancia.gastos)} · Compras {clp(caja.compras)}
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Margen</p>
              <span className="mt-1 block text-mono-sm">
                {porcentaje(margen?.margen_pct ?? 0)}%
              </span>
              <p className="mt-1 text-micro tinta-suave">Ganancia sobre ventas</p>
            </div>
          </div>
        </Seccion>

        <div className="flujo mt-4" aria-label="Flujo del mes">
          <div>
            <p className="etiqueta">Entró</p>
            <Monto
              valor={caja.entradas + caja.inversiones}
              className="mt-1 block text-mono-xs"
            />
          </div>
          <div>
            <p className="etiqueta">Salió</p>
            <Monto valor={salidasCaja} className="mt-1 block text-mono-xs" />
          </div>
          <div>
            <p className="etiqueta">Neto</p>
            <span className={caja.caja < 0 ? 'negativo' : ''}>
              <Monto valor={caja.caja} className="mt-1 block text-mono-xs" />
            </span>
          </div>
        </div>
        <p className="mt-1 text-micro tinta-suave">
          Movimiento de la billetera, no el saldo.
        </p>

        <Seccion
          titulo="Costos del negocio"
          className="mt-7"
          extra={<span className="text-micro tinta-suave">Mes en curso</span>}
        >
          <Reparto
            datos={empresa.gastos_categoria}
            vacio="Sin costos del negocio este mes."
          />
        </Seccion>

        </>
      )}

      {pestana === 'movimientos' && (
        <ListaMovimientos
          movimientos={datos.movimientos}
          vacio="Todavía no hay movimientos en el Negocio."
        />
      )}

      {pestana === 'stock' && (
        <>
        <Seccion
          titulo="Stock"
          className="mt-5"
          extra={
            <Link
              to="/stock"
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              Historial
            </Link>
          }
        >
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold">{gramos(stockGramos)}</span>
            <span
              className={`text-micro ${
                bajoMinimo ? 'deuda font-semibold' : 'tinta-suave'
              }`}
            >
              {bajoMinimo
                ? 'Bajo el mínimo'
                : stockMinimo > 0
                  ? `Mínimo ${gramos(stockMinimo)}`
                  : 'Sin mínimo'}
            </span>
          </div>
          {stockMinimo > 0 && (
            <div className="progress-bar mt-2">
              <span
                className={`progress-fill ${
                  bajoMinimo ? 'progress-fill-danger' : 'progress-fill-primary'
                }`}
                style={{ '--avance': avanceStock } as CSSProperties}
              />
              <i
                className="progress-mark"
                style={{ left: `${marcaMinimo * 100}%` }}
                aria-hidden="true"
              />
            </div>
          )}
          <p className="mt-1 text-micro tinta-suave">
            {textoDiasStock(empresa.dias_stock)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3">
            <div>
              <p className="etiqueta">A costo</p>
              <Monto
                valor={empresa.stock_costo_clp}
                className="mt-1 block text-mono-sm"
              />
            </div>
            <div>
              <p className="etiqueta">A venta</p>
              <Monto
                valor={empresa.stock_venta_clp}
                className="mt-1 block text-mono-sm"
              />
            </div>
          </div>
        </Seccion>

        </>
      )}

      <ModalMover
        abierto={moverAbierto}
        onCerrar={() => setMoverAbierto(false)}
        onConfirmar={retirarGanancia}
        cuentaOrigen="empresa"
        saldoOrigen={datos.saldo_clp}
        direccion={DIRECCION_RETIRO}
      />
    </div>
  )
}

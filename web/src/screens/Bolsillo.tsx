import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Esqueleto } from '../components/Esqueleto'
import { Icono } from '../components/Icono'
import { ModalGastoPersonal } from '../components/ModalGastoPersonal'
import { ModalIngresoPersonal } from '../components/ModalIngresoPersonal'
import { ListaMovimientos } from '../components/ListaMovimientos'
import { Monto } from '../components/Monto'
import { Pestanas } from '../components/Pestanas'
import { Reparto } from '../components/Reparto'
import { Seccion } from '../components/Seccion'
import { usePestana } from '../hooks/usePestana'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { mesCorto } from '../formato'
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
] as const

export function Bolsillo() {
  const pestana = usePestana(PESTANAS.map((p) => p.valor))
  const [datos, setDatos] = useState<BilleteraResumen | null>(() =>
    cacheLeer<BilleteraResumen>('/cuentas/bolsillo/resumen?meses=6'),
  )
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [gastoAbierto, setGastoAbierto] = useState(false)
  const [ingresoAbierto, setIngresoAbierto] = useState(false)

  const cargar = useCallback(() => {
    setCargando(true)
    setError('')
    api
      .billetera('bolsillo')
      .then(setDatos)
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar el Bolsillo. Revisa la conexión.',
        )
      })
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(cargar)

  const guardarGasto = useCallback(
    async (datosGasto: {
      categoria: string
      categoria_detalle?: string
      monto_clp: number
      fecha: string
      nota?: string
    }) => {
      await api.crearGastoPersonal(datosGasto)
      cargar()
    },
    [cargar],
  )

  const guardarIngreso = useCallback(
    async (datosIngreso: {
      tipo: string
      categoria_detalle?: string
      monto_clp: number
      fecha: string
      nota?: string
    }) => {
      await api.crearIngreso(datosIngreso)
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
        mensaje={error || 'No encontré el Bolsillo.'}
        onReintentar={cargar}
      />
    )
  }

  const gastos = datos.personal_categorias?.gastos ?? []
  const ingresos = datos.personal_categorias?.ingresos ?? []
  const gastosMes = gastos.reduce((suma, g) => suma + g.monto_clp, 0)
  const ingresosMes = ingresos.reduce((suma, i) => suma + i.monto_clp, 0)
  const neto = datos.mes.neto_clp

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-sm btn-outline">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
        <span className="text-micro tinta-suave">{mesLargo(datos.mes.periodo)}</span>
      </header>

      <div className="mt-5">
        <p className="etiqueta">Gastos personales</p>
        <h1 className="text-h2 mt-1">Bolsillo</h1>
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
          <span className="text-micro tinta-suave">Saldo hoy</span>
          <span className={datos.saldo_clp < 0 ? 'negativo' : ''}>
            <Monto valor={datos.saldo_clp} cifra />
          </span>
        </div>
      </div>

      <div className="cinta-hoy mt-4" aria-label="Resumen del mes">
        <div>
          <p className="etiqueta">Ingresos</p>
          <Monto valor={datos.mes.entradas_clp} className="mt-1 text-mono-sm block" />
        </div>
        <div>
          <p className="etiqueta">Gastos</p>
          <Monto valor={datos.mes.salidas_clp} className="mt-1 text-mono-sm block" />
        </div>
        <div>
          <p className="etiqueta">Neto</p>
          <span className={neto < 0 ? 'negativo' : ''}>
            <Monto
              valor={neto}
              signo={neto > 0 ? '+' : neto < 0 ? '−' : undefined}
              className="mt-1 text-mono-sm block"
            />
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-outline btn-md"
          onClick={() => setGastoAbierto(true)}
        >
          <Icono nombre="gasto" tamano={18} />
          Registrar gasto
        </button>
        <button
          type="button"
          className="btn btn-outline btn-md"
          onClick={() => setIngresoAbierto(true)}
        >
          <Icono nombre="mas" tamano={18} />
          Ingreso
        </button>
      </div>

      <Pestanas opciones={PESTANAS} etiqueta="Secciones del Bolsillo" className="mt-6" />

      {pestana === 'resumen' ? (
        <>
        <Seccion
          titulo="En qué se fue"
          className="mt-5"
          extra={
            <span className="text-micro tinta-suave">
              {gastosMes > 0 ? `${gastos.length} categorías` : 'Sin gastos'}
            </span>
          }
        >
          <Reparto datos={gastos} vacio="Sin gastos personales este mes." />
        </Seccion>

        {ingresosMes > 0 && (
          <Seccion titulo="De dónde vino" className="mt-7">
            <Reparto datos={ingresos} vacio="Sin ingresos personales este mes." />
          </Seccion>
        )}

        </>
      ) : (
        <ListaMovimientos
          movimientos={datos.movimientos}
          vacio="Todavía no hay movimientos en el Bolsillo."
        />
      )}

      <ModalGastoPersonal
        abierto={gastoAbierto}
        onCerrar={() => setGastoAbierto(false)}
        onConfirmar={guardarGasto}
      />
      <ModalIngresoPersonal
        abierto={ingresoAbierto}
        onCerrar={() => setIngresoAbierto(false)}
        onConfirmar={guardarIngreso}
      />
    </div>
  )
}

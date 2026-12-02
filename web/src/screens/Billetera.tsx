import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Esqueleto } from '../components/Esqueleto'
import { GraficoBarras } from '../components/GraficoBarras'
import { Icono } from '../components/Icono'
import { ModalMover } from '../components/ModalMover'
import { Monto } from '../components/Monto'
import { Seccion } from '../components/Seccion'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { fechaCorta } from '../formato'
import type { BilleteraResumen } from '../types'

/**
 * Billetera de Ahorro. Negocio y Bolsillo tienen pantalla propia
 * (Negocio.tsx y Bolsillo.tsx); esta queda para la tercera cuenta.
 */
export function Billetera() {
  const { cuenta = '' } = useParams()
  const valida = cuenta === 'ahorro'
  const [datos, setDatos] = useState<BilleteraResumen | null>(() =>
    valida
      ? cacheLeer<BilleteraResumen>('/cuentas/ahorro/resumen?meses=6')
      : null,
  )
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [saldoBolsillo, setSaldoBolsillo] = useState(0)
  const [moverAbierto, setMoverAbierto] = useState(false)
  const [direccion, setDireccion] = useState<{
    origen: 'bolsillo' | 'ahorro'
    destino: 'bolsillo' | 'ahorro'
  } | null>(null)

  const cargar = useCallback(() => {
    if (!valida) {
      setCargando(false)
      setError('Esa billetera no existe.')
      return
    }
    setCargando(true)
    setError('')
    Promise.all([api.billetera('ahorro'), api.cuentas()])
      .then(([ahorro, cuentas]) => {
        setDatos(ahorro)
        setSaldoBolsillo(
          cuentas.cuentas.find((c) => c.codigo === 'bolsillo')?.saldo_clp ?? 0,
        )
      })
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar el Ahorro.',
        )
      })
      .finally(() => setCargando(false))
  }, [valida])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(cargar)

  const abrirMover = useCallback(
    (origen: 'bolsillo' | 'ahorro', destino: 'bolsillo' | 'ahorro') => {
      setDireccion({ origen, destino })
      setMoverAbierto(true)
    },
    [],
  )

  const moverPlata = useCallback(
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
        <Esqueleto className="mt-6 h-28 w-full" />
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

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-sm btn-outline">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
      </header>

      <div className="mt-5">
        <p className="etiqueta">Guardado</p>
        <h1 className="text-h2 mt-1">Ahorro</h1>
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
          <span className="text-micro tinta-suave">Saldo hoy</span>
          <span className={datos.saldo_clp < 0 ? 'negativo' : ''}>
            <Monto valor={datos.saldo_clp} cifra />
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-outline btn-md"
          onClick={() => abrirMover('bolsillo', 'ahorro')}
        >
          <Icono nombre="mas" tamano={18} />
          Ingresar ahorro
        </button>
        <button
          type="button"
          className="btn btn-outline btn-md"
          onClick={() => abrirMover('ahorro', 'bolsillo')}
        >
          <Icono nombre="billetera" tamano={18} />
          Sacar ahorro
        </button>
      </div>

      <Seccion titulo="Últimos 6 meses" className="mt-7">
        <GraficoBarras serie={datos.serie} />
        <p className="mt-2 text-micro tinta-suave">
          Entradas y salidas del Ahorro, mes a mes.
        </p>
      </Seccion>

      <Seccion
        titulo="Historial"
        className="mt-7"
        extra={
          <Link
            to="/movimientos"
            className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          >
            Ver todo
          </Link>
        }
      >
        {datos.movimientos.length === 0 ? (
          <p className="vacio mt-3">Todavía no hay movimientos en el Ahorro.</p>
        ) : (
          <ul className="mt-1">
            {datos.movimientos.map((m) => (
              <li
                key={`${m.tipo}-${m.origen_id}`}
                className="fila-dato"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {m.detalle}
                  </span>
                  <span className="block text-micro tinta-suave">
                    {fechaCorta(m.fecha)}
                  </span>
                </span>
                <Monto
                  valor={m.monto_clp}
                  signo={m.signo > 0 ? '+' : '−'}
                  className="text-mono-sm"
                />
              </li>
            ))}
          </ul>
        )}
      </Seccion>

      <ModalMover
        abierto={moverAbierto}
        onCerrar={() => setMoverAbierto(false)}
        onConfirmar={moverPlata}
        cuentaOrigen={direccion?.origen ?? 'ahorro'}
        saldoOrigen={
          direccion?.origen === 'bolsillo' ? saldoBolsillo : datos.saldo_clp
        }
        direccion={direccion ?? undefined}
      />
    </div>
  )
}

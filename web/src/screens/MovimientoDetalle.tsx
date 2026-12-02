import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { Advertencias, CampoTexto } from '../components/Campo'
import { Icono } from '../components/Icono'
import { Monto } from '../components/Monto'
import { clp, fechaCorta, gramos, nombreTipo } from '../formato'
import type {
  Advertencia,
  MovimientoCreado,
  MovimientoDetalle,
  PagoDeVenta,
} from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const MOTIVOS_TRANSFERENCIA: Record<string, string> = {
  retiro_ganancia: 'Retiro de ganancia',
  devolucion_inversion: 'Devolución de inversión',
  otro_retiro: 'Otro retiro',
  inversion: 'Inversión',
  ahorro: 'Ahorro',
  desahorro: 'Desahorro',
}

const SUGERENCIAS = ['Error de tipeo', 'Duplicada', 'Devolución']

const FORMAS_PAGO: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  fiado: 'Fiado',
}

const ESTADOS: Record<string, string> = {
  borrador: 'Borrador',
  confirmada: 'Confirmada',
  anulada: 'Anulada',
}

const CUENTAS: Record<string, string> = {
  empresa: 'Negocio',
  bolsillo: 'Bolsillo',
  ahorro: 'Ahorro',
}

const traducir = (
  mapa: Record<string, string>,
  valor: string | null | undefined,
): string => {
  if (!valor) return '—'
  return mapa[valor] ?? valor
}

type Fila = [string, string]

function filas(m: MovimientoDetalle, tipo: string): Fila[] {
  if (tipo === 'venta') {
    return [
      ['Cliente', m.alias || 'Anónimo'],
      ['Gramos', gramos(m.gramos)],
      ['Monto', clp(m.monto_clp)],
      ['Forma de pago', traducir(FORMAS_PAGO, m.forma_pago)],
      ['Estado', traducir(ESTADOS, m.estado)],
      ['Número del mes', m.numero_mes ? String(m.numero_mes) : '—'],
      ['Pagado', clp(m.pagado)],
      ['Saldo', m.estado === 'anulada' ? '—' : clp(m.saldo)],
    ]
  }
  if (tipo === 'compra') {
    return [
      ['Proveedor', m.proveedor || '—'],
      ['Gramos', gramos(m.gramos)],
      ['Monto', clp(m.monto_clp)],
      ['Nota', m.nota || '—'],
    ]
  }
  if (tipo === 'gasto' || tipo === 'gasto_personal') {
    return [
      ['Categoría', m.categoria_detalle || m.categoria || '—'],
      ['Monto', clp(m.monto_clp)],
      ['Nota', m.nota || '—'],
    ]
  }
  if (tipo === 'ingreso') {
    return [
      ['Tipo', m.categoria_detalle || m.tipo || '—'],
      ['Monto', clp(m.monto_clp)],
      ['Nota', m.nota || '—'],
    ]
  }
  if (tipo === 'ajuste') {
    const tipoAjuste = m.tipo === 'faltante'
      ? 'Salida de stock'
      : m.tipo === 'sobrante'
        ? 'Entrada de stock'
        : (m.tipo || '—')
    return [
      ['Tipo', tipoAjuste],
      ['Gramos', gramos(m.gramos)],
      ['Valor al costo', clp(m.costo_total_clp)],
      ['Motivo', m.motivo || '—'],
    ]
  }
  if (tipo === 'transferencia') {
    return [
      ['Desde', traducir(CUENTAS, m.desde)],
      ['Hacia', traducir(CUENTAS, m.hacia)],
      ['Monto', clp(m.monto_clp)],
      ['Motivo', MOTIVOS_TRANSFERENCIA[m.motivo || ''] || m.motivo || '—'],
      ['Nota', m.nota || '—'],
    ]
  }
  return [
    ['Monto', clp(m.monto_clp)],
    ['Gramos', m.gramos ? gramos(m.gramos) : '—'],
    ['Nota', m.nota || '—'],
  ]
}

export function MovimientoDetalle() {
  const { tipo = '', id = '' } = useParams()
  const registroId = Number(id)
  const [movimiento, setMovimiento] = useState<MovimientoDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [anuladoLocal, setAnuladoLocal] = useState(false)
  const [motivoAnulado, setMotivoAnulado] = useState('')
  const [advertencias, setAdvertencias] = useState<Advertencia[]>()
  const [motivo, setMotivo] = useState('')
  const [errorAnular, setErrorAnular] = useState('')
  const [anulando, setAnulando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [pagos, setPagos] = useState<PagoDeVenta[]>([])
  const [cargandoPagos, setCargandoPagos] = useState(tipo === 'venta')
  const [errorPagos, setErrorPagos] = useState('')
  const [pagoSeleccionado, setPagoSeleccionado] = useState<number | null>(null)
  const [motivoPago, setMotivoPago] = useState('Error de cobro')
  const [clavePago, setClavePago] = useState<string | null>(null)
  const [errorPago, setErrorPago] = useState('')
  const [anulandoPago, setAnulandoPago] = useState(false)
  const [okPago, setOkPago] = useState('')

  const recargarPagos = useCallback(() => {
    setCargandoPagos(true)
    setErrorPagos('')
    api
      .pagosVenta(registroId)
      .then((r) => setPagos(r.items))
      .catch((ex) => {
        setErrorPagos(
          ex instanceof HttpError ? ex.message : 'No pude cargar los pagos.',
        )
      })
      .finally(() => setCargandoPagos(false))
  }, [registroId])

  function recargarMovimiento() {
    api
      .movimiento(tipo, registroId)
      .then((m) => {
        setMovimiento(m)
        setMotivoAnulado(m.motivo_anulacion || '')
      })
      .catch(() => undefined)
  }

  useEffect(() => {
    api
      .movimiento(tipo, registroId)
      .then((m) => {
        setMovimiento(m)
        setMotivoAnulado(m.motivo_anulacion || '')
        setError('')
      })
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar ese movimiento.',
        )
      })
      .finally(() => setCargando(false))
  }, [tipo, registroId])

  useEffect(() => {
    if (tipo !== 'venta') return
    recargarPagos()
  }, [tipo, recargarPagos])

  useEffect(() => {
    if (pagoSeleccionado === null) return
    const t = window.setTimeout(() => {
      const sinMovimiento = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      document
        .getElementById(`motivo-pago-${pagoSeleccionado}`)
        ?.scrollIntoView({
          block: 'center',
          behavior: sinMovimiento ? 'auto' : 'smooth',
        })
    }, 60)
    return () => window.clearTimeout(t)
  }, [pagoSeleccionado])

  if (cargando) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando movimiento…</p>
      </div>
    )
  }

  if (error || !movimiento) {
    return (
      <div className="py-10">
        <p className="aviso">{error || 'No encontré ese movimiento.'}</p>
        <Link to="/movimientos" className="btn btn-md btn-outline mt-4 w-full">
          Volver a Movimientos
        </Link>
      </div>
    )
  }

  const anulado = anuladoLocal
    || (tipo === 'venta'
      ? movimiento.estado === 'anulada'
      : movimiento.anulada_en != null)
  const monto = movimiento.monto_clp
  const detalle = monto != null
    ? clp(monto)
    : (movimiento.gramos ? gramos(movimiento.gramos) : '—')

  async function anularMovimiento() {
    if (!motivo.trim()) {
      setErrorAnular('Escribe el motivo de la anulación.')
      return
    }
    setAnulando(true)
    setErrorAnular('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    const resultado = await ejecutarEscritura<MovimientoCreado>(
      () => api.anular(tipo, registroId, motivo.trim(), clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/movimientos/${tipo}/${registroId}/anular`,
        cuerpo: { motivo: motivo.trim() },
        claveIdempotencia: clave,
        onExito: (r) => {
          setAnuladoLocal(true)
          setMotivoAnulado(motivo.trim())
          setAdvertencias(r.advertencias ?? [])
          setMotivo('')
          setClaveOperacion(null)
          recargarMovimiento()
          recargarPagos()
        },
        onError: (ex) => {
          setErrorAnular(ex.mensaje)
        },
      }
    )

    setAnulando(false)

    if (!resultado.ok) {
      return
    }
  }

  async function anularPago(pagoId: number) {
    if (!motivoPago.trim()) {
      setErrorPago('Escribe el motivo de la anulación.')
      return
    }
    setAnulandoPago(true)
    setErrorPago('')
    setOkPago('')
    const clave = clavePago ?? crypto.randomUUID()
    setClavePago(clave)

    const resultadoPago = await ejecutarEscritura<MovimientoCreado>(
      () => api.anular('pago', pagoId, motivoPago.trim(), clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/movimientos/pago/${pagoId}/anular`,
        cuerpo: { motivo: motivoPago.trim() },
        claveIdempotencia: clave,
        onExito: (r) => {
          setAdvertencias(r.advertencias ?? [])
          setPagoSeleccionado(null)
          setMotivoPago('Error de cobro')
          setClavePago(null)
          setOkPago('Pago anulado. La deuda volvió a subir.')
          recargarPagos()
          recargarMovimiento()
        },
        onError: (ex) => {
          setErrorPago(ex.mensaje)
        },
      }
    )

    setAnulandoPago(false)

    if (!resultadoPago.ok) {
      return
    }
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/movimientos" className="btn btn-md btn-outline">
          <Icono nombre="atras" tamano={18} />
          Movimientos
        </Link>
        <p className="etiqueta">Detalle</p>
      </header>

      <div className="mt-8">
        <p className="etiqueta">
          {nombreTipo(tipo)} · {fechaCorta(movimiento.fecha)}
        </p>
        {monto != null ? (
          <Monto valor={monto} cifra className="mt-2" />
        ) : (
          <h1 className="text-h1 num mt-2">{detalle}</h1>
        )}
        {movimiento.detalle && (
          <p className="mt-1 text-sm tinta-suave">
            {movimiento.detalle}
          </p>
        )}
      </div>

      {anulado && (
        <div className="aviso mt-4 text-sm" role="status">
          <p className="font-semibold">Anulado</p>
          <p className="mt-1">Motivo: {motivoAnulado || '—'}</p>
        </div>
      )}

      <dl className="mt-6 border-y border-[var(--border)]">
        {filas(movimiento, tipo).map(([etiqueta, valor]) => (
          <div
            key={etiqueta}
            className="fila border-b border-[var(--border)] py-3 last:border-b-0"
          >
            <dt className="etiqueta">{etiqueta}</dt>
            <dd className="text-right text-sm font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>

      <Advertencias items={advertencias} />

      {tipo === 'venta' && (cargandoPagos || pagos.length > 0 || errorPagos) && (
        <section className="mt-6 border-t border-[var(--border)] pt-4">
          <div className="fila">
            <h2 className="text-h3">Pagos</h2>
            {pagos.length > 0 && (
              <span className="etiqueta">
                {pagos.length} {pagos.length === 1 ? 'pago' : 'pagos'}
              </span>
            )}
          </div>

          {cargandoPagos ? (
            <p className="etiqueta mt-3">Cargando pagos…</p>
          ) : errorPagos ? (
            <div className="aviso mt-3 text-sm">
              <p>{errorPagos}</p>
              <button
                type="button"
                className="mt-2 font-semibold underline"
                onClick={recargarPagos}
              >
                Reintentar
              </button>
            </div>
          ) : pagos.length === 0 ? (
            <p className="vacio mt-3">Sin pagos registrados.</p>
          ) : (
            <div className="mt-1">
              {pagos.map((p) => {
                const pagoAnulado = p.anulada_en != null
                return (
                  <div
                    key={p.id}
                    className="border-b border-[var(--border)] py-3 last:border-b-0"
                  >
                    <div className="fila">
                      <div>
                        <p className="text-sm font-semibold">
                          {clp(p.monto_clp)} ·{' '}
                          {traducir(FORMAS_PAGO, p.medio)}
                        </p>
                        <p className="text-xs tinta-suave">
                          {fechaCorta(p.fecha)}
                        </p>
                      </div>
                      {pagoAnulado ? (
                        <span className="text-xs font-semibold deuda">
                          anulado
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="text-sm font-semibold underline underline-offset-4"
                          onClick={() => {
                            setPagoSeleccionado(p.id)
                            setMotivoPago('Error de cobro')
                            setErrorPago('')
                            setOkPago('')
                            setClavePago(null)
                          }}
                        >
                          Anular
                        </button>
                      )}
                    </div>

                    {pagoAnulado && p.motivo_anulacion && (
                      <p className="mt-1 text-xs tinta-suave">
                        Motivo: {p.motivo_anulacion}
                      </p>
                    )}

                    {pagoSeleccionado === p.id && (
                      <div className="mt-3">
                        <CampoTexto
                          id={`motivo-pago-${p.id}`}
                          etiqueta="Motivo"
                          valor={motivoPago}
                          onValor={(valor) => {
                            setMotivoPago(valor)
                            setClavePago(null)
                          }}
                          placeholder="Ej: monto incorrecto"
                        />
                        {errorPago && (
                          <p className="aviso mt-3 text-sm" role="alert">
                            {errorPago}
                          </p>
                        )}
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <button
                            className="btn btn-destructive btn-md"
                            onClick={() => void anularPago(p.id)}
                            disabled={anulandoPago || !motivoPago.trim()}
                          >
                            {anulandoPago ? 'Anulando…' : 'Confirmar'}
                          </button>
                          <button
                            className="btn btn-ghost btn-md"
                            onClick={() => {
                              setPagoSeleccionado(null)
                              setErrorPago('')
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {okPago && (
            <p className="mt-3 text-sm tinta">{okPago}</p>
          )}
        </section>
      )}

      {!anulado && (
        <section className="mt-6 border-t border-[var(--border)] pt-4">
          <h2 className="text-h3">Anular movimiento</h2>
          <p className="mt-2 text-sm tinta-suave">
            No se borra: deja de contar y queda con el motivo.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {SUGERENCIAS.map((sugerencia) => (
              <button
                key={sugerencia}
                type="button"
                className={`chip ${motivo === sugerencia ? 'chip-activo' : ''}`}
                onClick={() => {
                  setMotivo(sugerencia)
                  setClaveOperacion(null)
                }}
              >
                {sugerencia}
              </button>
            ))}
          </div>

          <CampoTexto
            id="motivo-anular"
            etiqueta="Motivo"
            valor={motivo}
            onValor={(valor) => {
              setMotivo(valor)
              setClaveOperacion(null)
            }}
            placeholder="Ej: error de tipeo"
            multilinea
          />

          {errorAnular && (
            <p className="aviso mt-3 text-sm" role="alert">
              {errorAnular}
            </p>
          )}

          <button
            className="btn btn-destructive btn-lg mt-4 w-full flex items-center justify-center gap-2"
            onClick={() => void anularMovimiento()}
            disabled={anulando || !motivo.trim()}
          >
            <Icono nombre="anular" tamano={18} />
            {anulando ? 'Anulando…' : 'Anular movimiento'}
          </button>
        </section>
      )}
    </div>
  )
}

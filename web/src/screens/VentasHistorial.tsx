import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { clp, fechaCorta, gramos } from '../formato'
import { BotonVolver } from '../navegacion'
import type { VentaHistorial } from '../types'

type PeriodoFiltro = 'mes' | '6m'

const PERIODOS: { value: PeriodoFiltro; label: string }[] = [
  { value: 'mes', label: 'Mes actual' },
  { value: '6m', label: 'Últimos 6 meses' },
]

export function VentasHistorial() {
  const [ventas, setVentas] = useState<VentaHistorial[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('mes')

  useEffect(() => {
    let montado = true
    setCargando(true)
    api
      .ventasHistorial(periodo)
      .then((r) => {
        if (montado) {
          setVentas(r.items ?? [])
          setCargando(false)
        }
      })
      .catch((ex) => {
        if (montado) {
          setError(
            ex instanceof HttpError
              ? ex.message
              : 'No pude cargar el historial de ventas.',
          )
          setCargando(false)
        }
      })
    return () => {
      montado = false
    }
  }, [periodo])

  const totalVentas = ventas.reduce((acc, v) => acc + v.monto_clp, 0)
  const totalCobrado = ventas.reduce((acc, v) => acc + (v.monto_clp - v.saldo), 0)
  const totalPendiente = ventas.reduce((acc, v) => acc + v.saldo, 0)

  function formaPagoTexto(fp: string | null): string {
    if (!fp) return '—'
    if (fp === 'efectivo') return 'Efectivo'
    if (fp === 'transferencia') return 'Transferencia'
    if (fp === 'fiado') return 'Fiado'
    return fp
  }

  if (cargando) {
    return <p className="etiqueta py-10">Cargando historial…</p>
  }

  if (error) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => location.reload()}
      >
        <Link to="/cuentas/empresa" className="btn btn-ghost btn-sm mt-3 block text-center">
          Volver al Negocio
        </Link>
      </EstadoError>
    )
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <BotonVolver etiqueta="Negocio" />
        <h1 className="text-h2 flex-1 text-center">Historial de ventas</h1>
        <div className="w-10" />
      </header>

      <div className="mt-4 flex gap-1 flex-wrap" role="group" aria-label="Filtrar por período">
        {PERIODOS.map((p) => (
          <button
            key={p.value}
            type="button"
            className={`btn btn-sm ${periodo === p.value ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setPeriodo(p.value)}
            aria-pressed={periodo === p.value}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="metrica-grid mt-4">
        <div className="metrica">
          <p className="etiqueta">Ventas</p>
          <p className="num mt-1 text-lg">{clp(totalVentas)}</p>
          <p className="mt-0.5 text-[0.68rem] text-[var(--ink-muted)]">
            {ventas.length} movimientos
          </p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Cobrado</p>
          <p className="num mt-1 text-lg text-[var(--signal)]">
            {clp(totalCobrado)}
          </p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Pendiente</p>
          <p className="num mt-1 text-lg text-[var(--destructive)]">
            {clp(totalPendiente)}
          </p>
        </div>
      </div>

      {ventas.length === 0 ? (
        <p className="vacio mt-6 text-sm text-center">
          {periodo === 'mes'
            ? 'No hay ventas confirmadas este mes.'
            : 'No hay ventas confirmadas en los últimos 6 meses.'}
        </p>
      ) : (
        <ul className="mt-4 border-y border-[var(--border)]">
          {ventas.map((v) => (
            <li key={v.id}>
              <Link
                to={`/movimientos/venta/${v.id}`}
                className="fila-libro flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    Venta #{v.numero_mes ?? v.id} · {fechaCorta(v.fecha)}
                    {v.alias && ` · ${v.alias}`}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {gramos(v.gramos)} · {formaPagoTexto(v.forma_pago)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-sm">{clp(v.monto_clp)}</p>
                  {v.saldo > 0 && (
                    <p className="text-xs text-[var(--destructive)]">
                      debe {clp(v.saldo)}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
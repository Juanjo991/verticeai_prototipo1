import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { Advertencias, CampoTexto } from '../components/Campo'
import { Icono } from '../components/Icono'
import { clp, fechaCorta, gramos, nombreTipo } from '../formato'
import type { Advertencia, MovimientoDetalle } from '../types'

const MOTIVOS_TRANSFERENCIA: Record<string, string> = {
  retiro_ganancia: 'Retiro de ganancia',
  devolucion_inversion: 'Devolución de inversión',
  otro_retiro: 'Otro retiro',
  inversion: 'Inversión',
  ahorro: 'Ahorro',
  desahorro: 'Desahorro',
}

const SUGERENCIAS = ['Error de tipeo', 'Duplicada', 'Devolución']

type Fila = [string, string]

function filas(m: MovimientoDetalle, tipo: string): Fila[] {
  if (tipo === 'venta') {
    return [
      ['Cliente', m.alias || 'Anónimo'],
      ['Gramos', gramos(m.gramos)],
      ['Monto', clp(m.monto_clp)],
      ['Forma de pago', m.forma_pago || '—'],
      ['Estado', m.estado || '—'],
      ['Número del mes', m.numero_mes ? String(m.numero_mes) : '—'],
      ['Pagado', clp(m.pagado)],
      ['Saldo', clp(m.saldo)],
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
      ['Categoría', m.categoria || '—'],
      ['Monto', clp(m.monto_clp)],
      ['Nota', m.nota || '—'],
    ]
  }
  if (tipo === 'ingreso') {
    return [
      ['Tipo', m.tipo || '—'],
      ['Monto', clp(m.monto_clp)],
      ['Nota', m.nota || '—'],
    ]
  }
  if (tipo === 'ajuste') {
    return [
      ['Tipo', m.tipo || '—'],
      ['Gramos', gramos(m.gramos)],
      ['Valor al costo', clp(m.costo_total_clp)],
      ['Motivo', m.motivo || '—'],
    ]
  }
  if (tipo === 'transferencia') {
    return [
      ['Desde', m.desde || '—'],
      ['Hacia', m.hacia || '—'],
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
        <Link to="/movimientos" className="boton mt-4 block text-center">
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
    try {
      const r = await api.anular(tipo, registroId, motivo.trim(), clave)
      setAnuladoLocal(true)
      setMotivoAnulado(motivo.trim())
      setAdvertencias(r.advertencias)
      setMotivo('')
      setClaveOperacion(null)
    } catch (ex) {
      setErrorAnular(
        ex instanceof HttpError ? ex.message : 'No pude anular el movimiento.',
      )
    } finally {
      setAnulando(false)
    }
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/movimientos" className="boton flex items-center gap-2 px-3">
          <Icono nombre="atras" tamano={18} />
          Movimientos
        </Link>
        <p className="etiqueta">Detalle</p>
      </header>

      <div className="mt-8">
        <p className="etiqueta">
          {nombreTipo(tipo)} · {fechaCorta(movimiento.fecha)}
        </p>
        <h1 className="titulo mt-2 text-[2.8rem]">{detalle}</h1>
        {movimiento.detalle && (
          <p className="mt-1 text-sm text-[var(--tinta-suave)]">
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

      <dl className="mt-6 border-y border-[var(--linea)]">
        {filas(movimiento, tipo).map(([etiqueta, valor]) => (
          <div
            key={etiqueta}
            className="fila border-b border-[var(--linea)] py-3 last:border-b-0"
          >
            <dt className="etiqueta">{etiqueta}</dt>
            <dd className="text-right text-sm font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>

      <Advertencias items={advertencias} />

      {!anulado && (
        <section className="mt-6 border-t border-[var(--linea)] pt-4">
          <h2 className="titulo text-xl">Anular movimiento</h2>
          <p className="mt-2 text-sm text-[var(--tinta-suave)]">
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
            className="boton boton-oxido mt-4 flex w-full items-center justify-center gap-2"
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

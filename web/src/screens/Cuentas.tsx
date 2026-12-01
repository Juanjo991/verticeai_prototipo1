import { useEffect, useState } from 'react'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { BotonVolver } from '../navegacion'
import { clp } from '../formato'
import type { Cuenta } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const MOVIMIENTOS = [
  {
    etiqueta: 'Retirar ganancia',
    desde: 'empresa',
    hacia: 'bolsillo',
    motivo: 'retiro_ganancia',
    ayuda: 'Plata del negocio que pasa a tu bolsillo.',
  },
  {
    etiqueta: 'Invertir en el negocio',
    desde: 'bolsillo',
    hacia: 'empresa',
    motivo: 'inversion',
    ayuda: 'Plata tuya que entra a la caja del negocio.',
  },
  {
    etiqueta: 'Guardar en ahorro',
    desde: 'bolsillo',
    hacia: 'ahorro',
    motivo: 'ahorro',
    ayuda: 'Plata del bolsillo que queda quieta.',
  },
  {
    etiqueta: 'Sacar del ahorro',
    desde: 'ahorro',
    hacia: 'bolsillo',
    motivo: 'desahorro',
    ayuda: 'Devuelve plata del ahorro al bolsillo.',
  },
]

export function Cuentas() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [indice, setIndice] = useState(0)
  const [monto, setMonto] = useState('')
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)

  async function cargar() {
    const r = await api.cuentas()
    setCuentas(r.cuentas)
  }

  function recargar() {
    setCargando(true)
    setError('')
    void cargar()
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar las cuentas.',
        )
      })
      .finally(() => setCargando(false))
  }

  useEffect(() => {
    recargar()
  }, [])

  useRefrescarAlVolver(recargar)

  async function mover() {
    const valor = Number(monto)
    if (!valor || valor <= 0) {
      setError('Escribe un monto mayor que cero.')
      return
    }
    setEnviando(true)
    setError('')
    setOk('')
    const m = MOVIMIENTOS[indice]
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    const cuerpo = {
      desde: m.desde,
      hacia: m.hacia,
      motivo: m.motivo,
      monto_clp: valor,
      nota: nota.trim() || undefined,
    }

    const resultado = await ejecutarEscritura<{ ok: boolean; saldos: Record<string, number> }>(
      () => api.transferir(cuerpo, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/transferencias',
        cuerpo,
        claveIdempotencia: clave,
        onExito: () => {
          setClaveOperacion(null)
          setMonto('')
          setNota('')
          setOk('Listo. La plata cambió de cuenta.')
          void cargar()
        },
        onError: (ex) => {
          setError(ex.mensaje)
        },
      }
    )

    setEnviando(false)

    if (!resultado.ok) {
      return
    }
  }

  if (cargando && cuentas.length === 0) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando cuentas…</p>
      </div>
    )
  }

  if (error && cuentas.length === 0) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={recargar}
      />
    )
  }

  const cuentasNegativas = cuentas.filter((c) => c.saldo_clp < 0)

  return (
    <div className="aparece">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Billeteras</p>
      </header>

      <div className="mt-6">
        <h1 className="titulo text-3xl">Mover plata</h1>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Elige de dónde sale y a dónde va.
        </p>
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[var(--tinta-suave)]">
          {cuentas.map((c) => (
            <span key={c.codigo}>
              {c.nombre} <span className="num">{clp(c.saldo_clp)}</span>
            </span>
          ))}
        </p>
      </div>

      {cuentasNegativas.length > 0 && (
        <p className="aviso mt-4 text-sm" role="status">
          Hay saldo negativo en{' '}
          {cuentasNegativas.map((c) => c.nombre).join(', ')}. Revisa
          Movimientos o registra la plata que falta.
        </p>
      )}

      <section className="mt-6">
        <div className="grid gap-2">
          {MOVIMIENTOS.map((m, i) => (
            <button
              key={m.motivo + m.desde}
              type="button"
              className="opcion-mover"
              aria-pressed={i === indice}
              onClick={() => {
                setIndice(i)
                setError('')
                setOk('')
                setClaveOperacion(null)
              }}
            >
              <span className="flex items-start justify-between gap-2">
                <span>
                  <span className="block font-semibold">{m.etiqueta}</span>
                  <span className="mt-1 block text-xs text-[var(--tinta-suave)]">
                    {m.ayuda}
                  </span>
                </span>
                {i === indice && (
                  <span
                    className="font-semibold text-[var(--verde)]"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>

        <label htmlFor="monto-mover" className="etiqueta mt-4 mb-2 block">
          Monto
        </label>
        <input
          id="monto-mover"
          type="number"
          inputMode="numeric"
          min="1"
          className="input input-mono text-mono-lg"
          value={monto}
          onChange={(e) => {
            setMonto(e.target.value)
            setClaveOperacion(null)
          }}
          placeholder="0"
        />

        <label htmlFor="nota-mover" className="etiqueta mt-3 mb-2 block">
          Nota (opcional)
        </label>
        <input
          id="nota-mover"
          className="input"
          value={nota}
          onChange={(e) => {
            setNota(e.target.value)
            setClaveOperacion(null)
          }}
          placeholder="Ej: devolución de inversión"
        />

        {error && <p className="aviso mt-3 text-sm">{error}</p>}
        {ok && <p className="mt-3 text-sm text-[var(--verde)]">{ok}</p>}

        <button
          className="btn btn-primary btn-lg mt-4 w-full"
          onClick={() => void mover()}
          disabled={enviando}
        >
          {enviando ? 'Moviendo…' : MOVIMIENTOS[indice].etiqueta}
        </button>
      </section>

    </div>
  )
}
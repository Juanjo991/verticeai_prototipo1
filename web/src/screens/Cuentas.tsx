import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp } from '../formato'
import type { Cuenta } from '../types'

const MOVIMIENTOS = [
  {
    etiqueta: 'Retirar a mi bolsillo',
    desde: 'empresa',
    hacia: 'bolsillo',
    motivo: 'retiro_ganancia',
    ayuda: 'Plata de la empresa que pasa a tu bolsillo.',
  },
  {
    etiqueta: 'Invertir en la empresa',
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

export function Cuentas({ onSalir }: { onSalir: () => void }) {
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [total, setTotal] = useState(0)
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
    setTotal(r.total_clp)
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
    try {
      await api.transferir({
        desde: m.desde,
        hacia: m.hacia,
        motivo: m.motivo,
        monto_clp: valor,
        nota: nota.trim() || undefined,
      }, clave)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No se pudo mover la plata.')
      setEnviando(false)
      return
    }

    setClaveOperacion(null)
    setMonto('')
    setNota('')
    setOk('Listo. La plata cambió de cuenta.')
    try {
      await cargar()
    } catch {
      setOk('La plata se movió. No pude actualizar los saldos; recarga la pantalla.')
    } finally {
      setEnviando(false)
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
      <header>
        <p className="etiqueta">Billeteras</p>
        <h1 className="titulo mt-1 text-3xl">La plata.</h1>
        <p className="num mt-2 text-[2.4rem] leading-none">{clp(total)}</p>
        <p className="mt-1 text-sm text-[var(--tinta-suave)]">Entre las tres cuentas.</p>
      </header>

      {cuentasNegativas.length > 0 && (
        <p className="aviso mt-4 text-sm" role="status">
          Hay saldo negativo en{' '}
          {cuentasNegativas.map((c) => c.nombre).join(', ')}. Revisa
          Movimientos o registra la plata que falta.
        </p>
      )}

      <ul className="mt-6 border-y border-[var(--linea)]">
        {cuentas.map((c) => (
          <li key={c.codigo} className="fila border-b border-[var(--linea)] py-4 last:border-b-0">
            <div>
              <p className="font-semibold">{c.nombre}</p>
              <p className="text-xs text-[var(--tinta-suave)]">
                {c.codigo === 'empresa'
                  ? 'La caja del negocio'
                  : c.codigo === 'bolsillo'
                    ? 'Disponible para ti'
                    : 'Guardado, no disponible'}
              </p>
            </div>
            <p className="num text-lg">{clp(c.saldo_clp)}</p>
          </li>
        ))}
      </ul>

      <section className="mt-6">
        <h2 className="titulo text-xl">Mover plata</h2>
        <div className="mt-3 grid gap-2">
          {MOVIMIENTOS.map((m, i) => (
            <button
              key={m.motivo + m.desde}
              className={`tarjeta p-4 text-left ${i === indice ? 'border-[var(--tinta)]' : ''}`}
              onClick={() => {
                setIndice(i)
                setError('')
                setOk('')
                setClaveOperacion(null)
              }}
            >
              <p className="font-semibold">{m.etiqueta}</p>
              <p className="mt-1 text-xs text-[var(--tinta-suave)]">{m.ayuda}</p>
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
          className="campo num text-2xl"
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
          className="campo"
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
          className="boton boton-primario mt-4 w-full"
          onClick={() => void mover()}
          disabled={enviando}
        >
          {enviando ? 'Moviendo…' : MOVIMIENTOS[indice].etiqueta}
        </button>
      </section>

      <Link to="/apertura" className="boton mt-4 w-full">
        Apertura
      </Link>

      <button className="boton mt-4 w-full" onClick={onSalir}>
        Cerrar sesión
      </button>
    </div>
  )
}
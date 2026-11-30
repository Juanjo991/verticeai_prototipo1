import { useEffect, useState } from 'react'
import { Icono } from './Icono'
import { HttpError } from '../api'
import { clp, soloDigitos, formatearMiles, formatearMientrasEscribe } from '../formato'

type CuentaCodigo = 'empresa' | 'bolsillo' | 'ahorro'

type MotivoTransferencia =
  | 'retiro_ganancia'
  | 'devolucion_inversion'
  | 'otro_retiro'
  | 'inversion'
  | 'ahorro'
  | 'desahorro'

interface ModalMoverProps {
  abierto: boolean
  onCerrar: () => void
  onConfirmar: (origen: CuentaCodigo, destino: CuentaCodigo, monto: number, nota: string, motivo: MotivoTransferencia) => Promise<void>
  cuentaOrigen: CuentaCodigo
  saldoOrigen: number
  direccion?: { origen: CuentaCodigo; destino: CuentaCodigo }
}

const CUENTAS: { value: CuentaCodigo; label: string; icono: 'billetera' | 'casa' | 'mas' }[] = [
  { value: 'empresa', label: 'Negocio', icono: 'casa' },
  { value: 'bolsillo', label: 'Bolsillo', icono: 'billetera' },
  { value: 'ahorro', label: 'Ahorro', icono: 'mas' },
]

const MOTIVOS_POR_DIRECCION: Record<string, { value: MotivoTransferencia; label: string }[]> = {
  'empresa->bolsillo': [
    { value: 'retiro_ganancia', label: 'Retirar ganancia' },
    { value: 'devolucion_inversion', label: 'Devolver inversión' },
    { value: 'otro_retiro', label: 'Otro retiro' },
  ],
  'bolsillo->empresa': [
    { value: 'inversion', label: 'Invertir en el negocio' },
  ],
  'bolsillo->ahorro': [
    { value: 'ahorro', label: 'Ahorrar' },
  ],
  'ahorro->bolsillo': [
    { value: 'desahorro', label: 'Sacar de ahorro' },
  ],
  'empresa->ahorro': [
    { value: 'ahorro', label: 'Ahorrar' },
  ],
  'ahorro->empresa': [
    { value: 'inversion', label: 'Invertir en el negocio' },
  ],
}



export function ModalMover({
  abierto,
  onCerrar,
  onConfirmar,
  cuentaOrigen,
  saldoOrigen,
  direccion,
}: ModalMoverProps) {
  const [destino, setDestino] = useState<CuentaCodigo | ''>('')
  const [monto, setMonto] = useState('')
  const [nota, setNota] = useState('')
  const [motivo, setMotivo] = useState<MotivoTransferencia | ''>('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  // Si hay dirección predefinida, el destino está fijo
  const destinoFijo = !!direccion

  // Motivos válidos para la dirección actual
  const claveDireccion = `${cuentaOrigen}->${destino || (direccion?.destino ?? '')}`
  const motivosValidos = (destino || direccion?.destino)
    ? MOTIVOS_POR_DIRECCION[claveDireccion] ?? []
    : []

  // Placeholder dinámico para la nota según la acción
  const notaPlaceholder = motivo === 'ahorro'
    ? '¿Por qué ahorras? (ej: viaje, emergencia, meta)'
    : motivo === 'desahorro'
      ? '¿Por qué sacas el ahorro? (ej: imprevisto, gasto grande)'
      : motivo === 'retiro_ganancia'
        ? 'Retirar ganancia, nota opcional...'
        : motivo === 'inversion'
          ? 'Invertir en el negocio, nota opcional...'
          : 'Nota opcional...'

  // Resetear cuando se abre/cierra o cambia cuenta origen
  useEffect(() => {
    if (abierto) {
      if (direccion) {
        // Usar la dirección predefinida (desde ahorro u otras pantallas)
        setDestino(direccion.destino)
      } else {
        const opciones = CUENTAS.filter((c) => c.value !== cuentaOrigen)
        setDestino(opciones[0]?.value ?? '')
      }
    } else {
      setDestino('')
      setMonto('')
      setNota('')
      setMotivo('')
      setError('')
    }
  }, [abierto, cuentaOrigen, direccion])

  // Resetear motivo cuando cambia el destino (solo si no está fijado)
  useEffect(() => {
    if (!destinoFijo && destino) {
      const nuevosMotivos = MOTIVOS_POR_DIRECCION[`${cuentaOrigen}->${destino}`] ?? []
      setMotivo(nuevosMotivos[0]?.value ?? '')
    } else if (destinoFijo && direccion) {
      const nuevosMotivos = MOTIVOS_POR_DIRECCION[`${cuentaOrigen}->${direccion.destino}`] ?? []
      setMotivo(nuevosMotivos[0]?.value ?? '')
    } else {
      setMotivo('')
    }
  }, [destino, cuentaOrigen, destinoFijo, direccion])

  const montoNum = Number(monto)
  const valido = destino !== '' && motivo !== '' && montoNum > 0 && montoNum <= saldoOrigen && !cargando

  async function manejarConfirmar() {
    if (!valido) return
    setCargando(true)
    setError('')
    try {
      await onConfirmar(cuentaOrigen, destino as CuentaCodigo, montoNum, nota.trim(), motivo as MotivoTransferencia)
      onCerrar()
    } catch (ex) {
      setError(
        ex instanceof HttpError
          ? ex.message
          : 'No pude mover la plata.',
      )
    } finally {
      setCargando(false)
    }
  }

  if (!abierto) return null

  return (
    <>
      <div
        className="modal-overlay"
        onClick={onCerrar}
        aria-hidden="true"
      />
      <div className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="mover-titulo">
        <div className="bottom-sheet-handle" />
        <header className="bottom-sheet-header">
          <h2 id="mover-titulo" className="titulo text-lg">
            Mover plata
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            className="boton-ghost btn-icon"
            aria-label="Cerrar"
          >
            <Icono nombre="cerrar" tamano={20} />
          </button>
        </header>
        <div className="bottom-sheet-content space-y-rhythm">
          <section>
            <p className="etiqueta mb-2">De</p>
            <div className="card-flat p-card flex items-center gap-3">
              <Icono nombre="billetera" tamano={24} className="text-[var(--ink-muted)]" />
              <div>
                <p className="font-semibold">{cuentaOrigen === 'empresa' ? 'Negocio' : cuentaOrigen === 'bolsillo' ? 'Bolsillo' : 'Ahorro'}</p>
                <p className="num text-sm text-[var(--ink-muted)]">{clp(saldoOrigen)}</p>
              </div>
            </div>
          </section>

          {!destinoFijo && (
            <section>
              <p className="etiqueta mb-2">A</p>
              <div className="chip-group" role="radiogroup" aria-label="Cuenta destino">
                {CUENTAS.filter((c) => c.value !== cuentaOrigen).map((c) => (
                  <button
                    key={String(c.value)}
                    type="button"
                    role="radio"
                    aria-checked={destino === c.value}
                    onClick={() => setDestino(c.value)}
                    className={`chip ${destino === c.value ? 'chip-activo' : ''}`}
                  >
                    <Icono nombre={c.icono} tamano={16} className="mr-2" />
                    {c.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {(destino || destinoFijo) && motivosValidos.length > 0 && (
            <section>
              <p className="etiqueta mb-2">Motivo</p>
              <div className="chip-group" role="radiogroup" aria-label="Motivo de la transferencia">
                {motivosValidos.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={motivo === m.value}
                    onClick={() => setMotivo(m.value)}
                    className={`chip ${motivo === m.value ? 'chip-activo' : ''}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <p className="etiqueta mb-2">Monto</p>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9.]*"
              value={monto ? formatearMiles(soloDigitos(monto)) : ''}
              onChange={(e) => {
                const { valor: formateado, cursor } = formatearMientrasEscribe(e.target.value, e.target.selectionStart ?? 0)
                e.target.value = formateado
                setMonto(soloDigitos(formateado))
                requestAnimationFrame(() => {
                  if (e.target) e.target.setSelectionRange(cursor, cursor)
                })
              }}
              onBlur={() => {
                if (montoNum > saldoOrigen) setMonto(String(saldoOrigen))
              }}
              className={`input input-mono ${montoNum > saldoOrigen ? 'input-error' : ''}`}
              placeholder="0"
              aria-invalid={montoNum > saldoOrigen}
              disabled={cargando}
            />
            {montoNum > saldoOrigen && (
              <p className="mt-1 text-xs text-[var(--destructive)]">
                No hay suficiente saldo en {cuentaOrigen === 'empresa' ? 'Negocio' : cuentaOrigen === 'bolsillo' ? 'Bolsillo' : 'Ahorro'} ({clp(saldoOrigen)})
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Disponible: {clp(saldoOrigen)}
            </p>
          </section>

          <section>
            <p className="etiqueta mb-2">Nota (opcional)</p>
            <input
              type="text"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              className="input"
              placeholder={notaPlaceholder}
              maxLength={80}
              disabled={cargando}
            />
          </section>

          {error && (
            <div className="aviso" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCerrar}
              className="btn btn-ghost btn-lg"
              disabled={cargando}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={manejarConfirmar}
              className="btn btn-primary btn-lg"
              disabled={!valido || cargando}
            >
              {cargando ? 'Moviendo...' : `Mover ${clp(montoNum || 0)}`}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
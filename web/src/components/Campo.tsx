import type { Advertencia } from '../types'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'
import { useRef, useEffect } from 'react'
import { soloDigitos, formatearMiles, formatearMientrasEscribe } from '../formato'

export function CampoNumero({
  id,
  etiqueta,
  valor,
  onValor,
  placeholder,
  ayuda,
  min = 1,
  grande = true,
  disabled = false,
  autoFocus = false,
  error,
}: {
  id: string
  etiqueta: string
  valor: string
  onValor: (valor: string) => void
  placeholder: string
  ayuda?: string
  min?: number
  grande?: boolean
  disabled?: boolean
  autoFocus?: boolean
  error?: string
}) {
  const idAyuda = `${id}-ayuda`
  const idError = `${id}-error`
  const inputRef = useRef<HTMLInputElement>(null)

  // Formatear valor inicial si viene sin formatear
  useEffect(() => {
    if (inputRef.current && valor && !valor.includes('.')) {
      const formateado = formatearMiles(soloDigitos(valor))
      if (formateado !== valor) {
        inputRef.current.value = formateado
      }
    }
  }, [valor])

  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { valor: formateado, cursor } = formatearMientrasEscribe(e.target.value, e.target.selectionStart ?? 0)
    e.target.value = formateado
    // Enviar solo dígitos al padre
    onValor(soloDigitos(formateado))
    // Restaurar cursor
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.setSelectionRange(cursor, cursor)
      }
    })
  }

  return (
    <div className="mt-4">
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9.]*"
        min={min}
        className={`input input-mono ${grande ? 'text-mono-lg' : ''} ${error ? 'input-error' : ''}`}
        value={valor ? formatearMiles(soloDigitos(valor)) : ''}
        onChange={manejarCambio}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-describedby={`${idAyuda} ${idError}`}
        aria-invalid={!!error}
      />
      {ayuda && (
        <p id={idAyuda} className="mt-1 text-xs text-[var(--tinta-suave)]">{ayuda}</p>
      )}
      {error && (
        <p id={idError} className="mt-1 text-xs text-[var(--destructive)]" role="alert">{error}</p>
      )}
    </div>
  )
}

export function CampoTexto({
  id,
  etiqueta,
  valor,
  onValor,
  placeholder,
  ayuda,
  multilinea = false,
  autoFocus = false,
  error,
}: {
  id: string
  etiqueta: string
  valor: string
  onValor: (valor: string) => void
  placeholder: string
  ayuda?: string
  multilinea?: boolean
  autoFocus?: boolean
  error?: string
}) {
  const idAyuda = `${id}-ayuda`
  const idError = `${id}-error`
  return (
    <div className="mt-4">
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      {multilinea ? (
        <textarea
          id={id}
          className={`input min-h-[92px] py-3 ${error ? 'input-error' : ''}`}
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-describedby={`${idAyuda} ${idError}`}
          aria-invalid={!!error}
        />
      ) : (
        <input
          id={id}
          className={`input ${error ? 'input-error' : ''}`}
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-describedby={`${idAyuda} ${idError}`}
          aria-invalid={!!error}
        />
      )}
      {ayuda && (
        <p id={idAyuda} className="mt-1 text-xs text-[var(--tinta-suave)]">{ayuda}</p>
      )}
      {error && (
        <p id={idError} className="mt-1 text-xs text-[var(--destructive)]" role="alert">{error}</p>
      )}
    </div>
  )
}

export function SelectorFecha({
  valor,
  onCambio,
}: {
  valor: string
  onCambio: (fecha: string) => void
}) {
  const hoy = getHoyNegocio()
  const esHoy = !valor || valor === hoy
  const idFechaOtro = 'fecha-otro'
  const idGrupo = 'selector-fecha-grupo'
  return (
    <div className="mt-4">
      <p id={`${idGrupo}-label`} className="etiqueta mb-2">Fecha</p>
      <div
        id={idGrupo}
        className="grid grid-cols-2 gap-2"
        role="radiogroup"
        aria-labelledby={`${idGrupo}-label`}
      >
        <button
          type="button"
          role="radio"
          aria-checked={esHoy}
          className={`chip ${esHoy ? 'chip-activo' : ''}`}
          onClick={() => onCambio(hoy)}
        >
          Hoy
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!esHoy}
          className={`chip ${!esHoy ? 'chip-activo' : ''}`}
          onClick={() => {
            const entrada = document.getElementById(idFechaOtro) as HTMLInputElement | null
            entrada?.focus()
          }}
        >
          Otro
        </button>
      </div>
      <input
        id={idFechaOtro}
        type="date"
        className="input mt-2"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        aria-label="Otra fecha"
      />
    </div>
  )
}

const NOMBRES_CUENTA: Record<string, string> = {
  empresa: 'Negocio',
  bolsillo: 'Bolsillo',
  ahorro: 'Ahorro',
}

export function Advertencias({ items }: { items?: Advertencia[] }) {
  if (!items?.length) return null
  return (
    <div className="aviso mt-4 text-sm" role="status">
      <p className="font-semibold">Quedó una cuenta en negativo</p>
      <p className="mt-1">
        {items
          .map(
            (a) => `${NOMBRES_CUENTA[a.cuenta] ?? a.cuenta} por ${clp(a.saldo_clp)}`,
          )
          .join(' · ')}
        . Revisa Movimientos o registra la plata que falta.
      </p>
    </div>
  )
}

import type { Advertencia } from '../types'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'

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
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        className={`campo num ${grande ? 'text-2xl' : ''}`}
        value={valor}
        onChange={(e) => onValor(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      {ayuda && (
        <p className="mt-1 text-xs text-[var(--tinta-suave)]">{ayuda}</p>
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
}: {
  id: string
  etiqueta: string
  valor: string
  onValor: (valor: string) => void
  placeholder: string
  ayuda?: string
  multilinea?: boolean
  autoFocus?: boolean
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      {multilinea ? (
        <textarea
          id={id}
          className="campo min-h-[92px] py-3"
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
        />
      ) : (
        <input
          id={id}
          className="campo"
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
        />
      )}
      {ayuda && (
        <p className="mt-1 text-xs text-[var(--tinta-suave)]">{ayuda}</p>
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
  return (
    <div className="mt-4">
      <p className="etiqueta mb-2">Fecha</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`chip ${esHoy ? 'chip-activo' : ''}`}
          onClick={() => onCambio(hoy)}
        >
          Hoy
        </button>
        <button
          type="button"
          className={`chip ${!esHoy ? 'chip-activo' : ''}`}
          onClick={() => {
            const entrada = document.getElementById(
              'fecha-otro',
            ) as HTMLInputElement | null
            entrada?.focus()
          }}
        >
          Otro
        </button>
      </div>
      <input
        id="fecha-otro"
        type="date"
        className="campo mt-2"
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

import { type HTMLAttributes } from 'react'

export interface ChipItem<T> {
  value: T
  label: string
  /** Props extra para el botón (ej: aria-label, title) */
  extraProps?: HTMLAttributes<HTMLButtonElement>
}

interface ChipSelectorProps<T> {
  items: ChipItem<T>[]
  selected: T | null
  onSelect: (value: T) => void
  /** Clase CSS para el contenedor */
  className?: string
  /** Clase CSS para cada chip */
  chipClassName?: string
  /** Clase CSS cuando está activo */
  activeClassName?: string
  /** Si es true, permite deseleccionar haciendo click en el activo */
  allowDeselect?: boolean
  /** Etiqueta aria para el grupo (para screen readers) */
  ariaLabel?: string
}

export function ChipSelector<T>({
  items,
  selected,
  onSelect,
  className = '',
  chipClassName = 'chip',
  activeClassName = 'chip-activo',
  allowDeselect = false,
  ariaLabel = 'Opciones',
}: ChipSelectorProps<T>) {
  const estaActivo = (value: T) => selected !== null && selected === value

  return (
    <div
      className={`flex flex-wrap gap-2 ${className}`}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const activo = estaActivo(item.value)
        return (
          <button
            key={String(item.value)}
            type="button"
            role="radio"
            aria-checked={activo}
            aria-pressed={activo}
            className={`${chipClassName} ${activo ? activeClassName : ''}`}
            onClick={() => {
              if (allowDeselect && activo) {
                onSelect(null as unknown as T)
              } else {
                onSelect(item.value)
              }
            }}
            {...item.extraProps}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
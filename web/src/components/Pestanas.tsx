import { useSearchParams } from 'react-router-dom'
import { usePestana } from '../hooks/usePestana'

// Barra de pestañas de una pantalla; la elegida se guarda en ?ver=.
export function Pestanas<T extends string>({
  opciones,
  etiqueta,
  className = '',
}: {
  opciones: readonly { valor: T; nombre: string }[]
  etiqueta: string
  className?: string
}) {
  const [params, setParams] = useSearchParams()
  const actual = usePestana(opciones.map((o) => o.valor))
  return (
    <div className={`pestanas ${className}`} role="tablist" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="tab"
          aria-selected={actual === o.valor}
          className="pestana"
          onClick={() => {
            const nuevos = new URLSearchParams(params)
            nuevos.set('ver', o.valor)
            setParams(nuevos, { replace: true })
          }}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  )
}

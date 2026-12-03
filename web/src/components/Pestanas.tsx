import { useSearchParams } from 'react-router-dom'

// Barra de pestañas de una pantalla. La elegida vive en la URL (?ver=)
// para que volver atrás deje al usuario donde estaba.
export function usePestana<T extends string>(opciones: readonly T[]): T {
  const [params] = useSearchParams()
  const ver = params.get('ver') as T | null
  return ver && opciones.includes(ver) ? ver : opciones[0]
}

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

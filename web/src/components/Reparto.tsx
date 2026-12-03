import { useId } from 'react'
import { dibujoDe, useCategorias } from '../categorias'
import { Icono } from './Icono'
import type { CategoriaMonto } from '../types'
import { Monto } from './Monto'

function nombre(categoria: string): string {
  if (!categoria) return 'Otro'
  return categoria.charAt(0).toUpperCase() + categoria.slice(1)
}

/**
 * Reparto por categoría con tramas de semitono, no con un donut arcoíris.
 * Cada categoría usa un patrón distinto; en el tema mono el patrón es la
 * única diferencia visible, y por eso importa.
 */
export function Reparto({
  datos,
  vacio,
}: {
  datos: CategoriaMonto[]
  vacio: string
}) {
  const { categorias } = useCategorias()
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const total = datos.reduce((suma, d) => suma + d.monto_clp, 0)

  if (total <= 0) {
    return <p className="vacio mt-3 text-sm">{vacio}</p>
  }

  return (
    <div className="mt-3">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <pattern
            id={`${base}-0`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--ink)" strokeWidth="1.2" />
          </pattern>
          <pattern
            id={`${base}-1`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--ink)" strokeWidth="1.6" />
          </pattern>
          <pattern id={`${base}-2`} width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.1" fill="var(--ink)" />
          </pattern>
          <pattern id={`${base}-3`} width="4" height="4" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2" x2="4" y2="2" stroke="var(--ink)" strokeWidth="1" />
          </pattern>
          <pattern id={`${base}-4`} width="7" height="7" patternUnits="userSpaceOnUse">
            <path d="M0 0 7 7M7 0 0 7" stroke="var(--ink)" strokeWidth="0.8" />
          </pattern>
          <pattern
            id={`${base}-5`}
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(20)"
          >
            <line x1="0" y1="0" x2="0" y2="10" stroke="var(--ink)" strokeWidth="2" />
          </pattern>
        </defs>
      </svg>

      <ul>
        {datos.map((d, i) => {
          const parte = (100 * d.monto_clp) / total
          return (
            <li key={d.categoria} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                  <Icono
                    nombre={dibujoDe(categorias, d.categoria)}
                    tamano={18}
                    className="shrink-0"
                  />
                  <span className="truncate">{nombre(d.categoria)}</span>
                </span>
                <span className="flex shrink-0 items-baseline gap-2">
                  <span className="text-micro tinta-suave">
                    {Math.round(parte)}%
                  </span>
                  <Monto valor={d.monto_clp} className="text-mono-sm" />
                </span>
              </div>
              <svg
                className="reparto-barra mt-2"
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect width="100" height="10" fill="var(--sunken)" />
                <rect
                  width="100"
                  height="10"
                  fill={`url(#${base}-${i % 6})`}
                  transform={`scale(${Math.max(parte, 0.6) / 100} 1)`}
                />
              </svg>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

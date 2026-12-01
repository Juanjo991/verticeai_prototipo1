import type { CategoriaMonto } from '../types'
import { clp, clpCorto } from '../formato'

const COLORES = [
  'var(--action-secondary)',
  'var(--signal)',
  'var(--destructive)',
  'var(--accent-neutral)',
  'var(--pending)',
  'var(--ink-muted)',
]

function nombre(categoria: string): string {
  if (!categoria) return 'Otro'
  return categoria.charAt(0).toUpperCase() + categoria.slice(1)
}

export function GraficoDona({
  datos,
  vacio,
}: {
  datos: CategoriaMonto[]
  vacio: string
}) {
  const total = datos.reduce((suma, d) => suma + d.monto_clp, 0)

  if (total <= 0) {
    return <p className="vacio mt-3 text-sm">{vacio}</p>
  }

  let acumulado = 0
  const paradas = datos
    .map((d, i) => {
      const desde = (acumulado / total) * 100
      acumulado += d.monto_clp
      const hasta = (acumulado / total) * 100
      return `${COLORES[i % COLORES.length]} ${desde}% ${hasta}%`
    })
    .join(', ')

  return (
    <div className="mt-3 flex items-center gap-4">
      <div
        className="donut shrink-0"
        style={{ background: `conic-gradient(${paradas})` }}
        role="img"
        aria-label={`Composición: ${datos
          .map((d) => `${nombre(d.categoria)} ${clp(d.monto_clp)}`)
          .join(', ')}`}
      >
        <div className="donut-center">
          <span className="num text-xs">{clpCorto(total)}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1">
        {datos.map((d, i) => {
          const pct = Math.round((100 * d.monto_clp) / total)
          return (
            <li
              key={d.categoria}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-sm"
                  style={{ background: COLORES[i % COLORES.length] }}
                />
                <span className="truncate">{nombre(d.categoria)}</span>
              </span>
              <span className="num shrink-0 text-[var(--ink-muted)]">
                {pct}%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

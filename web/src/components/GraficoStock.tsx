import type { SerieStock } from '../types'
import { clp, gramos } from '../formato'

const MESES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

function etiqueta(periodo: string): string {
  const [, mes] = periodo.split('-')
  return MESES[Number(mes) - 1] ?? periodo
}

export function GraficoStock({ serie }: { serie: SerieStock[] }) {
  const alto = 92
  const maxGramos = Math.max(...serie.map((s) => s.gramos), 1)
  const ancho = 100 / Math.max(serie.length, 1)
  const hayDatos = serie.some((s) => s.gramos > 0)

  return (
    <div>
      <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-[var(--action-secondary)]" />
          Gramos
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-[var(--destructive)]" />
          Costo ($)
        </span>
      </div>
      {hayDatos ? (
        <svg
          viewBox={`0 0 100 ${alto}`}
          preserveAspectRatio="none"
          className="mt-2 h-24 w-full"
          role="img"
          aria-label="Stock histórico: gramos y costo"
        >
          {serie.map((s, i) => {
            const x = i * ancho
            const barra = Math.max(ancho / 3.4, 1.5)
            const altoGramos = (s.gramos / maxGramos) * alto
            const maxCosto = Math.max(...serie.map((s) => s.costo_clp), 1)
            const altoCosto = (s.costo_clp / maxCosto) * alto
            return (
              <g key={s.periodo}>
                <title>
                  {`${etiqueta(s.periodo)}: ${gramos(s.gramos)} · costo ${clp(s.costo_clp)}`}
                </title>
                <rect
                  x={x + ancho * 0.12}
                  y={alto - altoGramos}
                  width={barra}
                  height={altoGramos}
                  rx="1"
                  fill="var(--action-secondary)"
                  opacity="0.9"
                />
                <rect
                  x={x + ancho * 0.12 + barra + 1}
                  y={alto - altoCosto}
                  width={barra}
                  height={altoCosto}
                  rx="1"
                  fill="var(--destructive)"
                  opacity="0.75"
                />
              </g>
            )
          })}
        </svg>
      ) : (
        <p className="vacio mt-3 text-sm">Sin datos de stock en estos meses.</p>
      )}
      <div className="mt-1 grid text-[0.62rem] text-[var(--ink-muted)]"
           style={{ gridTemplateColumns: `repeat(${serie.length}, 1fr)` }}>
        {serie.map((s) => (
          <span key={s.periodo} className="text-center">
            {etiqueta(s.periodo)}
          </span>
        ))}
      </div>
    </div>
  )
}
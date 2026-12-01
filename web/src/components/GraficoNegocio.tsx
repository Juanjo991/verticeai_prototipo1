import type { SerieNegocio } from '../types'
import { clp, clpCorto, gramos } from '../formato'

const MESES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

function etiqueta(periodo: string): string {
  const [, mes] = periodo.split('-')
  return MESES[Number(mes) - 1] ?? periodo
}

export function GraficoNegocio({ serie }: { serie: SerieNegocio[] }) {
  const alto = 100
  const maxMonto = Math.max(...serie.map((s) => s.monto), 1)
  const maxGramos = Math.max(...serie.map((s) => s.gramos), 1)
  const ancho = 100 / Math.max(serie.length, 1)
  const barra = Math.max(ancho * 0.5, 4)
  const hayDatos = serie.some((s) => s.monto || s.gramos)
  const puntos = serie
    .map((s, i) => {
      const x = i * ancho + ancho / 2
      const y = alto - (s.gramos / maxGramos) * alto
      return `${x},${y}`
    })
    .join(' ')

  return (
    <div>
      <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-[var(--action-secondary)]" />
          Ventas
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-3 bg-[var(--signal)]" />
          Gramos
        </span>
      </div>
      {hayDatos ? (
        <svg
          viewBox={`0 0 ${alto} ${alto}`}
          preserveAspectRatio="none"
          className="mt-2 h-36 w-full"
          role="img"
          aria-label="Ventas en pesos y gramos vendidos de los últimos meses"
        >
          <line
            x1="0"
            y1={alto}
            x2="100"
            y2={alto}
            stroke="var(--border)"
            strokeWidth="0.6"
            vectorEffect="non-scaling-stroke"
          />
          {serie.map((s, i) => {
            const x = i * ancho + ancho / 2 - barra / 2
            const altoBarra = (s.monto / maxMonto) * alto
            return (
              <g key={s.periodo}>
                <title>
                  {`${etiqueta(s.periodo)}: ventas ${clp(s.monto)} · ${gramos(s.gramos)} · ganancia ${clp(s.ganancia)}`}
                </title>
                <rect
                  x={x}
                  y={alto - altoBarra}
                  width={barra}
                  height={altoBarra}
                  fill="var(--action-secondary)"
                  opacity={i === serie.length - 1 ? 0.95 : 0.62}
                />
              </g>
            )
          })}
          <polyline
            points={puntos}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <p className="vacio mt-3 text-sm">Sin ventas en estos meses.</p>
      )}
      <div
        className="mt-1 grid text-[0.62rem] text-[var(--ink-muted)]"
        style={{ gridTemplateColumns: `repeat(${serie.length}, 1fr)` }}
      >
        {serie.map((s, i) => (
          <span key={s.periodo} className="text-center">
            <span
              className={
                i === serie.length - 1
                  ? 'block font-semibold text-[var(--ink)]'
                  : 'block'
              }
            >
              {etiqueta(s.periodo)}
            </span>
            <span className="mt-0.5 block text-[0.56rem] text-[var(--ink-muted)]">
              {s.monto > 0 ? clpCorto(s.monto) : ''}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

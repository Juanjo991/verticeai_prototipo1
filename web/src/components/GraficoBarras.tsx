import type { BilleteraSerie } from '../types'
import { clp } from '../formato'

const MESES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

function etiqueta(periodo: string): string {
  const [, mes] = periodo.split('-')
  return MESES[Number(mes) - 1] ?? periodo
}

export function GraficoBarras({ serie }: { serie: BilleteraSerie[] }) {
  const alto = 92
  const max = Math.max(
    ...serie.flatMap((s) => [s.entradas_clp, s.salidas_clp]),
    1,
  )
  const ancho = 100 / Math.max(serie.length, 1)
  const hayDatos = serie.some((s) => s.entradas_clp || s.salidas_clp)

  return (
    <div>
      <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-[var(--signal)]" />
          Entradas
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm bg-[var(--destructive)]" />
          Salidas
        </span>
      </div>
      {hayDatos ? (
        <svg
          viewBox={`0 0 100 ${alto}`}
          preserveAspectRatio="none"
          className="mt-2 h-24 w-full"
          role="img"
          aria-label="Entradas y salidas de los últimos meses"
        >
          {serie.map((s, i) => {
            const x = i * ancho
            const barra = Math.max(ancho / 3.4, 1.5)
            const altoEntrada = (s.entradas_clp / max) * alto
            const altoSalida = (s.salidas_clp / max) * alto
            return (
              <g key={s.periodo}>
                <title>
                  {`${etiqueta(s.periodo)}: entradas ${clp(s.entradas_clp)} · salidas ${clp(s.salidas_clp)}`}
                </title>
                <rect
                  x={x + ancho * 0.12}
                  y={alto - altoEntrada}
                  width={barra}
                  height={altoEntrada}
                  rx="1"
                  fill="var(--signal)"
                  opacity="0.9"
                />
                <rect
                  x={x + ancho * 0.12 + barra + 1}
                  y={alto - altoSalida}
                  width={barra}
                  height={altoSalida}
                  rx="1"
                  fill="var(--destructive)"
                  opacity="0.75"
                />
              </g>
            )
          })}
        </svg>
      ) : (
        <p className="vacio mt-3 text-sm">Sin movimientos en estos meses.</p>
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

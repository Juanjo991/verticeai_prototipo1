import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, cacheLeer, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Esqueleto } from '../components/Esqueleto'
import { GraficoStock } from '../components/GraficoStock'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { clp, gramos, mesCorto, porcentaje } from '../formato'
import type { SerieStock } from '../types'

export function Stock() {
  const [serie, setSerie] = useState<SerieStock[]>(() =>
    cacheLeer<SerieStock[]>('/stock/serie') ?? [],
  )
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(() => {
    setCargando(true)
    setError('')
    api
      .stockSerie()
      .then((r) => {
        setSerie(r.items)
        setError('')
      })
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar el histórico de stock.',
        )
      })
      .finally(() => setCargando(false))
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  useRefrescarAlVolver(cargar)

  if (cargando && !serie.length) {
    return (
      <div className="py-8">
        <Esqueleto className="h-4 w-28" />
        <Esqueleto className="mt-4 h-12 w-2/3" />
        <Esqueleto className="mt-3 h-3 w-1/2" />
        <Esqueleto className="mt-6 h-48 w-full" />
      </div>
    )
  }

  if (error && !serie.length) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={cargar}
      />
    )
  }

  const actual = serie[serie.length - 1]
  const costoPromedioActual = actual?.gramos > 0 ? actual.costo_clp / actual.gramos : 0
  const ventaReferencia = actual?.precio_referencia_gramo ?? 0

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="boton flex items-center gap-2 px-3">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
      </header>

      <div className="mt-6">
        <p className="etiqueta">Stock histórico</p>
        <h1 className="titulo mt-1 text-3xl">Variación de precio y cantidad</h1>
        <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
          Cada compra entra como un lote con su costo (FIFO). El precio de venta es la referencia.
        </p>
      </div>

      {actual && (
        <section className="mt-6">
          <h2 className="titulo text-xl">Situación actual</h2>
          <div className="metrica-grid mt-3">
            <div className="metrica">
              <p className="etiqueta">Gramos</p>
              <p className="num mt-1 text-lg">{gramos(actual.gramos)}</p>
              <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
                {mesCorto(actual.periodo)}
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Costo promedio</p>
              <p className="num mt-1 text-lg">{clp(Math.round(costoPromedioActual))}/g</p>
              <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
                {clp(actual.costo_clp)} total
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Precio referencia</p>
              <p className="num mt-1 text-lg">{clp(ventaReferencia)}/g</p>
              <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
                Valorización {clp(actual.gramos * ventaReferencia)}
              </p>
            </div>
            <div className="metrica">
              <p className="etiqueta">Margen estimado</p>
              <p className="num mt-1 text-lg">
                {costoPromedioActual > 0
                  ? `${porcentaje(((ventaReferencia - costoPromedioActual) / costoPromedioActual))}%`
                  : '—'}
              </p>
              <p className="mt-1 text-[0.68rem] text-[var(--tinta-suave)]">
                Referencia vs costo promedio
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="fila">
          <h2 className="etiqueta">Últimos 6 meses</h2>
          <span className="etiqueta">Gramos y costo promedio</span>
        </div>
        <GraficoStock serie={serie} />
      </section>

      <section className="mt-6">
        <h2 className="titulo text-xl">Detalle por mes</h2>
        <div className="mt-3 border-y border-[var(--linea)]">
          {serie.map((s) => {
            const costoPromedio = s.gramos > 0 ? s.costo_clp / s.gramos : 0
            const margen = costoPromedio > 0 && s.precio_referencia_gramo > 0
              ? ((s.precio_referencia_gramo - costoPromedio) / costoPromedio) * 100
              : 0
            return (
              <div
                key={s.periodo}
                className="fila-libro flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{mesCorto(s.periodo)}</p>
                  <p className="text-xs text-[var(--tinta-suave)]">
                    {gramos(s.gramos)} · Costo prom. {clp(Math.round(costoPromedio))}/g
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-sm">{clp(s.costo_clp)}</p>
                  <p className="text-xs text-[var(--tinta-suave)]">
                    Ref: {clp(s.precio_referencia_gramo)}/g
                    {margen > 0 && ` · +${porcentaje(margen / 100)}`}
                  </p>
                </div>
              </div>
            )
          })}
          {serie.length === 0 && (
            <p className="vacio py-6 text-center">Sin datos de stock histórico.</p>
          )}
        </div>
      </section>
    </div>
  )
}
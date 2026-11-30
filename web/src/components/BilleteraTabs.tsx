import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChipSelector } from './ChipSelector'
import { Icono } from './Icono'
import type { BilleteraResumen } from '../types'
import { clp } from '../formato'
import { GraficoDona } from './GraficoDona'

type TabBolsillo = 'resumen' | 'gastos' | 'ingresos' | 'movimientos'

interface BilleteraTabsProps {
  datos: BilleteraResumen
  onMoverPlata: (origen?: string, destino?: string) => void
  onAbrirGasto: () => void
  onAbrirIngreso: () => void
}

const TABS: { value: TabBolsillo; label: string; icono: 'casa' | 'reloj' | 'gasto' | 'compra' }[] = [
  { value: 'resumen', label: 'Resumen', icono: 'casa' },
  { value: 'gastos', label: 'Gastos', icono: 'gasto' },
  { value: 'ingresos', label: 'Ingresos', icono: 'compra' },
  { value: 'movimientos', label: 'Movimientos', icono: 'reloj' },
]

export function BilleteraTabs({
  datos,
  onMoverPlata,
  onAbrirGasto,
  onAbrirIngreso,
}: BilleteraTabsProps) {
  const [tabActivo, setTabActivo] = useState<TabBolsillo>('resumen')
  const [composicionTipo, setComposicionTipo] = useState<'gastos' | 'ingresos'>('gastos')

  const composicion = datos.personal_categorias?.[composicionTipo] ?? []

  function renderTab(): ReactNode {
    switch (tabActivo) {
      case 'resumen':
        return (
          <>
            <section className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onAbrirGasto}
                className="boton flex items-center justify-center gap-2 text-sm"
              >
                <Icono nombre="gasto" tamano={16} className="text-[var(--destructive)]" />
                Gasto
              </button>
              <button
                type="button"
                onClick={onAbrirIngreso}
                className="boton flex items-center justify-center gap-2 text-sm"
              >
                <Icono nombre="mas" tamano={16} className="text-[var(--positive)]" />
                Ingreso
              </button>
              <button
                type="button"
                onClick={() => onMoverPlata('bolsillo', 'ahorro')}
                className="boton col-span-2 flex items-center justify-center gap-2 text-sm"
              >
                <Icono nombre="billetera" tamano={16} />
                Ahorrar
              </button>
            </section>

            <section className="mt-6">
              <h2 className="titulo text-xl">Composición del mes</h2>
              <ChipSelector<'gastos' | 'ingresos'>
                items={[
                  { value: 'gastos', label: 'Gastos' },
                  { value: 'ingresos', label: 'Ingresos' },
                ]}
                selected={composicionTipo}
                onSelect={setComposicionTipo}
              />
              <GraficoDona
                datos={composicion}
                vacio={
                  composicionTipo === 'gastos'
                    ? 'Sin gastos personales este mes.'
                    : 'Sin ingresos personales este mes.'
                }
              />
            </section>
          </>
        )

      case 'gastos':
        return (
          <section className="mt-5">
            <div className="fila mb-2">
              <h2 className="titulo text-xl">Gastos del mes</h2>
              <button
                type="button"
                onClick={onAbrirGasto}
                className="boton-sm flex items-center gap-1 px-2"
              >
                <Icono nombre="mas" tamano={14} />
                Nuevo
              </button>
            </div>
            {composicion.length === 0 ? (
              <p className="vacio">Sin gastos personales este mes.</p>
            ) : (
              <ul className="border-y border-[var(--linea)]">
                {composicion.map((c) => (
                  <li key={c.categoria} className="fila-libro flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{c.categoria}</p>
                    </div>
                    <p className="num shrink-0 text-sm text-[var(--destructive)]">
                      −{clp(c.monto_clp)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )

      case 'ingresos':
        return (
          <section className="mt-5">
            <div className="fila mb-2">
              <h2 className="titulo text-xl">Ingresos del mes</h2>
              <button
                type="button"
                onClick={onAbrirIngreso}
                className="boton-sm flex items-center gap-1 px-2"
              >
                <Icono nombre="mas" tamano={14} />
                Nuevo
              </button>
            </div>
            {composicion.length === 0 ? (
              <p className="vacio">Sin ingresos personales este mes.</p>
            ) : (
              <ul className="border-y border-[var(--linea)]">
                {composicion.map((c) => (
                  <li key={c.categoria} className="fila-libro flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{c.categoria}</p>
                    </div>
                    <p className="num shrink-0 text-sm text-[var(--positive)]">
                      +{clp(c.monto_clp)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )

      case 'movimientos':
        return (
          <section className="mt-5">
            <div className="fila mb-2">
              <h2 className="titulo text-xl">Movimientos</h2>
              <Link
                to="/movimientos"
                className="inline-flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-4"
              >
                Ver todo
              </Link>
            </div>
            {datos.movimientos.length === 0 ? (
              <p className="vacio">Todavía no hay movimientos en esta billetera.</p>
            ) : (
              <ul className="border-y border-[var(--linea)]">
                {datos.movimientos.map((m) => (
                  <li
                    key={`${m.tipo}-${m.origen_id}`}
                    className="fila-libro flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{m.detalle}</p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {m.fecha}
                      </p>
                    </div>
                    <p
                      className={`num shrink-0 text-sm ${
                        m.signo > 0 ? 'text-[var(--positive)]' : 'text-[var(--destructive)]'
                      }`}
                    >
                      {m.signo > 0 ? '+' : '−'}{clp(m.monto_clp)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
    }
  }

  return (
    <div className="aparece pb-10">
      <ChipSelector<TabBolsillo>
        items={TABS}
        selected={tabActivo}
        onSelect={setTabActivo}
        className="gap-1"
        chipClassName="text-[0.68rem] px-3"
      />
      {renderTab()}
    </div>
  )
}
import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { IndicadorPendientes } from './IndicadorPendientes'
import { Navegacion } from './Navegacion'

// Rutas que son "modales de acción" — no muestran nav inferior
const RUTAS_SIN_NAV = new Set([
  '/vender',
  '/consumo',
  '/comprar',
  '/gasto',
  '/ajuste',
  '/pedidos/nuevo',
])

// Rutas que son "modales de acción" con patrón /pedidos/:id/editar
const PATRONES_SIN_NAV = [
  /^\/pedidos\/\d+\/editar$/,
]

export function Marco({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()

  const sinNav =
    RUTAS_SIN_NAV.has(pathname) ||
    PATRONES_SIN_NAV.some((patron) => patron.test(pathname))

  return (
    <>
      <main className={sinNav ? 'tapa tapa-sin-nav' : 'tapa'}>
        <IndicadorPendientes />
        {children}
      </main>
      {!sinNav && <Navegacion />}
    </>
  )
}
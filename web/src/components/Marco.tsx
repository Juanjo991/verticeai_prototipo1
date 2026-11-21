import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Navegacion } from './Navegacion'

export function Marco({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const sinNav = pathname === '/vender'
  return (
    <>
      <main className={sinNav ? 'tapa tapa-sin-nav' : 'tapa'}>{children}</main>
      {!sinNav && <Navegacion />}
    </>
  )
}
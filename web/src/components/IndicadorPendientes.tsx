import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { suscribirCola } from '../offlineQueue'

// Aviso fijo arriba de toda la app cuando hay operaciones sin enviar.
// Vive en Marco, así se ve también en las pantallas sin nav (Vender, Gasto…).
export function IndicadorPendientes() {
  const [pendientes, setPendientes] = useState(0)
  const { pathname } = useLocation()

  useEffect(() => suscribirCola(setPendientes), [])

  if (pendientes === 0 || pathname === '/pendientes') return null

  return (
    <Link
      to="/pendientes"
      className="indicador-pendientes"
      role="status"
    >
      <span className="indicador-pendientes-numero" aria-hidden="true">
        {pendientes}
      </span>
      <span>
        {pendientes === 1
          ? '1 operación pendiente por enviar'
          : `${pendientes} operaciones pendientes por enviar`}{' '}
        — revisar
      </span>
    </Link>
  )
}

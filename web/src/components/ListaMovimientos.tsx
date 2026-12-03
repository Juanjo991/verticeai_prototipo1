import { Link } from 'react-router-dom'
import { fechaCorta } from '../formato'
import type { BilleteraMovimiento } from '../types'
import { Icono } from './Icono'
import { Monto } from './Monto'

export function ListaMovimientos({
  movimientos,
  vacio,
}: {
  movimientos: BilleteraMovimiento[]
  vacio: string
}) {
  if (movimientos.length === 0) {
    return <p className="vacio mt-3">{vacio}</p>
  }
  return (
    <ul className="mt-1">
      {movimientos.map((m) => (
        <li key={`${m.tipo}-${m.origen_id}`}>
          <Link to={`/movimientos/${m.tipo}/${m.origen_id}`} className="fila-dato">
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">
                {m.detalle}
              </span>
              <span className="block text-micro tinta-suave">
                {fechaCorta(m.fecha)}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <Monto
                valor={m.monto_clp}
                signo={m.signo > 0 ? '+' : '−'}
                className="text-mono-sm"
              />
              <Icono nombre="flecha" tamano={16} className="tinta-tenue" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

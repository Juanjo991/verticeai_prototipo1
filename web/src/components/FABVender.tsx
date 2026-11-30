import { Link } from 'react-router-dom'
import { Icono } from './Icono'

interface FABVenderProps {
  className?: string
}

export function FABVender({ className = '' }: FABVenderProps) {
  return (
    <Link
      to="/vender"
      className={`fab-vender ${className}`}
      aria-label="Vender tabaco"
    >
      <Icono nombre="mas" tamano={22} />
      Vender
    </Link>
  )
}
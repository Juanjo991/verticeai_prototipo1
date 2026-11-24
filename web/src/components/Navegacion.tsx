import { NavLink } from 'react-router-dom'
import { Icono } from './Icono'

export function Navegacion() {
  return (
    <nav className="nav-inferior" aria-label="Navegación principal">
      <NavLink
        to="/"
        end
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="casa" tamano={21} />
        <span>Inicio</span>
      </NavLink>
      <NavLink
        to="/movimientos"
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="reloj" tamano={21} />
        <span>Movimientos</span>
      </NavLink>
      <NavLink
        to="/billeteras/empresa"
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="billetera" tamano={21} />
        <span>Negocio</span>
      </NavLink>
      <NavLink
        to="/ajustes"
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="tuerca" tamano={21} />
        <span>Ajustes</span>
      </NavLink>
    </nav>
  )
}

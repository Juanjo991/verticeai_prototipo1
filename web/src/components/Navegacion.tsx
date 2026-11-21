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
      <NavLink to="/vender" className="nav-boton" aria-label="Vender">
        {({ isActive }) => (
          <span className="nav-vender" data-active={isActive}>
            <Icono nombre="mas" tamano={26} />
          </span>
        )}
      </NavLink>
      <NavLink
        to="/cuentas"
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="billetera" tamano={21} />
        <span>Cuentas</span>
      </NavLink>
      <NavLink
        to="/clientes"
        className={({ isActive }) => (isActive ? 'nav-boton nav-activo' : 'nav-boton')}
      >
        <Icono nombre="gente" tamano={21} />
        <span>Clientes</span>
      </NavLink>
    </nav>
  )
}
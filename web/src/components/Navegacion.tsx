import { NavLink } from 'react-router-dom'
import { Icono } from './Icono'

export function Navegacion() {
  return (
    <nav className="nav-inferior" aria-label="Navegación principal">
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `nav-boton ${isActive ? 'nav-activo' : ''}`
        }
      >
        <Icono nombre="casa" tamano={20} />
        <span>Inicio</span>
      </NavLink>
      <NavLink
        to="/billeteras/empresa"
        className={({ isActive }) =>
          `nav-boton ${isActive ? 'nav-activo' : ''}`
        }
      >
        <Icono nombre="trebol" tamano={20} />
        <span>Negocio</span>
      </NavLink>
      <NavLink
        to="/billeteras/bolsillo"
        className={({ isActive }) =>
          `nav-boton ${isActive ? 'nav-activo' : ''}`
        }
      >
        <Icono nombre="billetera" tamano={20} />
        <span>Bolsillo</span>
      </NavLink>
      <NavLink
        to="/ajustes"
        className={({ isActive }) =>
          `nav-boton ${isActive ? 'nav-activo' : ''}`
        }
      >
        <Icono nombre="tuerca" tamano={20} />
        <span>Ajustes</span>
      </NavLink>
    </nav>
  )
}
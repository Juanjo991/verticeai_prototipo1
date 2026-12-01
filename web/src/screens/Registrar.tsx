import { Link } from 'react-router-dom'
import { Icono } from '../components/Icono'

const ACCIONES = [
  {
    ruta: '/comprar',
    icono: 'compra' as const,
    titulo: 'Comprar stock',
    detalle: 'Entra stock y sale plata.',
    color: 'var(--action-secondary)',
  },
  {
    ruta: '/gasto',
    icono: 'gasto' as const,
    titulo: 'Gasto',
    detalle: 'Transporte, packaging u otro.',
    color: 'var(--destructive)',
  },
  {
    ruta: '/ajuste',
    icono: 'ajuste' as const,
    titulo: 'Ajuste de stock',
    detalle: 'Subió o bajó el stock.',
    color: 'var(--ink)',
  },
  {
    ruta: '/pedidos',
    icono: 'pedido' as const,
    titulo: 'Pedidos',
    detalle: 'Lo que te encargaron.',
    color: 'var(--signal)',
  },
]

export function Registrar() {
  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-md btn-outline">
          Inicio
        </Link>
        <p className="etiqueta">Negocio</p>
      </header>

      <h1 className="text-h2 mt-6">¿Qué quieres registrar?</h1>
      <p className="mt-2 max-w-[32ch] text-sm text-[var(--ink-muted)]">
        Todo lo del negocio, en un solo lugar.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        {ACCIONES.map((accion) => (
          <Link
            key={accion.ruta}
            to={accion.ruta}
            className="card block p-4 transition active:translate-y-px"
          >
            <span
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--surface-raised)]"
              style={{ background: accion.color }}
            >
              <Icono nombre={accion.icono} tamano={21} />
            </span>
            <p className="text-h3 mt-4">{accion.titulo}</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {accion.detalle}
            </p>
          </Link>
        ))}
      </div>

      <Link
        to="/vender"
        className="btn btn-primary btn-lg mt-6 w-full flex items-center justify-between px-5"
      >
        <span>Ir a Vender</span>
        <Icono nombre="flecha" tamano={20} />
      </Link>
    </div>
  )
}

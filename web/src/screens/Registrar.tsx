import { Link } from 'react-router-dom'
import { Icono } from '../components/Icono'

const ACCIONES = [
  {
    ruta: '/comprar',
    icono: 'compra' as const,
    titulo: 'Comprar stock',
    detalle: 'Entra mercadería y sale plata.',
    color: 'var(--tabaco)',
  },
  {
    ruta: '/gasto',
    icono: 'gasto' as const,
    titulo: 'Gasto',
    detalle: 'Transporte, packaging u otro.',
    color: 'var(--oxido)',
  },
  {
    ruta: '/ajuste',
    icono: 'ajuste' as const,
    titulo: 'Ajuste',
    detalle: 'Merma, consumo o sobrante.',
    color: 'var(--tinta)',
  },
  {
    ruta: '/pedidos',
    icono: 'pedido' as const,
    titulo: 'Pedidos',
    detalle: 'Lo que te encargaron.',
    color: 'var(--verde)',
  },
]

export function Registrar() {
  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="boton px-3">
          Inicio
        </Link>
        <p className="etiqueta">Registrar</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">¿Qué pasó?</h1>
      <p className="mt-2 max-w-[32ch] text-sm text-[var(--tinta-suave)]">
        Elige lo que quieres anotar. Las ventas se registran desde Vender.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        {ACCIONES.map((accion) => (
          <Link
            key={accion.ruta}
            to={accion.ruta}
            className="tarjeta block p-4 transition active:translate-y-px"
          >
            <span
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--paper)]"
              style={{ background: accion.color }}
            >
              <Icono nombre={accion.icono} tamano={21} />
            </span>
            <p className="titulo mt-4 text-lg leading-tight">{accion.titulo}</p>
            <p className="mt-1 text-xs text-[var(--tinta-suave)]">
              {accion.detalle}
            </p>
          </Link>
        ))}
      </div>

      <Link
        to="/vender"
        className="boton boton-verde mt-6 flex w-full items-center justify-between px-5"
      >
        <span>Ir a Vender</span>
        <Icono nombre="flecha" tamano={20} />
      </Link>
    </div>
  )
}

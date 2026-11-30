import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { Icono } from '../components/Icono'
import { clp, fechaCorta, textoEntrega } from '../formato'
import type { ClienteDetalle as DatosCliente, HistorialCliente } from '../types'
import { getHoyNegocio, sumarMeses } from '../tiempo'

function estadoVenta(item: HistorialCliente): string {
  if (item.estado === 'borrador') return 'Sin confirmar'
  if (item.saldo > 0) return 'Fiada'
  return 'Pagada'
}

type PeriodoFiltro = '1m' | '3m' | '6m' | 'total'

const PERIODOS: { value: PeriodoFiltro; label: string }[] = [
  { value: '1m', label: '1 mes' },
  { value: '3m', label: '3 meses' },
  { value: '6m', label: '6 meses' },
  { value: 'total', label: 'Total' },
]

export function ClienteDetalle() {
  const { id = '' } = useParams()
  const numero = Number(id)
  const [datos, setDatos] = useState<DatosCliente | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('3m')

  useEffect(() => {
    if (!Number.isInteger(numero) || numero <= 0) {
      setError('Ese cliente no existe.')
      setCargando(false)
      return
    }
    api
      .cliente(numero)
      .then(setDatos)
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar la ficha del cliente.',
        )
      })
      .finally(() => setCargando(false))
  }, [numero])

  if (cargando) {
    return <p className="etiqueta py-10">Cargando cliente…</p>
  }

  if (error || !datos) {
    return (
      <EstadoError
        mensaje={error || 'No encontré ese cliente.'}
        onReintentar={() => location.reload()}
      >
        <Link to="/clientes" className="btn btn-ghost btn-sm mt-3 block text-center">
          Volver a Clientes
        </Link>
      </EstadoError>
    )
  }

  const persona = datos.persona
  const resumen = datos.resumen
  const deuda = resumen?.deuda_clp ?? 0
  const historial = datos.historial ?? []

  // Filtrar historial por período
  const hoy = getHoyNegocio()
  const historialFiltrado = historial.filter((item) => {
    if (periodo === 'total') return true
    const meses = periodo === '1m' ? 1 : periodo === '3m' ? 3 : 6
    const limite = sumarMeses(hoy, -meses)
    return item.fecha >= limite
  })

  // Calcular total cobrado en el período (pagos de ventas confirmadas)
  const totalCobradoPeriodo = historialFiltrado
    .filter((item) => item.estado === 'confirmada')
    .reduce((acc, item) => acc + (item.monto_clp - item.saldo), 0)

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/clientes" className="btn btn-ghost btn-icon" aria-label="Volver a Clientes">
          <Icono nombre="atras" tamano={18} />
        </Link>
        <p className="etiqueta">Ficha</p>
      </header>

      <div className="mt-6">
        <h1 className="titulo text-3xl">{persona.alias}</h1>
        <p className="mt-1 text-sm text-[var(--tinta-suave)]">
          {[persona.origen, persona.contacto].filter(Boolean).join(', ') ||
            'Sin origen ni contacto'}
        </p>
      </div>

      <div className="metrica-grid mt-5">
        <div className="metrica">
          <p className="etiqueta">Compras</p>
          <p className="num mt-1 text-lg">{resumen?.compras ?? 0}</p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Ticket promedio</p>
          <p className="num mt-1 text-lg">
            {clp(resumen?.ticket_promedio ?? 0)}
          </p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Deuda</p>
          <p
            className={`num mt-1 text-lg ${
              deuda > 0 ? 'text-[var(--oxido)]' : ''
            }`}
          >
            {clp(deuda)}
          </p>
        </div>
        <div className="metrica">
          <p className="etiqueta">Total cobrado</p>
          <p className="num mt-1 text-lg">{clp(totalCobradoPeriodo)}</p>
          <div className="mt-2 flex gap-1 flex-wrap" role="group" aria-label="Filtrar por período">
            {PERIODOS.map((p) => (
              <button
                key={p.value}
                type="button"
                className={`btn btn-sm ${periodo === p.value ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setPeriodo(p.value)}
                aria-pressed={periodo === p.value}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        {deuda > 0 && (
          <Link
            to={`/cobrar?persona=${persona.id}`}
            state={{
              volver: {
                ruta: `/clientes/${persona.id}`,
                etiqueta: 'Cliente',
              },
            }}
            className="btn btn-primary btn-sm flex items-center justify-center"
          >
            Cobrar
          </Link>
        )}
        <Link
          to="/vender"
          state={{
            volver: {
              ruta: `/clientes/${persona.id}`,
              etiqueta: 'Cliente',
            },
            cliente: { persona_id: persona.id, alias: persona.alias },
          }}
          className={`btn btn-primary btn-sm flex items-center justify-center ${
            deuda > 0 ? '' : 'col-span-2'
          }`}
        >
          Vender
        </Link>
      </div>

      <section className="mt-6">
        <h2 className="titulo text-xl">Historial</h2>
        {historialFiltrado.length === 0 ? (
          <p className="vacio mt-2 text-sm">
            {historial.length === 0
              ? 'Todavía no tiene ventas ni pedidos.'
              : 'Sin movimientos en este período.'}
          </p>
        ) : (
          <ul className="mt-2 border-y border-[var(--linea)]">
            {historialFiltrado.map((item) => {
              const esPedido = item.estado === 'borrador'
              const ruta = esPedido
                ? `/pedidos/${item.id}`
                : `/movimientos/venta/${item.id}`
              return (
                <li key={`${item.estado}-${item.id}`}>
                  <Link
                    to={ruta}
                    className="fila-libro flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {esPedido ? 'Pedido' : 'Venta'}:{' '}
                        {fechaCorta(item.fecha)}
                      </p>
                      <p className="text-xs text-[var(--tinta-suave)]">
                        {estadoVenta(item)}
                        {esPedido && item.fecha_entrega
                          ? `, entrega ${textoEntrega(item.fecha_entrega)}`
                          : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="num text-sm">{clp(item.monto_clp)}</p>
                      {item.saldo > 0 && !esPedido && (
                        <p className="text-xs text-[var(--oxido)]">
                          debe {clp(item.saldo)}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

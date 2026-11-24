import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { CampoTexto } from '../components/Campo'
import { Icono } from '../components/Icono'
import {
  clp,
  fechaCorta,
  gramos,
  textoEntrega,
} from '../formato'
import type {
  Apertura,
  VentaCreada,
  VentaDetalle,
} from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const PAGOS = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'fiado', etiqueta: 'Fiado' },
]

export function PedidoDetalle() {
  const { id } = useParams()
  const pedidoId = Number(id)
  const [pedido, setPedido] = useState<VentaDetalle | null>(null)
  const [apertura, setApertura] = useState<Apertura | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [pago, setPago] = useState('efectivo')
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [confirmada, setConfirmada] = useState<VentaCreada | null>(null)
  const [errorConfirmar, setErrorConfirmar] = useState('')
  const [motivoDescarte, setMotivoDescarte] = useState('Pedido cancelado')
  const [claveDescarte, setClaveDescarte] = useState<string | null>(null)
  const [descartando, setDescartando] = useState(false)
  const [descartado, setDescartado] = useState(false)
  const [errorDescarte, setErrorDescarte] = useState('')

  useEffect(() => {
    Promise.all([
      api.venta(pedidoId),
      api.apertura().catch(() => null),
    ])
      .then(([v, a]) => {
        setPedido(v)
        setApertura(a)
        setError('')
      })
      .catch((ex) => {
        setError(
          ex instanceof HttpError ? ex.message : 'No pude cargar el pedido.',
        )
      })
      .finally(() => setCargando(false))
  }, [pedidoId])

  if (cargando) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando pedido…</p>
      </div>
    )
  }

  if (error || !pedido) {
    return (
      <div className="py-10">
        <p className="aviso">{error || 'No encontré ese pedido.'}</p>
        <Link to="/pedidos" className="boton mt-4 block text-center">
          Volver a Pedidos
        </Link>
      </div>
    )
  }

  if (descartado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link to="/pedidos" className="boton flex items-center gap-2 px-3">
            <Icono nombre="atras" tamano={18} />
            Pedidos
          </Link>
          <p className="etiqueta">Pedido descartado</p>
        </header>
        <div className="mt-10">
          <p className="etiqueta">Quedó anulado</p>
          <h1 className="titulo mt-2 text-3xl">Pedido descartado.</h1>
          <p className="mt-2 text-sm text-[var(--tinta-suave)]">
            No se borró: quedó anulado con el motivo.
          </p>
          <Link to="/pedidos" className="boton mt-6 block text-center">
            Volver a Pedidos
          </Link>
        </div>
      </div>
    )
  }

  if (confirmada) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link to="/pedidos" className="boton flex items-center gap-2 px-3">
            <Icono nombre="atras" tamano={18} />
            Pedidos
          </Link>
          <p className="etiqueta">Venta confirmada</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Venta {confirmada.numero_mes} del mes</p>
          <h1 className="titulo mt-2 text-[3rem]">{clp(confirmada.monto_clp)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {gramos(confirmada.gramos)} · {pedido.alias || 'Sin cliente'}
          </p>
        </div>

        <div className="tarjeta mt-6 p-4">
          <div className="fila">
            <span className="etiqueta">Costo</span>
            <span className="num">{clp(confirmada.costo_total_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Margen</span>
            <span className="num">{clp(confirmada.margen_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Stock actualizado</span>
            <span className="num">{gramos(confirmada.stock_despues_gramos)}</span>
          </div>
        </div>

        {confirmada.excede_stock && (
          <p className="aviso mt-3 text-sm">
            El stock quedó negativo. Revisa si falta anotar una compra o un
            ajuste.
          </p>
        )}
        {!confirmada.hay_costo && (
          <p className="aviso mt-3 text-sm">
            Esta venta se guardó sin costo cargado; el margen no es confiable.
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-2">
          <Link
            to={`/movimientos/venta/${pedidoId}`}
            className="boton boton-verde flex items-center justify-center"
          >
            Ver movimiento
          </Link>
          <Link to="/pedidos" className="boton flex items-center justify-center">
            Pedidos
          </Link>
        </div>
      </div>
    )
  }

  if (pedido.estado !== 'borrador') {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link to="/pedidos" className="boton flex items-center gap-2 px-3">
            <Icono nombre="atras" tamano={18} />
            Pedidos
          </Link>
          <p className="etiqueta">Pedido</p>
        </header>
        <div className="mt-10">
          <p className="etiqueta">
            {pedido.estado === 'anulada' ? 'Anulado' : 'Confirmado'}
          </p>
          <h1 className="titulo mt-2 text-3xl">
            {pedido.estado === 'anulada'
              ? 'Este pedido quedó anulado.'
              : 'Este pedido ya es una venta.'}
          </h1>
          <p className="mt-2 text-sm text-[var(--tinta-suave)]">
            {clp(pedido.monto_clp)} · {gramos(pedido.gramos)}
          </p>
          {pedido.motivo_anulacion && (
            <p className="aviso mt-4 text-sm">
              Motivo: {pedido.motivo_anulacion}
            </p>
          )}
          <Link
            to={pedido.estado === 'confirmada'
              ? `/movimientos/venta/${pedidoId}`
              : '/pedidos'}
            className="boton mt-6 block text-center"
          >
            {pedido.estado === 'confirmada' ? 'Ver movimiento' : 'Volver a Pedidos'}
          </Link>
        </div>
      </div>
    )
  }

  async function confirmar() {
    setConfirmando(true)
    setErrorConfirmar('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    await ejecutarEscritura<VentaCreada>(
      () => api.confirmarPedido(pedidoId, { forma_pago: pago }, clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/pedidos/${pedidoId}/confirmar`,
        cuerpo: { forma_pago: pago },
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setConfirmada(r)
        },
        onError: (ex) => {
          setErrorConfirmar(ex instanceof HttpError ? ex.message : 'No pude confirmar el pedido.')
        },
      }
    )

    setConfirmando(false)
  }

  async function descartar() {
    if (!motivoDescarte.trim()) {
      setErrorDescarte('Escribe el motivo para descartar el pedido.')
      return
    }
    setDescartando(true)
    setErrorDescarte('')
    const clave = claveDescarte ?? crypto.randomUUID()
    setClaveDescarte(clave)

    await ejecutarEscritura<unknown>(
      () => api.anular('venta', pedidoId, motivoDescarte.trim(), clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/movimientos/venta/${pedidoId}/anular`,
        cuerpo: { motivo: motivoDescarte.trim() },
        claveIdempotencia: clave,
        onExito: () => {
          setClaveDescarte(null)
          setDescartado(true)
        },
        onError: (ex) => {
          setErrorDescarte(ex instanceof HttpError ? ex.message : 'No pude descartar el pedido.')
        },
      }
    )

    setDescartando(false)
  }

  const aperturaDesconocida = apertura === null
  const puedeConfirmar = apertura?.puede_vender === true

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/pedidos" className="boton flex items-center gap-2 px-3">
          <Icono nombre="atras" tamano={18} />
          Pedidos
        </Link>
        <p className="etiqueta">Pedido abierto</p>
      </header>

      <div className="mt-8">
        <p className="etiqueta">{pedido.alias || 'Sin cliente'}</p>
        <h1 className="titulo mt-2 text-[2.8rem]">{clp(pedido.monto_clp)}</h1>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          {gramos(pedido.gramos)} · entrega{' '}
          {pedido.fecha_entrega ? fechaCorta(pedido.fecha_entrega) : 'sin fecha'}{' '}
          · {textoEntrega(pedido.fecha_entrega)}
        </p>
      </div>

      <dl className="mt-6 border-y border-[var(--linea)]">
        {[
          ['Cliente', pedido.alias || 'Sin cliente'],
          ['Gramos', gramos(pedido.gramos)],
          ['Monto', clp(pedido.monto_clp)],
          ['Entrega', fechaCorta(pedido.fecha_entrega)],
          ['Estado', 'Abierto'],
        ].map(([etiqueta, valor]) => (
          <div
            key={etiqueta}
            className="fila border-b border-[var(--linea)] py-3 last:border-b-0"
          >
            <dt className="etiqueta">{etiqueta}</dt>
            <dd className="text-right text-sm font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>

      {!puedeConfirmar && (
        <div className="aviso mt-4 text-sm" role="status">
          <p>
            {aperturaDesconocida
              ? 'No pude comprobar la apertura. Revisa la conexión o entra a Apertura.'
              : 'Antes de confirmar, completa el stock y su costo en Apertura.'}
          </p>
          <Link to="/apertura" className="mt-2 inline-block font-semibold underline">
            Revisar apertura
          </Link>
        </div>
      )}

      {puedeConfirmar && (
        <section className="mt-6 border-t border-[var(--linea)] pt-4">
          <h2 className="titulo text-xl">Confirmar venta</h2>
          <p className="mt-2 text-sm text-[var(--tinta-suave)]">
            Al confirmar, el pedido mueve stock y pasa a ser una venta.
          </p>

          <p className="etiqueta mt-4 mb-2">Pago</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PAGOS.map((p) => (
              <button
                key={p.valor}
                type="button"
                className={`chip text-sm ${
                  p.valor === 'fiado' ? 'col-span-2 sm:col-span-1' : ''
                } ${pago === p.valor ? 'chip-activo' : ''}`}
                onClick={() => {
                  setPago(p.valor)
                  setClaveOperacion(null)
                }}
              >
                {p.etiqueta}
              </button>
            ))}
          </div>

          {errorConfirmar && (
            <p className="aviso mt-3 text-sm" role="alert">
              {errorConfirmar}
            </p>
          )}

          <button
            className="boton boton-verde mt-4 w-full text-lg"
            onClick={() => void confirmar()}
            disabled={confirmando}
          >
            {confirmando
              ? 'Confirmando…'
              : `Confirmar venta · ${clp(pedido.monto_clp)}`}
          </button>
        </section>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link
          to={`/pedidos/${pedidoId}/editar`}
          className="boton flex items-center justify-center"
        >
          Editar
        </Link>
        <Link to="/pedidos" className="boton flex items-center justify-center">
          Volver
        </Link>
      </div>

      <section className="mt-6 border-t border-[var(--linea)] pt-4">
        <h2 className="titulo text-xl">Descartar pedido</h2>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Si ya no se va a entregar, queda anulado con un motivo.
        </p>
        <CampoTexto
          id="motivo-descarte"
          etiqueta="Motivo"
          valor={motivoDescarte}
          onValor={(valor) => {
            setMotivoDescarte(valor)
            setClaveDescarte(null)
          }}
          placeholder="Ej: el cliente se arrepintió"
        />
        {errorDescarte && (
          <p className="aviso mt-3 text-sm" role="alert">
            {errorDescarte}
          </p>
        )}
        <button
          className="boton boton-oxido mt-3 flex w-full items-center justify-center gap-2"
          onClick={() => void descartar()}
          disabled={descartando || !motivoDescarte.trim()}
        >
          <Icono nombre="anular" tamano={18} />
          {descartando ? 'Descartando…' : 'Descartar pedido'}
        </button>
      </section>
    </div>
  )
}

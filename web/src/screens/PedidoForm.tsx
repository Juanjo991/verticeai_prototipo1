import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { CampoNumero } from '../components/Campo'
import { Icono } from '../components/Icono'
import { SelectorCliente } from '../components/SelectorCliente'
import {
  clp,
  fechaCorta,
  gramos,
  textoEntrega,
} from '../formato'
import { getHoyNegocio, sumarDias } from '../tiempo'
import type {
  CalculoVenta,
  Cliente,
  PedidoGuardado,
} from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const CHIPS = [100, 200, 300, 500, 1000]

export function PedidoForm() {
  const { id } = useParams()
  const editando = Boolean(id)
  const pedidoId = Number(id)

  const [cargando, setCargando] = useState(editando)
  const [personaId, setPersonaId] = useState<number | null>(null)
  const [aliasCliente, setAliasCliente] = useState<string | null>(null)
  const [gramosTexto, setGramosTexto] = useState(editando ? '' : '300')
  const [montoTexto, setMontoTexto] = useState('')
  const [montoManual, setMontoManual] = useState(false)
  const [fechaEntrega, setFechaEntrega] = useState(getHoyNegocio())
  const [calculo, setCalculo] = useState<CalculoVenta | null>(null)
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<PedidoGuardado | null>(null)

  const gramosNumero = Number(gramosTexto) || 0
  const montoNumero = Number(montoTexto) || 0

  useEffect(() => {
    if (!editando) return
    let vivo = true
    api
      .venta(pedidoId)
      .then((v) => {
        if (!vivo) return
        if (v.estado !== 'borrador') {
          setErrorCarga('Ese pedido ya no está abierto.')
          setCargando(false)
          return
        }
        setPersonaId(v.persona_id)
        setAliasCliente(v.alias)
        setGramosTexto(String(v.gramos))
        setMontoTexto(String(v.monto_clp))
        setMontoManual(true)
        setFechaEntrega(v.fecha_entrega || '')
        setCargando(false)
      })
      .catch((ex) => {
        if (!vivo) return
        setErrorCarga(
          ex instanceof HttpError ? ex.message : 'No pude cargar el pedido.',
        )
        setCargando(false)
      })
    return () => {
      vivo = false
    }
  }, [editando, pedidoId])

  useEffect(() => {
    if (gramosNumero <= 0) {
      setCalculo(null)
      return
    }
    const t = window.setTimeout(() => {
      api
        .calcularVenta(gramosNumero)
        .then((c) => {
          setCalculo(c)
          if (!montoManual) setMontoTexto(String(c.monto_clp))
        })
        .catch(() => undefined)
    }, 80)
    return () => window.clearTimeout(t)
  }, [gramosNumero, montoManual])

  function elegirCliente(cliente: Cliente | null) {
    setPersonaId(cliente?.persona_id ?? null)
    setAliasCliente(cliente?.alias ?? null)
    setClaveOperacion(null)
  }

  function elegirGramos(valor: number) {
    setGramosTexto(String(valor))
    setMontoManual(false)
    setMontoTexto('')
    setClaveOperacion(null)
  }

  function cambiarEntrega(valor: string) {
    setFechaEntrega(valor)
    setClaveOperacion(null)
  }

  async function guardar() {
    if (personaId === null) {
      setError('Elige un cliente para el pedido.')
      return
    }
    if (!Number.isInteger(gramosNumero) || gramosNumero <= 0) {
      setError('Escribe los gramos del pedido.')
      return
    }
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe el monto del pedido.')
      return
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    const cuerpo = {
      persona_id: personaId,
      gramos: gramosNumero,
      monto_clp: montoNumero,
      fecha_entrega: fechaEntrega || undefined,
      sin_fecha: !fechaEntrega,
    }

    if (editando) {
      await ejecutarEscritura<PedidoGuardado>(
        () => api.editarPedido(pedidoId, cuerpo, clave),
        {
          metodo: 'PATCH',
          ruta: `/api/v1/pedidos/${pedidoId}`,
          cuerpo,
          claveIdempotencia: clave,
          onExito: (r) => {
            setClaveOperacion(null)
            setResultado(r)
          },
          onError: (ex) => {
            setError(ex instanceof HttpError ? ex.message : 'No pude guardar el pedido.')
          },
        }
      )
    } else {
      await ejecutarEscritura<PedidoGuardado>(
        () => api.crearPedido(cuerpo, clave),
        {
          metodo: 'POST',
          ruta: '/api/v1/pedidos',
          cuerpo,
          claveIdempotencia: clave,
          onExito: (r) => {
            setClaveOperacion(null)
            setResultado(r)
          },
          onError: (ex) => {
            setError(ex instanceof HttpError ? ex.message : 'No pude guardar el pedido.')
          },
        }
      )
    }

    setGuardando(false)
  }

  if (cargando) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando pedido…</p>
      </div>
    )
  }

  if (errorCarga) {
    return (
      <div className="py-10">
        <p className="aviso">{errorCarga}</p>
        <Link to="/pedidos" className="boton mt-4 block text-center">
          Volver a Pedidos
        </Link>
      </div>
    )
  }

  if (resultado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link
            to="/pedidos"
            className="boton flex items-center gap-2 px-3"
            aria-label="Volver a Pedidos"
          >
            <Icono nombre="atras" tamano={18} />
            Pedidos
          </Link>
          <p className="etiqueta">
            {editando ? 'Pedido actualizado' : 'Pedido guardado'}
          </p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">{aliasCliente || 'Pedido'}</p>
          <h1 className="titulo mt-2 text-[3rem]">{clp(resultado.monto_clp)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {gramos(resultado.gramos)} · entrega{' '}
            {fechaEntrega ? fechaCorta(fechaEntrega) : 'sin fecha'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <Link
            to={`/pedidos/${resultado.venta_id}`}
            className="boton boton-primario flex items-center justify-center"
          >
            Ver pedido
          </Link>
          <Link to="/pedidos" className="boton flex items-center justify-center">
            Pedidos
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link
          to="/pedidos"
          className="boton flex items-center gap-2 px-3"
          aria-label="Volver a Pedidos"
        >
          <Icono nombre="atras" tamano={18} />
          Pedidos
        </Link>
        <p className="etiqueta">{editando ? 'Editar pedido' : 'Nuevo pedido'}</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">
        {editando ? 'Editar pedido.' : '¿Qué te encargaron?'}
      </h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        El pedido no mueve stock ni plata hasta que lo confirmas.
      </p>

      <SelectorCliente
        seleccionado={personaId}
        aliasSeleccionado={aliasCliente}
        onElegir={elegirCliente}
        permitirAnonimo={false}
      />

      <div className="mt-4 grid grid-cols-5 gap-2">
        {CHIPS.map((g) => (
          <button
            key={g}
            type="button"
            className={`chip px-0 ${gramosNumero === g ? 'chip-activo' : ''}`}
            onClick={() => elegirGramos(g)}
          >
            {g}
          </button>
        ))}
      </div>

      <CampoNumero
        id="pedido-gramos"
        etiqueta="Gramos"
        valor={gramosTexto}
        onValor={(valor) => {
          setGramosTexto(valor)
          setMontoManual(false)
          setMontoTexto('')
          setClaveOperacion(null)
        }}
        placeholder="Ej: 300"
      />
      <CampoNumero
        id="pedido-monto"
        etiqueta="Monto"
        valor={montoTexto}
        onValor={(valor) => {
          setMontoTexto(valor)
          setMontoManual(true)
          setClaveOperacion(null)
        }}
        placeholder="0"
      />

      {calculo && (
        <div className="mt-1 flex items-center justify-between gap-2 text-sm">
          <span className="text-[var(--tinta-suave)]">
            Referencia: {clp(calculo.monto_clp)}
          </span>
          {montoManual && (
            <button
              type="button"
              className="font-semibold underline underline-offset-4"
              onClick={() => {
                setMontoTexto(String(calculo.monto_clp))
                setMontoManual(false)
                setClaveOperacion(null)
              }}
            >
              Usar referencia
            </button>
          )}
        </div>
      )}

      <div className="mt-4">
        <label htmlFor="pedido-entrega" className="etiqueta mb-2 block">
          Entrega
        </label>
        <input
          id="pedido-entrega"
          type="date"
          className="campo"
          value={fechaEntrega}
          onChange={(e) => cambiarEntrega(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className={`chip ${fechaEntrega === getHoyNegocio() ? 'chip-activo' : ''}`}
            onClick={() => cambiarEntrega(getHoyNegocio())}
          >
            Hoy
          </button>
          <button
            type="button"
            className={`chip ${fechaEntrega === sumarDias(getHoyNegocio(), 1) ? 'chip-activo' : ''}`}
            onClick={() => cambiarEntrega(sumarDias(getHoyNegocio(), 1))}
          >
            Mañana
          </button>
          <button
            type="button"
            className={`chip ${fechaEntrega === '' ? 'chip-activo' : ''}`}
            onClick={() => cambiarEntrega('')}
          >
            Sin fecha
          </button>
        </div>
        <p className="mt-1 text-xs text-[var(--tinta-suave)]">
          {textoEntrega(fechaEntrega)}
        </p>
      </div>

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-[var(--linea)] pb-2 pt-3">
        <button
          className="boton boton-primario w-full text-lg"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando
            ? 'Guardando…'
            : editando
              ? 'Guardar cambios'
              : `Guardar pedido · ${clp(montoNumero)}`}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          Todavía no es una venta.
        </p>
      </div>
    </div>
  )
}

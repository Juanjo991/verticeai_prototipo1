import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { Icono } from '../components/Icono'
import { clp, fechaCorta, gramos, hoyLocal } from '../formato'
import type {
  Apertura as DatosApertura,
  CalculoVenta,
  Cliente,
  VentaCreada,
} from '../types'

const CHIPS_GRAMOS = [100, 200, 300, 500, 1000]
const PAGOS = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'fiado', etiqueta: 'Fiado' },
]

export function Vender() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [apertura, setApertura] = useState<DatosApertura | null>(null)
  const [cargandoInicio, setCargandoInicio] = useState(true)
  const [errorInicio, setErrorInicio] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [gramosTexto, setGramosTexto] = useState('300')
  const [montoTexto, setMontoTexto] = useState('')
  const [montoManual, setMontoManual] = useState(false)
  const [personaId, setPersonaId] = useState<number | null>(null)
  const [alias, setAlias] = useState('Anónimo')
  const [pago, setPago] = useState('efectivo')
  const [fecha, setFecha] = useState(hoyLocal())
  const [calculo, setCalculo] = useState<CalculoVenta | null>(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState<VentaCreada | null>(null)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [recalculo, setRecalculo] = useState(0)

  useEffect(() => {
    Promise.all([api.clientes(), api.apertura()])
      .then(([clientesPagina, datosApertura]) => {
        setClientes(clientesPagina.items)
        setApertura(datosApertura)
      })
      .catch((ex) => {
        setErrorInicio(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar los datos para vender.',
        )
      })
      .finally(() => setCargandoInicio(false))
  }, [])

  const gramosNumero = Number(gramosTexto) || 0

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
    }, 250)
    return () => window.clearTimeout(t)
  }, [gramosNumero, montoManual, recalculo])

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return clientes.slice(0, 8)
    return clientes
      .filter((c) => c.alias.toLowerCase().includes(texto))
      .slice(0, 8)
  }, [clientes, busqueda])

  function elegirGramos(valor: number) {
    setGramosTexto(String(valor))
    setMontoManual(false)
    setMontoTexto('')
    setClaveOperacion(null)
  }

  function elegirCliente(c: Cliente | null) {
    setPersonaId(c?.persona_id ?? null)
    setAlias(c?.alias ?? 'Anónimo')
    if (!c && pago === 'fiado') setPago('efectivo')
    setClaveOperacion(null)
  }

  async function guardar() {
    const monto = Number(montoTexto)
    if (!gramosNumero || gramosNumero <= 0) {
      setError('Escribe los gramos.')
      return
    }
    if (!monto || monto <= 0) {
      setError('Escribe el monto. Si fue un regalo, usa Ajuste → Regalé.')
      return
    }
    if (pago === 'fiado' && !personaId) {
      setError('Para fiar necesito saber a quién.')
      return
    }
    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)
    try {
      const r = await api.crearVenta(
        {
          gramos: gramosNumero,
          monto_clp: monto,
          persona_id: personaId,
          forma_pago: pago,
          fecha,
        },
        clave,
      )
      setResultado(r)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No se pudo guardar.')
    } finally {
      setGuardando(false)
    }
  }

  function nuevaVenta() {
    setResultado(null)
    setGramosTexto('300')
    setMontoTexto('')
    setMontoManual(false)
    setPersonaId(null)
    setAlias('Anónimo')
    setPago('efectivo')
    setFecha(hoyLocal())
    setBusqueda('')
    setCalculo(null)
    setError('')
    setClaveOperacion(null)
    setGuardando(false)
    setRecalculo((n) => n + 1)
  }

  if (cargandoInicio) {
    return (
      <div className="py-10">
        <p className="etiqueta">Cargando…</p>
      </div>
    )
  }

  if (errorInicio) {
    return (
      <div className="py-10">
        <p className="aviso">{errorInicio}</p>
        <button className="boton mt-4" onClick={() => location.reload()}>
          Reintentar
        </button>
        <Link to="/" className="boton mt-2 block text-center">
          Volver a Inicio
        </Link>
      </div>
    )
  }

  if (!apertura?.puede_vender) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link
            to="/"
            className="boton flex items-center gap-2 px-3"
            aria-label="Volver al inicio"
          >
            <Icono nombre="atras" tamano={18} />
            Inicio
          </Link>
          <p className="etiqueta">Venta rápida</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Falta la apertura</p>
          <h1 className="titulo mt-2 text-3xl">Primero el stock y su costo.</h1>
          <p className="mt-3 text-sm text-[var(--tinta-suave)]">
            Para vender necesito saber cuántos gramos tienes y cuánto pagaste
            por ellos. Sin eso, el margen de la venta no es confiable.
          </p>
          <p className="mt-2 text-sm text-[var(--tinta-suave)]">
            Si no tienes stock, deja los dos en 0. Si no lo sabes, déjalo
            pendiente y vuelve cuando lo sepas.
          </p>
          <Link
            to="/apertura"
            className="boton boton-primario mt-6 flex w-full items-center justify-center"
          >
            Completar apertura
          </Link>
          <Link
            to="/"
            className="boton mt-2 flex w-full items-center justify-center"
          >
            Volver a Inicio
          </Link>
        </div>
      </div>
    )
  }

  if (resultado) {
    return (
      <div className="aparece">
        <header className="fila">
          <Link to="/" className="boton flex items-center gap-2 px-3" aria-label="Volver al inicio">
            <Icono nombre="atras" tamano={18} />
            Inicio
          </Link>
          <p className="etiqueta">Guardado</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Venta {resultado.numero_mes} del mes</p>
          <h1 className="titulo mt-2 text-[3rem]">{clp(resultado.monto_clp)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {gramos(resultado.gramos)} · {alias} · {fechaCorta(fecha)}
          </p>
        </div>

        <div className="tarjeta mt-6 p-4">
          <div className="fila">
            <span className="etiqueta">Costo</span>
            <span className="num">{clp(resultado.costo_total_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Margen</span>
            <span className="num">{clp(resultado.margen_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Stock después</span>
            <span className="num">{gramos(resultado.stock_despues_gramos)}</span>
          </div>
        </div>

        {!resultado.hay_costo && (
          <p className="aviso mt-4 text-sm">
            Esta venta se guardó sin costo cargado. El margen no es confiable;
            completa el costo del stock en Apertura.
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="boton boton-tabaco flex items-center justify-center"
            onClick={nuevaVenta}
          >
            Otra venta
          </button>
          <Link to="/" className="boton flex items-center justify-center">
            Inicio
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="aparece pb-28">
      <header className="fila">
        <Link to="/" className="boton flex items-center gap-2 px-3" aria-label="Volver al inicio">
          <Icono nombre="atras" tamano={18} />
          Inicio
        </Link>
        <p className="etiqueta">Venta rápida</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">¿Cuánto vendiste?</h1>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {CHIPS_GRAMOS.map((g) => (
          <button
            key={g}
            className={`chip ${gramosNumero === g ? 'chip-activo' : ''}`}
            onClick={() => elegirGramos(g)}
          >
            {g} g
          </button>
        ))}
        <button
          className={`chip ${!CHIPS_GRAMOS.includes(gramosNumero) ? 'chip-activo' : ''}`}
          onClick={() => document.getElementById('gramos')?.focus()}
        >
          Otro
        </button>
      </div>

      <label htmlFor="gramos" className="etiqueta mt-5 mb-2 block">
        Gramos
      </label>
      <input
        id="gramos"
        type="number"
        inputMode="numeric"
        min="1"
        className="campo num text-2xl"
        value={gramosTexto}
        onChange={(e) => {
          setGramosTexto(e.target.value)
          setMontoManual(false)
          setClaveOperacion(null)
        }}
      />

      <label htmlFor="monto" className="etiqueta mt-5 mb-2 block">
        Monto
      </label>
      <input
        id="monto"
        type="number"
        inputMode="numeric"
        min="1"
        className="campo num text-2xl"
        value={montoTexto}
        onChange={(e) => {
          setMontoTexto(e.target.value)
          setMontoManual(true)
          setClaveOperacion(null)
        }}
        placeholder="0"
      />
      {calculo && (
        <div className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span className="text-[var(--tinta-suave)]">
            Referencia: {clp(calculo.monto_clp)}
          </span>
          {montoManual && (
            <button
              className="font-semibold underline underline-offset-4"
              onClick={() => {
                setMontoTexto(String(calculo.monto_clp))
                setMontoManual(false)
              }}
            >
              Usar referencia
            </button>
          )}
        </div>
      )}

      {calculo?.excede_stock && (
        <p className="aviso mt-3 text-sm">
          Tienes {gramos(calculo.stock_gramos)} anotados. Puedes vender igual, pero el stock
          quedará negativo.
        </p>
      )}

      {calculo && !calculo.hay_costo && (
        <p className="aviso mt-3 text-sm">
          No hay costo cargado. El margen no es confiable; completa el costo
          del stock en Apertura.
        </p>
      )}

      <div className="mt-6">
        <div className="fila">
          <p className="etiqueta">Cliente</p>
          <span className="text-sm font-semibold">{alias}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            className={`chip ${personaId === null ? 'chip-activo' : ''}`}
            onClick={() => elegirCliente(null)}
          >
            Anónimo
          </button>
          {filtrados.map((c) => (
            <button
              key={c.persona_id}
              className={`chip ${personaId === c.persona_id ? 'chip-activo' : ''}`}
              onClick={() => elegirCliente(c)}
            >
              {c.alias}
            </button>
          ))}
        </div>
        <label htmlFor="buscar-cliente" className="sr-only">
          Buscar cliente
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tinta-suave)]">
            <Icono nombre="buscar" tamano={18} />
          </span>
          <input
            id="buscar-cliente"
            className="campo campo-con-icono"
            placeholder="Buscar cliente"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-6">
        <p className="etiqueta mb-2">Pago</p>
        <div className="grid grid-cols-3 gap-2">
          {PAGOS.map((p) => (
            <button
              key={p.valor}
              className={`chip ${pago === p.valor ? 'chip-activo' : ''}`}
              disabled={p.valor === 'fiado' && !personaId}
              onClick={() => {
                setPago(p.valor)
                setClaveOperacion(null)
              }}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="etiqueta mb-2">Fecha</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={`chip ${fecha === hoyLocal() ? 'chip-activo' : ''}`}
            onClick={() => {
              setFecha(hoyLocal())
              setClaveOperacion(null)
            }}
          >
            Hoy
          </button>
          <button
            className={`chip ${fecha === hoyLocal(-1) ? 'chip-activo' : ''}`}
            onClick={() => {
              setFecha(hoyLocal(-1))
              setClaveOperacion(null)
            }}
          >
            Ayer
          </button>
        </div>
      </div>

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 mt-6 border-t border-[var(--linea)] bg-[var(--paper)] py-3">
        <button
          className="boton boton-primario w-full text-lg"
          onClick={guardar}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Guardar · ${clp(Number(montoTexto))}`}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          {gramosNumero || 0} g · {alias} · {pago}
        </p>
      </div>
    </div>
  )
}
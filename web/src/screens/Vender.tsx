import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api, HttpError } from '../api'
import { SelectorFecha } from '../components/Campo'
import { SelectorCliente } from '../components/SelectorCliente'
import { ChipSelector } from '../components/ChipSelector'
import { Monto } from '../components/Monto'
import { BotonVolver, useVolver } from '../navegacion'
import {
  clp,
  fechaCorta,
  formatearMiles,
  gramos,
  soloDigitos,
} from '../formato'
import { guardarUltimaCantidad, leerUltimaCantidad } from '../preferencias'
import { getHoyNegocio } from '../tiempo'
import type {
  Apertura as DatosApertura,
  CalculoVenta,
  Cliente,
  VentaCreada,
  VentaHistorial,
} from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const CHIPS_GRAMOS = [1, 2, 5, 10]
const PAGOS = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'fiado', etiqueta: 'Fiado' },
]

export function Vender() {
  const location = useLocation()
  const clienteInicial = (
    location.state as {
      cliente?: { persona_id: number; alias: string }
    } | null
  )?.cliente
  const [apertura, setApertura] = useState<DatosApertura | null>(null)
  const [cargandoInicio, setCargandoInicio] = useState(true)
  const [errorInicio, setErrorInicio] = useState('')
  const [gramosTexto, setGramosTexto] = useState(
    String(leerUltimaCantidad() || 1),
  )
  const [montoTexto, setMontoTexto] = useState('')
  const [montoManual, setMontoManual] = useState(false)
  const [personaId, setPersonaId] = useState<number | null>(
    clienteInicial?.persona_id ?? null,
  )
  const [alias, setAlias] = useState(clienteInicial?.alias ?? 'Anónimo')
  const [pago, setPago] = useState('efectivo')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [calculo, setCalculo] = useState<CalculoVenta | null>(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState<VentaCreada | null>(null)
  const [enCola, setEnCola] = useState(false)
  const [recalculo, setRecalculo] = useState(0)
  // La clave y la guardia viven en refs: dos toques seguidos no deben crear
  // dos ventas ni dos Idempotency-Key distintas.
  const claveOperacion = useRef<string | null>(null)
  const guardandoRef = useRef(false)
  const gramosRef = useRef<HTMLInputElement>(null)
  const montoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    api
      .apertura()
      .then(setApertura)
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
  const ultima = leerUltimaCantidad()
  const volver = useVolver()

  useEffect(() => {
    if (gramosNumero <= 0) {
      setCalculo(null)
      return
    }
    let activo = true
    const t = window.setTimeout(() => {
      api
        .calcularVenta(gramosNumero)
        .then((c) => {
          if (!activo) return
          setCalculo(c)
          if (!montoManual) setMontoTexto(String(c.monto_clp))
        })
        .catch(() => undefined)
    }, 80)
    return () => {
      activo = false
      window.clearTimeout(t)
    }
  }, [gramosNumero, montoManual, recalculo])

  // Mientras llega la referencia de los gramos nuevos, el monto en pantalla
  // todavía es el de la cantidad anterior: no se puede guardar con ese.
  const esperandoReferencia =
    !montoManual && gramosNumero > 0 && calculo?.gramos !== gramosNumero

  function elegirGramos(valor: number) {
    setGramosTexto(String(valor))
    setMontoManual(false)
    setMontoTexto('')
    setError('')
    // Tocar el chip ya elegido también debe reponer el monto.
    setRecalculo((n) => n + 1)
    claveOperacion.current = null
  }

  function elegirCliente(c: Cliente | null) {
    setPersonaId(c?.persona_id ?? null)
    setAlias(c?.alias ?? 'Anónimo')
    if (!c && pago === 'fiado') setPago('efectivo')
    setError('')
    claveOperacion.current = null
  }

  async function crearClienteDesdeVender(nuevoAlias: string): Promise<Cliente | null> {
    const clave = crypto.randomUUID()
    try {
      const r = await api.crearCliente(nuevoAlias, clave)
      if (r.creada && r.persona) {
        return {
          persona_id: r.persona.id,
          alias: r.persona.alias,
          origen: r.persona.origen,
          contacto: r.persona.contacto,
          compras: 0,
          total_clp: 0,
          total_cobrado_clp: 0,
          deuda_clp: 0,
          primera_compra: null,
          ultima_compra: null,
          dias_sin_comprar: null,
          ticket_promedio: 0,
        }
      }
      // Si ya existía, buscarlo
      const encontrados = await api.clientes(nuevoAlias, 1)
      const existente = encontrados.items.find((c) => c.alias.toLowerCase() === nuevoAlias.toLowerCase())
      return existente ?? null
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude crear el cliente.')
      return null
    }
  }

  async function guardar() {
    if (guardandoRef.current || esperandoReferencia) return
    const monto = Number(montoTexto)
    if (!gramosNumero || gramosNumero <= 0) {
      setError('Escribe los gramos.')
      gramosRef.current?.focus()
      return
    }
    if (!monto || monto <= 0) {
      setError('Escribe el monto. Si fue un regalo, usa Ajuste → Regalo.')
      montoRef.current?.focus()
      return
    }
    if (pago === 'fiado' && !personaId) {
      setError('Para fiar necesito saber a quién.')
      document.getElementById('buscar-cliente')?.focus()
      return
    }
    guardandoRef.current = true
    setGuardando(true)
    setError('')
    const clave = claveOperacion.current ?? crypto.randomUUID()
    claveOperacion.current = clave
    
    const resultado = await ejecutarEscritura<VentaCreada>(
      () => api.crearVenta(
        {
          gramos: gramosNumero,
          monto_clp: monto,
          persona_id: personaId,
          forma_pago: pago,
          fecha,
        },
        clave,
      ),
      {
        metodo: 'POST',
        ruta: '/api/v1/ventas',
        cuerpo: {
          gramos: gramosNumero,
          monto_clp: monto,
          persona_id: personaId,
          forma_pago: pago,
          fecha,
        },
        claveIdempotencia: clave,
        onExito: (r) => {
          guardarUltimaCantidad(r.gramos)
          setResultado(r)
        },
        onError: (ex) => {
          setError(ex.mensaje)
        },
      }
    )
    
    guardandoRef.current = false
    setGuardando(false)
    
    // Sin red la venta ya quedó en la cola. Dejar el formulario abierto
    // invita a editarlo y guardarla dos veces.
    if (!resultado.ok && resultado.error.codigo === 'red') {
      guardarUltimaCantidad(gramosNumero)
      setError('')
      setEnCola(true)
    }
  }

  function nuevaVenta() {
    setResultado(null)
    setEnCola(false)
    setGramosTexto(String(leerUltimaCantidad() || 1))
    setMontoTexto('')
    setMontoManual(false)
    setPersonaId(null)
    setAlias('Anónimo')
    setPago('efectivo')
    setFecha(getHoyNegocio())
    setCalculo(null)
    setError('')
    claveOperacion.current = null
    setGuardando(false)
    setRecalculo((n) => n + 1)
    window.setTimeout(() => gramosRef.current?.focus(), 0)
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
        <button className="btn btn-md btn-outline mt-4" onClick={() => window.location.reload()}>
          Reintentar
        </button>
        <button
          type="button"
          className="btn btn-md btn-outline mt-2 w-full"
          onClick={volver.irAtras}
        >
          {volver.etiqueta}
        </button>
      </div>
    )
  }

  if (!apertura?.puede_vender) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Venta rápida</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Falta la apertura</p>
          <h1 className="text-h2 mt-2">Primero el stock y su costo.</h1>
          <p className="mt-3 text-sm tinta-suave">
            Para vender necesito saber cuántos gramos tienes y cuánto pagaste
            por ellos. Sin eso, el margen de la venta no es confiable.
          </p>
          <p className="mt-2 text-sm tinta-suave">
            Si no tienes stock, deja los dos en 0. Si no lo sabes, déjalo
            pendiente y vuelve cuando lo sepas.
          </p>
          <Link
            to="/apertura"
            className="btn btn-primary btn-lg mt-6 w-full"
          >
            Completar apertura
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-lg mt-2 w-full"
            onClick={volver.irAtras}
          >
            {volver.etiqueta}
          </button>
        </div>
      </div>
    )
  }

  if (enCola) {
    return (
      <div className="aparece">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Sin conexión</p>
        </header>

        <div className="mt-10">
          <h1 className="text-h2">Venta por enviar</h1>
          <Monto valor={Number(montoTexto)} cifra className="mt-2" />
          <p className="mt-2 tinta-suave">
            {gramos(gramosNumero)} · {alias} · {fechaCorta(fecha)}
          </p>
          <p className="aviso mt-4 text-sm" role="status">
            Quedó guardada en este teléfono y se envía cuando vuelva la red.
            No la registres de nuevo.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button className="btn btn-primary btn-md" onClick={nuevaVenta}>
            Otra venta
          </button>
          <Link to="/pendientes" className="btn btn-ghost btn-md">
            Ver pendientes
          </Link>
        </div>
      </div>
    )
  }

  if (resultado) {
    return (
      <div className="aparece">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Guardado</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Venta {resultado.numero_mes} del mes</p>
          <Monto valor={resultado.monto_clp} cifra className="mt-2" />
          <p className="mt-2 tinta-suave">
            {gramos(resultado.gramos)} · {alias} · {fechaCorta(fecha)}
          </p>
        </div>

        <div className="card mt-6 p-4">
          <div className="fila">
            <span className="etiqueta">Costo del tabaco</span>
            <span className="num">{clp(resultado.costo_total_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Margen</span>
            <span className="num">{clp(resultado.margen_clp)}</span>
          </div>
          <div className="fila mt-2">
            <span className="etiqueta">Stock actualizado</span>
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
            className="btn btn-primary btn-md"
            onClick={nuevaVenta}
          >
            Otra venta
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-md"
            onClick={volver.irAtras}
          >
            {volver.etiqueta}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
    <div className="aparece pb-36">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Negocio · Venta rápida</p>
      </header>

      <h1 className="text-h2 mt-6 mb-4">¿Cuánto vendiste?</h1>

      <ChipSelector
        items={[
          ...CHIPS_GRAMOS.map((g) => ({
            value: g,
            label: `${g} g`,
          })),
          ...(ultima > 0 && !CHIPS_GRAMOS.includes(ultima)
            ? [{
                value: ultima,
                label: 'Última',
                extraProps: {
                  'aria-label': `Última venta: ${ultima} gramos`,
                  title: `Última venta: ${ultima} g`,
                },
              } as const]
            : []),
          {
            value: -1, // Valor especial para "Otro"
            label: 'Otro',
            extraProps: {
              onClick: () => document.getElementById('gramos')?.focus(),
            },
          },
        ]}
        selected={gramosNumero === 0 || (ultima > 0 && !CHIPS_GRAMOS.includes(ultima) && gramosNumero === ultima) ? gramosNumero : (CHIPS_GRAMOS.includes(gramosNumero) ? gramosNumero : -1)}
        onSelect={(valor) => {
          if (valor === -1) {
            document.getElementById('gramos')?.focus()
          } else {
            elegirGramos(valor)
          }
        }}
      />

      <label htmlFor="gramos" className="etiqueta mt-5 mb-2 block">
        Gramos
      </label>
      <input
        ref={gramosRef}
        id="gramos"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        className="input input-mono text-mono-lg"
        value={gramosTexto}
        onChange={(e) => {
          setGramosTexto(soloDigitos(e.target.value))
          setMontoManual(false)
          setError('')
          claveOperacion.current = null
        }}
      />

      <label htmlFor="monto" className="etiqueta mt-5 mb-2 block">
        Monto
      </label>
      <input
        ref={montoRef}
        id="monto"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="input input-mono text-mono-lg"
        value={formatearMiles(montoTexto)}
        onChange={(e) => {
          setMontoTexto(soloDigitos(e.target.value))
          setMontoManual(true)
          setError('')
          claveOperacion.current = null
        }}
        placeholder="0"
      />
      {calculo && (
        <div className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span className="tinta-suave">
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

      <SelectorCliente
        seleccionado={personaId}
        aliasSeleccionado={alias}
        onElegir={elegirCliente}
        onCrearCliente={crearClienteDesdeVender}
      />

      <div className="mt-6">
        <p className="etiqueta mb-2">Pago</p>
        <div className="flex flex-wrap gap-2">
          {PAGOS.map((p) => (
            <button
              key={p.valor}
              className={`chip text-sm ${pago === p.valor ? 'chip-activo' : ''}`}
              onClick={() => {
                if (p.valor === 'fiado' && !personaId) {
                  setError(
                    'Para fiar necesito un cliente. Elige uno o cambia a efectivo.',
                  )
                  document.getElementById('buscar-cliente')?.focus()
                  return
                }
                setPago(p.valor)
                setError('')
                claveOperacion.current = null
              }}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <SelectorFecha
        valor={fecha}
        onCambio={(nueva) => {
          setFecha(nueva)
          claveOperacion.current = null
        }}
      />

      <section className="mt-6">
        <h2 className="text-h3">Ventas recientes</h2>
        <VentasRecientes />
      </section>

    </div>
      <div className="barra-accion barra-accion-baja">
        {error && (
          <p className="aviso mb-3 text-sm" role="alert">
            {error}
          </p>
        )}
        <button
          className={`btn btn-lg w-full ${pago === 'fiado' ? 'btn-secondary' : 'btn-primary'}`}
          onClick={guardar}
          disabled={guardando || esperandoReferencia}
        >
          {guardando
            ? 'Guardando…'
            : `${pago === 'fiado' ? 'Guardar fiado' : 'Guardar venta'} · ${clp(Number(montoTexto))}`}
        </button>
        <p className="mt-1 text-center text-xs tinta-suave">
          {gramos(gramosNumero || 0)} · {alias} ·{' '}
          {PAGOS.find((p) => p.valor === pago)?.etiqueta ?? pago}
        </p>
      </div>
    </>
  )
}

function VentasRecientes() {
  const [items, setItems] = useState<VentaHistorial[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    api.ventasHistorial('mes')
      .then((r) => {
        setItems(r.items.slice(0, 5))
        setCargando(false)
      })
      .catch(() => setCargando(false))
  }, [])

  if (cargando) {
    return <p className="etiqueta mt-3">Cargando…</p>
  }

  if (items.length === 0) {
    return <p className="vacio mt-3">No hay ventas este mes.</p>
  }

  return (
    <ul className="border-y border-[var(--border)] mt-3">
      {items.map((v) => (
        <li key={v.id} className="fila-libro flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {v.alias || 'Anónimo'}
            </p>
            <p className="text-xs tinta-suave">
              {gramos(v.gramos)} · {fechaCorta(v.fecha)} · {v.numero_mes ? `Vta ${v.numero_mes}` : ''}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="num text-sm">{clp(v.monto_clp)}</p>
            <p className="text-xs tinta-suave">
              {v.forma_pago === 'fiado' ? 'Fiado' : v.forma_pago === 'transferencia' ? 'Transferencia' : 'Efectivo'}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
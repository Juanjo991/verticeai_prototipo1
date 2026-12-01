import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { EstadoError } from '../components/EstadoError'
import { clp, fechaCorta, gramos } from '../formato'
import type { Apertura as DatosApertura } from '../types'
import { ejecutarEscritura } from '../offlineQueue'
import { OnboardingApertura } from '../components/OnboardingApertura'
import { Icono } from '../components/Icono'

function Campo({
  id,
  etiqueta,
  ayuda,
  valor,
  onValor,
  sin,
  onSin,
  textoSin = 'No lo sé todavía',
  bloqueado = false,
  placeholder,
}: {
  id: string
  etiqueta: string
  ayuda: string
  valor: string
  onValor: (valor: string) => void
  sin: boolean
  onSin?: (sin: boolean) => void
  textoSin?: string
  bloqueado?: boolean
  placeholder: string
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min="0"
        className="input input-mono text-mono-lg"
        value={valor}
        onChange={(e) => onValor(e.target.value)}
        disabled={sin || bloqueado}
        placeholder={placeholder}
      />
      {onSin && (
        <label className="mt-2 flex items-center gap-2 text-sm text-[var(--tinta-suave)]">
          <input
            type="checkbox"
            checked={sin}
            onChange={(e) => onSin(e.target.checked)}
            disabled={bloqueado}
          />
          {textoSin}
        </label>
      )}
      <p className="mt-1 text-xs text-[var(--tinta-suave)]">{ayuda}</p>
    </div>
  )
}

function desdeEstado(datos: DatosApertura) {
  const falta = (campo: string) => datos.faltantes.includes(campo)
  const faltaPar = falta('stock_gramos') || falta('stock_costo_clp')
  return {
    sinBolsillo: falta('bolsillo_clp'),
    sinAhorro: falta('ahorro_clp'),
    sinPar: faltaPar,
    bolsillo: falta('bolsillo_clp') ? '' : String(datos.bolsillo_clp),
    ahorro: falta('ahorro_clp') ? '' : String(datos.ahorro_clp),
    stock: falta('stock_gramos') ? '' : String(datos.stock_gramos),
    costo: falta('stock_costo_clp') ? '' : String(datos.stock_costo_clp),
  }
}

export function Apertura() {
  const [datos, setDatos] = useState<DatosApertura | null>(null)
  const [cargando, setCargando] = useState(true)
  const [sinBolsillo, setSinBolsillo] = useState(false)
  const [sinAhorro, setSinAhorro] = useState(false)
  const [sinPar, setSinPar] = useState(false)
  const [bolsillo, setBolsillo] = useState('')
  const [ahorro, setAhorro] = useState('')
  const [stock, setStock] = useState('')
  const [costo, setCosto] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [claveCerrar, setClaveCerrar] = useState<boolean | null>(null)
  const [frase, setFrase] = useState('')
  const [clave, setClave] = useState('')
  const [claveReabrir, setClaveReabrir] = useState<string | null>(null)
  const [reabriendo, setReabriendo] = useState(false)
  const [mostrarOnboarding, setMostrarOnboarding] = useState(false)

  function cargar(datosNuevos: DatosApertura) {
    const estado = desdeEstado(datosNuevos)
    setDatos(datosNuevos)
    setSinBolsillo(estado.sinBolsillo)
    setSinAhorro(estado.sinAhorro)
    setSinPar(estado.sinPar)
    setBolsillo(estado.bolsillo)
    setAhorro(estado.ahorro)
    setStock(estado.stock)
    setCosto(estado.costo)

    // Detectar first-run: DB limpia = todos los campos faltantes
    const esFirstRun = datosNuevos.faltantes.includes('bolsillo_clp') &&
      datosNuevos.faltantes.includes('ahorro_clp') &&
      datosNuevos.faltantes.includes('stock_gramos') &&
      datosNuevos.faltantes.includes('stock_costo_clp')
    if (esFirstRun && !datos) {
      setMostrarOnboarding(true)
    }
  }

  function cargarApertura() {
    setCargando(true)
    setError('')
    api
      .apertura()
      .then(cargar)
      .catch((ex) => {
        setError(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar la apertura.',
        )
      })
      .finally(() => setCargando(false))
  }

  useEffect(() => {
    cargarApertura()
  }, [])

  if (!datos) {
    if (cargando) {
      return (
        <div className="py-10">
          <p className="etiqueta">Cargando apertura…</p>
        </div>
      )
    }
    return (
      <EstadoError
        mensaje={error || 'No pude cargar la apertura.'}
        onReintentar={cargarApertura}
      />
    )
  }

  const bolsilloBloqueado = datos.bloqueada
    && !datos.faltantes.includes('bolsillo_clp')
  const ahorroBloqueado = datos.bloqueada
    && !datos.faltantes.includes('ahorro_clp')
  const parBloqueado = datos.bloqueada
    && !datos.faltantes.includes('stock_gramos')
    && !datos.faltantes.includes('stock_costo_clp')

  const gramosNumero = Number(stock)
  const costoNumero = Number(costo)
  const parTieneValores = stock.trim() !== '' && costo.trim() !== ''
  const parValido = !sinPar && parTieneValores
    && gramosNumero >= 0 && costoNumero >= 0
    && !(gramosNumero === 0 && costoNumero !== 0)
    && !(gramosNumero > 0 && costoNumero === 0)
  const completa = !sinBolsillo && !sinAhorro && parValido
  const faltantes = [
    sinBolsillo ? 'bolsillo' : '',
    sinAhorro ? 'ahorro' : '',
    sinPar ? 'stock y costo' : '',
  ].filter(Boolean)

  function numero(texto: string, sin: boolean) {
    return sin ? null : Number(texto || 0)
  }

  async function guardar(cerrar: boolean) {
    if (!sinPar) {
      if (!parTieneValores) {
        setError('Completa los gramos y el costo, o marca "No lo sé todavía".')
        return
      }
      if (gramosNumero < 0 || costoNumero < 0) {
        setError('El stock y su costo no pueden ser negativos.')
        return
      }
      if (gramosNumero === 0 && costoNumero !== 0) {
        setError('Si no hay gramos de stock, el costo tiene que ser 0.')
        return
      }
      if (gramosNumero > 0 && costoNumero === 0) {
        setError('El costo del stock tiene que ser mayor que cero. Si no lo sabes, marca "No lo sé todavía".')
        return
      }
    }
    if (cerrar && !completa) {
      setError('Para cerrar la apertura, completa los datos que faltan.')
      return
    }

    setGuardando(true)
    setError('')
    setOk('')
    const clave = claveOperacion && claveCerrar === cerrar
      ? claveOperacion
      : crypto.randomUUID()
    setClaveOperacion(clave)
    setClaveCerrar(cerrar)

    const cuerpo = {
      bolsillo_clp: numero(bolsillo, sinBolsillo),
      ahorro_clp: numero(ahorro, sinAhorro),
      stock_gramos: numero(stock, sinPar),
      stock_costo_clp: numero(costo, sinPar),
      cerrar,
    }

    const resultado = await ejecutarEscritura<DatosApertura>(
      () => api.guardarApertura(cuerpo, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/apertura',
        cuerpo,
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setClaveCerrar(null)
          cargar(r)
          setOk(cerrar ? 'Apertura cerrada.' : 'Guardado. Puedes completar el resto después.')
        },
        onError: (ex) => {
          setError(ex.mensaje)
        },
      }
    )

    setGuardando(false)

    if (!resultado.ok) {
      return
    }
  }

  async function reabrir() {
    setReabriendo(true)
    setError('')
    setOk('')
    const claveReabrirOperacion = claveReabrir ?? crypto.randomUUID()
    setClaveReabrir(claveReabrirOperacion)

    const cuerpoReabrir = { frase: frase.trim(), clave }

    const resultadoReabrir = await ejecutarEscritura<DatosApertura>(
      () => api.reabrirApertura(frase.trim(), clave, claveReabrirOperacion),
      {
        metodo: 'POST',
        ruta: '/api/v1/apertura/reabrir',
        cuerpo: cuerpoReabrir,
        claveIdempotencia: claveReabrirOperacion,
        onExito: (r) => {
          setClaveReabrir(null)
          cargar(r)
          setFrase('')
          setClave('')
          setOk('Apertura reabierta. Puedes corregirla.')
        },
        onError: (ex) => {
          setError(ex.mensaje)
        },
      }
    )

    setReabriendo(false)

    if (!resultadoReabrir.ok) {
      return
    }
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link to="/" className="btn btn-ghost btn-icon" aria-label="Inicio">
          <Icono nombre="atras" tamano={18} />
        </Link>
        <p className="etiqueta">Primera carga</p>
      </header>

      {mostrarOnboarding ? (
        <OnboardingApertura
          onCompletar={async (datosOnboarding) => {
            // Poblar estado local con lo que vino del onboarding
            setBolsillo(datosOnboarding.bolsillo_clp?.toString() ?? '')
            setAhorro(datosOnboarding.ahorro_clp?.toString() ?? '')
            setStock(datosOnboarding.stock_gramos?.toString() ?? '')
            setCosto(datosOnboarding.stock_costo_clp?.toString() ?? '')
            setSinBolsillo(datosOnboarding.bolsillo_clp === null)
            setSinAhorro(datosOnboarding.ahorro_clp === null)
            setSinPar(datosOnboarding.stock_gramos === null || datosOnboarding.stock_costo_clp === null)
            // Guardar en la API (el onboarding pasa cerrar=true en los datos)
            await guardar(true)
            setMostrarOnboarding(false)
          }}
        />
      ) : (
        <>
          <h1 className="titulo mt-6 text-3xl">Primera carga</h1>
          <p className="mt-3 text-sm text-[var(--tinta-suave)]">
            Esta es la primera carga de datos con la que vas a empezar a trabajar.
            Si no sabes un dato, marca "No lo sé todavía" y lo completas después.
            El resto de la app funciona; para vender necesitas el stock y su costo.
          </p>

          {datos.estado === 'confirmada' ? (
            <>
              <section className="tarjeta mt-6 p-5">
                <p className="etiqueta">Apertura cerrada</p>
                <p className="mt-1 text-sm text-[var(--tinta-suave)]">
                  Fecha: {fechaCorta(datos.fecha)}
                </p>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="fila">
                    <dt>Bolsillo</dt>
                    <dd className="num">{clp(datos.bolsillo_clp)}</dd>
                  </div>
                  <div className="fila">
                    <dt>Ahorro</dt>
                    <dd className="num">{clp(datos.ahorro_clp)}</dd>
                  </div>
                  <div className="fila">
                    <dt>Stock</dt>
                    <dd className="num">{gramos(datos.stock_gramos)}</dd>
                  </div>
                  <div className="fila">
                    <dt>Costo del stock</dt>
                    <dd className="num">{clp(datos.stock_costo_clp)}</dd>
                  </div>
                </dl>
              </section>

              <section className="mt-6 border-t border-[var(--linea)] pt-4">
                <h2 className="titulo text-xl">Reabrir apertura</h2>
                <p className="mt-2 text-sm text-[var(--tinta-suave)]">
                  Solo si no hay movimientos. Para cambiarla, escribe la frase y
                  tu clave. Si ya hay ventas o gastos, el sistema no lo permite.
                </p>
                <label htmlFor="frase-reabrir" className="etiqueta mt-3 mb-2 block">
                  Frase
                </label>
                <input
                  id="frase-reabrir"
                  className="input"
                  value={frase}
                  onChange={(e) => {
                    setFrase(e.target.value)
                    setClaveReabrir(null)
                  }}
                  placeholder="REABRIR CONTABILIDAD"
                />
                <label htmlFor="clave-reabrir" className="etiqueta mt-3 mb-2 block">
                  Clave
                </label>
                <input
                  id="clave-reabrir"
                  type="password"
                  className="input"
                  value={clave}
                  onChange={(e) => {
                    setClave(e.target.value)
                    setClaveReabrir(null)
                  }}
                />
                <button
                  className="btn btn-primary btn-lg mt-4 w-full"
                  onClick={() => void reabrir()}
                  disabled={reabriendo || !frase.trim() || !clave}
                >
                  {reabriendo ? 'Reabriendo...' : 'Reabrir apertura'}
                </button>
              </section>
            </>
          ) : (
            <>
              {faltantes.length > 0 && (
                <p className="aviso mt-4 text-sm">
                  Faltan datos: {faltantes.join(', ')}. Puedes guardar lo que
                  sabes y completar el resto después.
                </p>
              )}

              {!datos.puede_vender && (
                <p className="aviso mt-3 text-sm" role="status">
                  Vender está bloqueado hasta que cargues el stock y su costo.
                </p>
              )}

              {datos.bloqueada && (
                <p className="aviso mt-3 text-sm" role="status">
                  La apertura ya tiene movimientos: los datos cargados no se
                  pueden cambiar; solo puedes completar lo que falta.
                </p>
              )}

              <Campo
                id="apertura-bolsillo"
                etiqueta="Bolsillo"
                ayuda="Esto es tu plat: efectivo, tarjetas, billeteras digitales. Es el dinero que utilizas a diario."
                valor={bolsillo}
                onValor={(valor) => {
                  setBolsillo(valor)
                  setClaveOperacion(null)
                }}
                sin={sinBolsillo}
                onSin={(valor) => {
                  setSinBolsillo(valor)
                  setClaveOperacion(null)
                }}
                bloqueado={bolsilloBloqueado}
                placeholder="Ej: 50000"
              />
              <Campo
                id="apertura-ahorro"
                etiqueta="Ahorro"
                ayuda="La plata que tienes guardada, quieta, para imprevistos o metas."
                valor={ahorro}
                onValor={(valor) => {
                  setAhorro(valor)
                  setClaveOperacion(null)
                }}
                sin={sinAhorro}
                onSin={(valor) => {
                  setSinAhorro(valor)
                  setClaveOperacion(null)
                }}
                bloqueado={ahorroBloqueado}
                placeholder="Ej: 30000"
              />
              {/* Advertencia explícita antes del stock */}
              {!sinPar && !parTieneValores && (
                <p className="aviso mt-3 text-sm" role="status">
                  <strong>Advertencia:</strong> para poder vender necesitas el stock y su costo.
                  Sin esos datos no podrás hacer ventas.
                </p>
              )}
              <Campo
                id="apertura-stock"
                etiqueta="Stock (gramos)"
                ayuda="Gramos totales de tabaco que tienes hoy."
                valor={stock}
                onValor={(valor) => {
                  setStock(valor)
                  setClaveOperacion(null)
                }}
                sin={sinPar}
                bloqueado={parBloqueado}
                placeholder="Ej: 2000"
              />
              <Campo
                id="apertura-costo"
                etiqueta="Costo del stock ($)"
                ayuda="Lo que pagaste por esos gramos, no el precio de venta."
                valor={costo}
                onValor={(valor) => {
                  setCosto(valor)
                  setClaveOperacion(null)
                }}
                sin={sinPar}
                onSin={(valor) => {
                  setSinPar(valor)
                  setClaveOperacion(null)
                }}
                textoSin="No lo sé todavía (stock y costo)"
                bloqueado={parBloqueado}
                placeholder="Ej: 18000"
              />

              <div className="mt-6 border-t border-[var(--linea)] pt-4">
                <button
                  className="btn btn-secondary btn-lg w-full"
                  onClick={() => void guardar(false)}
                  disabled={guardando}
                >
                  {guardando ? 'Guardando...' : 'Guardar lo que sé'}
                </button>
                <button
                  className="btn btn-primary btn-lg mt-2 w-full"
                  onClick={() => void guardar(true)}
                  disabled={guardando || !completa}
                >
                  Cerrar apertura
                </button>
                {!completa && (
                  <p className="mt-2 text-xs text-[var(--tinta-suave)]">
                    Para cerrar la apertura, completa los datos que faltan. Si no
                    sabes el stock o su costo, déjalos pendientes.
                  </p>
                )}
              </div>
            </>
          )}

          {error && (
            <p className="aviso mt-4 text-sm" role="alert">
              {error}
            </p>
          )}
          {ok && <p className="mt-4 text-sm text-[var(--verde)]">{ok}</p>}
        </>
      )}
    </div>
  )
}
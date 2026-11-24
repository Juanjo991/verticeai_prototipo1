import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { Icono } from '../components/Icono'
import { formatearMiles, soloDigitos } from '../formato'
import {
  guardarInventario,
  guardarTema,
  leerInventario,
  leerTema,
  type InventarioValor,
  type Tema,
} from '../preferencias'

export function Ajustes({ onSalir }: { onSalir: () => void }) {
  const [inventario, setInventario] = useState<InventarioValor>(
    () => leerInventario(),
  )
  const [tema, setTema] = useState<Tema>(() => leerTema())
  const [precioTexto, setPrecioTexto] = useState('')
  const [minimoTexto, setMinimoTexto] = useState('')
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [guardando, setGuardando] = useState(false)
  const claveOperacion = useRef<string | null>(null)
  const guardandoRef = useRef(false)

  function cargarConfig() {
    api
      .config()
      .then((c) => {
        setPrecioTexto(String(c.precio_referencia_gramo))
        setMinimoTexto(String(c.stock_minimo_g))
      })
      .catch((ex) => {
        setErrorCarga(
          ex instanceof HttpError
            ? ex.message
            : 'No pude cargar los precios y el stock mínimo.',
        )
      })
      .finally(() => setCargando(false))
  }

  useEffect(() => {
    cargarConfig()
  }, [])

  function cambiarInventario(valor: InventarioValor) {
    setInventario(valor)
    guardarInventario(valor)
  }

  function cambiarTema(valor: Tema) {
    setTema(valor)
    guardarTema(valor)
  }

  function limpiarMensajes() {
    setError('')
    setOk('')
    claveOperacion.current = null
  }

  async function guardarConfig() {
    if (guardandoRef.current) return
    const precio = Number(precioTexto)
    const minimo = minimoTexto === '' ? 0 : Number(minimoTexto)
    if (!Number.isInteger(precio) || precio < 1) {
      setError('El precio por gramo tiene que ser un entero mayor que cero.')
      return
    }
    if (!Number.isInteger(minimo) || minimo < 0) {
      setError('El stock mínimo tiene que ser un entero igual o mayor que cero.')
      return
    }

    guardandoRef.current = true
    setGuardando(true)
    setError('')
    setOk('')
    const clave = claveOperacion.current ?? crypto.randomUUID()
    claveOperacion.current = clave
    try {
      await api.guardarConfig(
        {
          precio_referencia_gramo: precio,
          stock_minimo_g: minimo,
        },
        clave,
      )
      claveOperacion.current = null
      setPrecioTexto(String(precio))
      setMinimoTexto(String(minimo))
      setOk('Guardado.')
    } catch (ex) {
      setError(
        ex instanceof HttpError
          ? ex.message
          : 'No pude guardar los precios y el stock mínimo.',
      )
    } finally {
      guardandoRef.current = false
      setGuardando(false)
    }
  }

  return (
    <div className="aparece pb-10">
      <header>
        <p className="etiqueta">Vértice</p>
        <h1 className="titulo mt-1 text-3xl">Ajustes</h1>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Preferencias de este teléfono y datos de la apertura del negocio.
        </p>
      </header>

      <section className="mt-6">
        <h2 className="titulo text-xl">Apariencia</h2>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Claro u oscuro. Se guarda en este teléfono.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`chip ${tema === 'claro' ? 'chip-activo' : ''}`}
            onClick={() => cambiarTema('claro')}
          >
            Claro
          </button>
          <button
            type="button"
            className={`chip ${tema === 'oscuro' ? 'chip-activo' : ''}`}
            onClick={() => cambiarTema('oscuro')}
          >
            Oscuro
          </button>
        </div>
      </section>

      <section className="mt-6 border-t border-[var(--linea)] pt-4">
        <h2 className="titulo text-xl">Inventario</h2>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Elige cómo se muestra el valor del inventario en el Home. La página
          del Negocio muestra las dos valorizaciones.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`chip ${inventario === 'costo' ? 'chip-activo' : ''}`}
            onClick={() => cambiarInventario('costo')}
          >
            A costo
          </button>
          <button
            type="button"
            className={`chip ${inventario === 'venta' ? 'chip-activo' : ''}`}
            onClick={() => cambiarInventario('venta')}
          >
            A precio de venta
          </button>
        </div>
      </section>

      <section className="mt-6 border-t border-[var(--linea)] pt-4">
        <h2 className="titulo text-xl">Precios y stock</h2>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          La referencia para vender y el aviso para volver a comprar.
        </p>

        {cargando ? (
          <p className="etiqueta mt-4">Cargando precios y stock…</p>
        ) : errorCarga ? (
          <div className="aviso mt-4 text-sm" role="alert">
            <p>{errorCarga}</p>
            <button
              type="button"
              className="mt-2 font-semibold underline"
              onClick={() => {
                setCargando(true)
                setErrorCarga('')
                cargarConfig()
              }}
            >
              Reintentar
            </button>
          </div>
        ) : (
          <>
            <label htmlFor="precio-gramo" className="etiqueta mt-4 mb-2 block">
              Precio de venta por gramo
            </label>
            <input
              id="precio-gramo"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="campo num text-2xl"
              value={formatearMiles(precioTexto)}
              onChange={(e) => {
                setPrecioTexto(soloDigitos(e.target.value))
                limpiarMensajes()
              }}
            />
            <p className="mt-1 text-xs text-[var(--tinta-suave)]">
              Es la referencia de las próximas ventas y de la valorización del
              stock. No cambia las ventas ya guardadas; en Vender puedes cobrar
              otro monto.
            </p>

            <label htmlFor="stock-minimo" className="etiqueta mt-4 mb-2 block">
              Stock mínimo
            </label>
            <input
              id="stock-minimo"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="campo num text-2xl"
              value={formatearMiles(minimoTexto)}
              onChange={(e) => {
                setMinimoTexto(soloDigitos(e.target.value))
                limpiarMensajes()
              }}
              placeholder="0"
            />
            <p className="mt-1 text-xs text-[var(--tinta-suave)]">
              Si el stock queda en este número o menos, el Home avisa que toca
              comprar. 0 significa sin aviso.
            </p>

            {error && (
              <p className="aviso mt-3 text-sm" role="alert">
                {error}
              </p>
            )}
            {ok && (
              <p className="mt-3 text-sm font-semibold text-[var(--verde)]" role="status">
                {ok}
              </p>
            )}

            <button
              type="button"
              className="boton boton-primario mt-4 w-full"
              onClick={() => void guardarConfig()}
              disabled={guardando}
            >
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </>
        )}
      </section>

      <section className="mt-6 border-t border-[var(--linea)] pt-4">
        <h2 className="titulo text-xl">El negocio</h2>
        <p className="mt-2 text-sm text-[var(--tinta-suave)]">
          Los datos con los que Vértice calcula el stock y el margen.
        </p>
        <Link
          to="/apertura"
          className="fila-libro mt-2 flex items-center justify-between py-3 text-sm"
        >
          <span>Apertura</span>
          <Icono nombre="flecha" tamano={18} />
        </Link>
      </section>

      <section className="mt-6 border-t border-[var(--linea)] pt-4">
        <h2 className="titulo text-xl">Sesión</h2>
        <button
          type="button"
          className="fila-libro mt-2 flex w-full items-center justify-between py-3 text-left text-sm"
          onClick={onSalir}
        >
          <span>Cerrar sesión</span>
          <Icono nombre="cerrar" tamano={18} />
        </button>
      </section>
    </div>
  )
}

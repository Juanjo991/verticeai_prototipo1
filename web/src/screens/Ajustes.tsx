import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { ChipSelector } from '../components/ChipSelector'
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
import { ejecutarEscritura } from '../offlineQueue'

export function Ajustes({ onSalir }: { onSalir: () => void }) {
  const [inventario, setInventario] = useState<InventarioValor>(
    () => leerInventario(),
  )
  const [tema, setTema] = useState<Tema>(() => leerTema())
  const [nombreNegocio, setNombreNegocio] = useState('')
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
        setNombreNegocio(c.nombre_negocio)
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

    const cuerpo = {
      nombre_negocio: nombreNegocio.trim(),
      precio_referencia_gramo: precio,
      stock_minimo_g: minimo,
    }

    const resultado = await ejecutarEscritura<{ ok: boolean }>(
      () => api.guardarConfig(cuerpo, clave),
      {
        metodo: 'PATCH',
        ruta: '/api/v1/config',
        cuerpo,
        claveIdempotencia: clave,
        onExito: () => {
          claveOperacion.current = null
          setPrecioTexto(String(precio))
          setMinimoTexto(String(minimo))
          setOk('Guardado.')
        },
        onError: (ex) => {
          setError(ex.mensaje)
        },
      }
    )

    guardandoRef.current = false
    setGuardando(false)

    if (!resultado.ok) {
      return
    }
  }

  return (
    <div className="aparece pb-10">
      <header>
        <p className="etiqueta">Vértice</p>
        <h1 className="text-h2 mt-1">Ajustes</h1>
        <p className="mt-2 text-sm tinta-suave">
          Preferencias de este teléfono y datos de la apertura del negocio.
        </p>
      </header>

      <section className="mt-6">
        <h2 className="text-h3">Apariencia</h2>
        <p className="mt-2 text-sm tinta-suave">
          Claro, oscuro o blanco y negro. Se guarda en este teléfono.
        </p>
        <ChipSelector<Tema>
          items={[
            { value: 'claro', label: 'Claro' },
            { value: 'oscuro', label: 'Oscuro' },
            { value: 'mono', label: 'Blanco y negro' },
          ]}
          selected={tema}
          onSelect={(valor) => cambiarTema(valor)}
        />
      </section>

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">Inventario</h2>
        <p className="mt-2 text-sm tinta-suave">
          Elige cómo se muestra el valor del inventario en la pantalla del
          Negocio. La página del Negocio muestra las dos valorizaciones.
        </p>
        <ChipSelector<'costo' | 'venta'>
          items={[
            { value: 'costo', label: 'A costo' },
            { value: 'venta', label: 'A precio de venta' },
          ]}
          selected={inventario}
          onSelect={(valor) => cambiarInventario(valor)}
        />
      </section>

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">Tu negocio</h2>
        <p className="mt-2 text-sm tinta-suave">
          El nombre, la referencia para vender y el aviso para volver a comprar.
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
            <label htmlFor="nombre-negocio" className="etiqueta mt-4 mb-2 block">
              Nombre del negocio
            </label>
            <input
              id="nombre-negocio"
              type="text"
              maxLength={40}
              autoComplete="off"
              className="input"
              value={nombreNegocio}
              onChange={(e) => {
                setNombreNegocio(e.target.value)
                limpiarMensajes()
              }}
              placeholder="Aparece en el Inicio"
            />

            <label htmlFor="precio-gramo" className="etiqueta mt-4 mb-2 block">
              Precio de venta por gramo
            </label>
            <input
              id="precio-gramo"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="input input-mono text-mono-lg"
              value={formatearMiles(precioTexto)}
              onChange={(e) => {
                setPrecioTexto(soloDigitos(e.target.value))
                limpiarMensajes()
              }}
            />
            <p className="mt-1 text-xs tinta-suave">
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
              className="input input-mono text-mono-lg"
              value={formatearMiles(minimoTexto)}
              onChange={(e) => {
                setMinimoTexto(soloDigitos(e.target.value))
                limpiarMensajes()
              }}
              placeholder="0"
            />
            <p className="mt-1 text-xs tinta-suave">
              Si el stock queda en este número o menos, el Home avisa que toca
              comprar. 0 significa sin aviso.
            </p>

            {error && (
              <p className="aviso mt-3 text-sm" role="alert">
                {error}
              </p>
            )}
            {ok && (
              <p className="mt-3 text-sm font-semibold tinta" role="status">
                {ok}
              </p>
            )}

            <button
              type="button"
              className="btn btn-primary btn-lg mt-4 w-full"
              onClick={() => void guardarConfig()}
              disabled={guardando}
            >
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </>
        )}
      </section>

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">El negocio</h2>
        <p className="mt-2 text-sm tinta-suave">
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

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">Respaldo y datos</h2>
        <p className="mt-2 text-sm tinta-suave">
          Copias de seguridad de la base y conexión con Google Drive.
        </p>
        <Link
          to="/respaldo"
          className="fila-libro mt-2 flex items-center justify-between py-3 text-sm"
        >
          <span>Respaldo</span>
          <Icono nombre="flecha" tamano={18} />
        </Link>
      </section>

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">Sesión</h2>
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

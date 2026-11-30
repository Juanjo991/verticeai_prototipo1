import { useState } from 'react'
import { api, HttpError } from '../api'
import {
  Advertencias,
  CampoNumero,
  CampoTexto,
  SelectorFecha,
} from '../components/Campo'
import { ChipSelector } from '../components/ChipSelector'
import { BotonVolver, useVolver } from '../navegacion'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { MovimientoCreado } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const CATEGORIAS = [
  { valor: 'transporte', etiqueta: 'Transporte' },
  { valor: 'packaging', etiqueta: 'Packaging' },
  { valor: 'alimentacion', etiqueta: 'Alimentación' },
  { valor: 'herramientas', etiqueta: 'Herramientas' },
  { valor: 'servicios', etiqueta: 'Servicios' },
  { valor: 'marketing', etiqueta: 'Marketing' },
  { valor: 'mantenimiento', etiqueta: 'Mantenimiento' },
  { valor: 'otro', etiqueta: 'Otro' },
]

export function Gasto() {
  const [categoria, setCategoria] = useState('transporte')
  const [categoriaNombre, setCategoriaNombre] = useState('')
  const [montoTexto, setMontoTexto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<MovimientoCreado | null>(null)

  const montoNumero = Number(montoTexto) || 0
  const volver = useVolver()
  const nombreCategoria = categoria === 'otro'
    ? categoriaNombre.trim() || 'Otro'
    : CATEGORIAS.find((c) => c.valor === categoria)?.etiqueta ?? categoria
  async function guardar() {
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe lo que gastaste.')
      return
    }
    if (categoria === 'otro' && !categoriaNombre.trim()) {
      setError('Escribe el nombre de la categoría.')
      document.getElementById('gasto-categoria-nombre')?.focus()
      return
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    await ejecutarEscritura<MovimientoCreado>(
      () => api.crearGasto({
        categoria,
        categoria_detalle: categoria === 'otro'
          ? categoriaNombre.trim()
          : undefined,
        monto_clp: montoNumero,
        fecha,
        nota: nota.trim() || undefined,
      }, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/gastos',
        cuerpo: {
          categoria,
          categoria_detalle: categoria === 'otro' ? categoriaNombre.trim() : undefined,
          monto_clp: montoNumero,
          fecha,
          nota: nota.trim() || undefined,
        },
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setResultado(r)
        },
        onError: (ex) => {
          setError(ex instanceof HttpError ? ex.message : 'No pude guardar el gasto.')
        },
      }
    )

    setGuardando(false)
  }

  function otroGasto() {
    setResultado(null)
    setCategoria('transporte')
    setCategoriaNombre('')
    setMontoTexto('')
    setNota('')
    setFecha(getHoyNegocio())
    setError('')
    setClaveOperacion(null)
  }

  if (resultado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Gasto guardado</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">{nombreCategoria}</p>
          <h1 className="titulo mt-2 text-[3rem]">{clp(montoNumero)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            Salió de la caja del negocio.
          </p>
        </div>

        <Advertencias items={resultado.advertencias} />

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="btn btn-destructive btn-md"
            onClick={otroGasto}
          >
            Otro gasto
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
    <div className="aparece pb-28">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Negocio</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Gasto del negocio</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Baja la ganancia. No es una compra de inventario.
      </p>

      <p className="etiqueta mt-5 mb-2">Categoría</p>
      <ChipSelector
        items={CATEGORIAS.map((c) => ({
          value: c.valor,
          label: c.etiqueta,
        }))}
        selected={categoria}
        onSelect={(valor) => {
          setCategoria(valor)
          setClaveOperacion(null)
        }}
      />

      {categoria === 'transporte' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Combustible, pasajes y mantención del vehículo. Aunque el viaje sea
          personal, el vehículo está al servicio del negocio.
        </p>
      )}

      {categoria === 'packaging' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Bolsas, etiquetas, papel kraft, precintos, cajas, etiquetadora.
        </p>
      )}

      {categoria === 'alimentacion' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Almuerzo de trabajo, café, agua, snacks en el mostrador.
        </p>
      )}

      {categoria === 'herramientas' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Balanza, cortadora, cinta métrica, útiles de mostrador.
        </p>
      )}

      {categoria === 'servicios' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Luz, agua, internet, teléfono, alquiler del local, seguros.
        </p>
      )}

      {categoria === 'marketing' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Flyers, redes sociales, carteles, degustaciones, promociones.
        </p>
      )}

      {categoria === 'mantenimiento' && (
        <p className="mt-2 text-xs text-[var(--tinta-suave)]">
          Reparaciones del local, pintura, fontanería, electricidad.
        </p>
      )}

      {categoria === 'otro' && (
        <CampoTexto
          id="gasto-categoria-nombre"
          etiqueta="Nombre de la categoría"
          valor={categoriaNombre}
          onValor={(valor) => {
            setCategoriaNombre(valor)
            setClaveOperacion(null)
          }}
          placeholder="Ej: pesas, pocillos, bolsas, permisos"
          ayuda="Así aparece en la billetera del negocio y en los reportes. Máx. 40 caracteres."
        />
      )}

      <CampoNumero
        id="gasto-monto"
        etiqueta="Monto"
        valor={montoTexto}
        onValor={(valor) => {
          setMontoTexto(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: 3000"
      />

      <SelectorFecha
        valor={fecha}
        onCambio={(nueva) => {
          setFecha(nueva)
          setClaveOperacion(null)
        }}
      />

      <CampoTexto
        id="gasto-nota"
        etiqueta="Nota (opcional)"
        valor={nota}
        onValor={(valor) => {
          setNota(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: pasaje al centro"
        multilinea
      />

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 mt-6 border-t border-[var(--linea)] bg-[var(--paper)] py-3">
        <button
          className="btn btn-destructive btn-lg w-full"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Guardar gasto · ${clp(montoNumero)}`}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          El gasto baja la ganancia; no es inventario.
        </p>
      </div>
    </div>
  )
}

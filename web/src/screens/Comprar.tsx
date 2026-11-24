import { useEffect, useState } from 'react'
import { api, HttpError } from '../api'
import {
  Advertencias,
  CampoNumero,
  CampoTexto,
  SelectorFecha,
} from '../components/Campo'
import { ChipSelector } from '../components/ChipSelector'
import { BotonVolver, useVolver } from '../navegacion'
import { clp, gramos } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { CompraCreada } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const KILOS = [
  { valor: 100, etiqueta: '100 g' },
  { valor: 500, etiqueta: '500 g' },
  { valor: 1000, etiqueta: '1 kg' },
]

export function Comprar() {
  const [gramosTexto, setGramosTexto] = useState('')
  const [montoTexto, setMontoTexto] = useState('')
  const [proveedor, setProveedor] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [proveedores, setProveedores] = useState<string[]>([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<CompraCreada | null>(null)
  const [stockDespues, setStockDespues] = useState<number | null>(null)

  useEffect(() => {
    api
      .proveedores()
      .then((r) => setProveedores(r.proveedores))
      .catch(() => undefined)
  }, [])

  const gramosNumero = Number(gramosTexto) || 0
  const montoNumero = Number(montoTexto) || 0
  const volver = useVolver()
  const costoGramo = gramosNumero > 0 && montoNumero > 0
    ? Math.round(montoNumero / gramosNumero)
    : 0

  function editarGramos(valor: string) {
    setGramosTexto(valor)
    setClaveOperacion(null)
  }

  function editarMonto(valor: string) {
    setMontoTexto(valor)
    setClaveOperacion(null)
  }

  async function guardar() {
    if (!Number.isInteger(gramosNumero) || gramosNumero <= 0) {
      setError('Escribe los gramos que compraste.')
      return
    }
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe lo que pagaste en total.')
      return
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    await ejecutarEscritura<CompraCreada>(
      () => api.crearCompra({
        gramos: gramosNumero,
        monto_clp: montoNumero,
        fecha,
        proveedor: proveedor.trim() || undefined,
        nota: nota.trim() || undefined,
      }, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/compras',
        cuerpo: {
          gramos: gramosNumero,
          monto_clp: montoNumero,
          fecha,
          proveedor: proveedor.trim() || undefined,
          nota: nota.trim() || undefined,
        },
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setResultado(r)
          api
            .stock()
            .then((respuesta) => setStockDespues(respuesta.stock.gramos))
            .catch(() => undefined)
        },
        onError: (ex) => {
          setError(ex instanceof HttpError ? ex.message : 'No pude guardar la compra.')
        },
      }
    )

    setGuardando(false)
  }

  function otraCompra() {
    setResultado(null)
    setGramosTexto('')
    setMontoTexto('')
    setProveedor('')
    setNota('')
    setFecha(getHoyNegocio())
    setError('')
    setClaveOperacion(null)
    setStockDespues(null)
  }

  if (resultado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Compra guardada</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">Entró stock</p>
          <h1 className="titulo mt-2 text-[3rem]">{gramos(gramosNumero)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {clp(montoNumero)} · {proveedor.trim() || 'sin proveedor'}
          </p>
        </div>

        <div className="tarjeta mt-6 p-4">
          <div className="fila">
            <span className="etiqueta">Costo por gramo</span>
            <span className="num">{clp(costoGramo)}</span>
          </div>
          {stockDespues !== null && (
            <div className="fila mt-2">
              <span className="etiqueta">Stock actualizado</span>
              <span className="num">{gramos(stockDespues)}</span>
            </div>
          )}
        </div>

        <Advertencias items={resultado.advertencias} />

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="boton flex items-center justify-center"
            onClick={otraCompra}
          >
            Otra compra
          </button>
          <button
            type="button"
            className="boton flex items-center justify-center"
            onClick={volver.irAtras}
          >
            {volver.etiqueta}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Negocio</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Entró stock.</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Anota los gramos y lo que pagaste. El costo por gramo se calcula solo.
      </p>

      <ChipSelector
        items={KILOS.map((k) => ({
          value: k.valor,
          label: k.etiqueta,
        }))}
        selected={gramosNumero}
        onSelect={(valor) => editarGramos(String(valor))}
      />

      <CampoNumero
        id="compra-gramos"
        etiqueta="Gramos"
        valor={gramosTexto}
        onValor={editarGramos}
        placeholder="Ej: 5000"
      />
      <CampoNumero
        id="compra-monto"
        etiqueta="Lo que pagaste"
        valor={montoTexto}
        onValor={editarMonto}
        placeholder="Ej: 45000"
        ayuda="El total de la compra, no por gramo."
      />

      {costoGramo > 0 && (
        <div className="tarjeta mt-3 flex items-center justify-between p-3">
          <span className="etiqueta">Costo por gramo</span>
          <span className="num text-lg">{clp(costoGramo)}</span>
        </div>
      )}

      <CampoTexto
        id="compra-proveedor"
        etiqueta="Proveedor (opcional)"
        valor={proveedor}
        onValor={(valor) => {
          setProveedor(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: Distribuidora Sur"
      />

      {proveedores.length > 0 && (
        <ChipSelector
          items={proveedores.map((nombre) => ({
            value: nombre,
            label: nombre,
          }))}
          selected={proveedor || null}
          onSelect={(valor) => {
            setProveedor(valor)
            setClaveOperacion(null)
          }}
          allowDeselect
        />
      )}

      <SelectorFecha
        valor={fecha}
        onCambio={(nueva) => {
          setFecha(nueva)
          setClaveOperacion(null)
        }}
      />

      <CampoTexto
        id="compra-nota"
        etiqueta="Nota (opcional)"
        valor={nota}
        onValor={(valor) => {
          setNota(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: pagué en efectivo"
        multilinea
      />

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-[var(--linea)] pb-2 pt-3">
        <button
          className="boton boton-verde w-full text-lg"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Guardar compra · ${clp(montoNumero)}`}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          Sale de la caja del Negocio; entra al inventario y no es un gasto.
        </p>
      </div>
    </div>
  )
}

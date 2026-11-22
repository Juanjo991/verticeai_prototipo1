import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import {
  Advertencias,
  CampoNumero,
  CampoTexto,
  SelectorFecha,
} from '../components/Campo'
import { Icono } from '../components/Icono'
import { clp, hoyLocal } from '../formato'
import type { MovimientoCreado } from '../types'

const CATEGORIAS = [
  { valor: 'transporte', etiqueta: 'Transporte' },
  { valor: 'packaging', etiqueta: 'Packaging' },
  { valor: 'otro', etiqueta: 'Otro' },
]

export function Gasto() {
  const [categoria, setCategoria] = useState('transporte')
  const [montoTexto, setMontoTexto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(hoyLocal())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<MovimientoCreado | null>(null)

  const montoNumero = Number(montoTexto) || 0
  const nombreCategoria = CATEGORIAS.find((c) => c.valor === categoria)?.etiqueta
    ?? categoria

  async function guardar() {
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe lo que gastaste.')
      return
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)
    try {
      const r = await api.crearGasto({
        categoria,
        monto_clp: montoNumero,
        fecha,
        nota: nota.trim() || undefined,
      }, clave)
      setClaveOperacion(null)
      setResultado(r)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude guardar el gasto.')
    } finally {
      setGuardando(false)
    }
  }

  function otroGasto() {
    setResultado(null)
    setCategoria('transporte')
    setMontoTexto('')
    setNota('')
    setFecha(hoyLocal())
    setError('')
    setClaveOperacion(null)
  }

  if (resultado) {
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
            className="boton boton-tabaco flex items-center justify-center"
            onClick={otroGasto}
          >
            Otro gasto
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
        <Link
          to="/registrar"
          className="boton flex items-center gap-2 px-3"
          aria-label="Volver a Registrar"
        >
          <Icono nombre="atras" tamano={18} />
          Registrar
        </Link>
        <p className="etiqueta">Gasto</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Salió plata.</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Un gasto del negocio baja la ganancia. No es una compra de stock.
      </p>

      <p className="etiqueta mt-5 mb-2">Categoría</p>
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIAS.map((c) => (
          <button
            key={c.valor}
            type="button"
            className={`chip ${categoria === c.valor ? 'chip-activo' : ''}`}
            onClick={() => {
              setCategoria(c.valor)
              setClaveOperacion(null)
            }}
          >
            {c.etiqueta}
          </button>
        ))}
      </div>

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
          className="boton boton-primario w-full text-lg"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Guardar gasto · ${clp(montoNumero)}`}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          El gasto no es una compra de stock.
        </p>
      </div>
    </div>
  )
}

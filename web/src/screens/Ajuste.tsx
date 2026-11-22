import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { CampoNumero, CampoTexto, SelectorFecha } from '../components/Campo'
import { Icono } from '../components/Icono'
import { clp, gramos, hoyLocal } from '../formato'
import type { AjusteCreado } from '../types'

const TIPOS = [
  {
    valor: 'faltante',
    etiqueta: 'Faltante',
    ayuda: 'Salió stock sin venta: merma, consumo, regalo o pérdida.',
  },
  {
    valor: 'sobrante',
    etiqueta: 'Sobrante',
    ayuda: 'Apareció stock que no estaba anotado.',
  },
]

const MOTIVOS = ['Consumo personal', 'Se perdió', 'Regalo', 'Conteo']

export function Ajuste() {
  const [tipo, setTipo] = useState('faltante')
  const [gramosTexto, setGramosTexto] = useState('')
  const [motivo, setMotivo] = useState('')
  const [fecha, setFecha] = useState(hoyLocal())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<AjusteCreado | null>(null)

  const gramosNumero = Number(gramosTexto) || 0
  const tipoActual = TIPOS.find((t) => t.valor === tipo) ?? TIPOS[0]

  async function guardar() {
    if (!Number.isInteger(gramosNumero) || gramosNumero <= 0) {
      setError('Escribe los gramos del ajuste.')
      return
    }
    if (!motivo.trim()) {
      setError('Escribe el motivo del ajuste.')
      return
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)
    try {
      const r = await api.crearAjuste({
        tipo,
        gramos: gramosNumero,
        motivo: motivo.trim(),
        fecha,
      }, clave)
      setClaveOperacion(null)
      setResultado(r)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude guardar el ajuste.')
    } finally {
      setGuardando(false)
    }
  }

  function otroAjuste() {
    setResultado(null)
    setTipo('faltante')
    setGramosTexto('')
    setMotivo('')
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
          <p className="etiqueta">Ajuste guardado</p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">{tipoActual.etiqueta}</p>
          <h1 className="titulo mt-2 text-[3rem]">{gramos(gramosNumero)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {motivo || 'Sin motivo'}
          </p>
        </div>

        <div className="tarjeta mt-6 p-4">
          <div className="fila">
            <span className="etiqueta">Valor al costo</span>
            <span className="num">{clp(resultado.costo_total_clp)}</span>
          </div>
          <p className="mt-2 text-xs text-[var(--tinta-suave)]">
            {tipo === 'faltante'
              ? 'El faltante baja el stock y no resta la ganancia.'
              : 'El sobrante vuelve al stock.'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="boton boton-tabaco flex items-center justify-center"
            onClick={otroAjuste}
          >
            Otro ajuste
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
        <p className="etiqueta">Ajuste de stock</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">El stock no calza.</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Sirve para merma, consumo personal, regalo o un sobrante. No es una
        venta.
      </p>

      <p className="etiqueta mt-5 mb-2">Tipo</p>
      <div className="grid grid-cols-2 gap-2">
        {TIPOS.map((t) => (
          <button
            key={t.valor}
            type="button"
            className={`chip ${tipo === t.valor ? 'chip-activo' : ''}`}
            onClick={() => {
              setTipo(t.valor)
              setClaveOperacion(null)
            }}
          >
            {t.etiqueta}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--tinta-suave)]">
        {tipoActual.ayuda}
      </p>

      <CampoNumero
        id="ajuste-gramos"
        etiqueta="Gramos"
        valor={gramosTexto}
        onValor={(valor) => {
          setGramosTexto(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: 50"
      />

      <CampoTexto
        id="ajuste-motivo"
        etiqueta="Motivo"
        valor={motivo}
        onValor={(valor) => {
          setMotivo(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: consumo personal"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <button
            key={m}
            type="button"
            className={`chip ${motivo === m ? 'chip-activo' : ''}`}
            onClick={() => {
              setMotivo(m)
              setClaveOperacion(null)
            }}
          >
            {m}
          </button>
        ))}
      </div>

      <SelectorFecha
        valor={fecha}
        onCambio={(nueva) => {
          setFecha(nueva)
          setClaveOperacion(null)
        }}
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
          {guardando ? 'Guardando…' : 'Guardar ajuste'}
        </button>
        <p className="mt-1 text-center text-xs text-[var(--tinta-suave)]">
          El ajuste no suma ingreso ni cambia la ganancia.
        </p>
      </div>
    </div>
  )
}

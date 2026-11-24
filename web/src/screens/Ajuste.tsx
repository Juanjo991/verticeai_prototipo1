import { useState } from 'react'
import { api, HttpError } from '../api'
import { CampoNumero, CampoTexto, SelectorFecha } from '../components/Campo'
import { BotonVolver, useVolver } from '../navegacion'
import { clp, gramos } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { AjusteCreado } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const TIPOS = [
  {
    valor: 'faltante',
    etiqueta: 'Salida de stock',
    ayuda: 'Salió stock sin venta: merma, consumo, regalo o pérdida.',
  },
  {
    valor: 'sobrante',
    etiqueta: 'Entrada de stock',
    ayuda: 'Apareció stock que no estaba anotado.',
  },
]

const MOTIVOS = ['Consumo personal', 'Se perdió', 'Regalo', 'Conteo', 'Otro']

export function Ajuste() {
  const [tipo, setTipo] = useState('faltante')
  const [gramosTexto, setGramosTexto] = useState('')
  const [motivo, setMotivo] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<AjusteCreado | null>(null)

  const gramosNumero = Number(gramosTexto) || 0
  const tipoActual = TIPOS.find((t) => t.valor === tipo) ?? TIPOS[0]
  const volver = useVolver()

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

    await ejecutarEscritura<AjusteCreado>(
      () => api.crearAjuste({
        tipo,
        gramos: gramosNumero,
        motivo: motivo.trim(),
        fecha,
      }, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/ajustes',
        cuerpo: {
          tipo,
          gramos: gramosNumero,
          motivo: motivo.trim(),
          fecha,
        },
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setResultado(r)
        },
        onError: (ex) => {
          setError(ex instanceof HttpError ? ex.message : 'No pude guardar el ajuste.')
        },
      }
    )

    setGuardando(false)
  }

  function otroAjuste() {
    setResultado(null)
    setTipo('faltante')
    setGramosTexto('')
    setMotivo('')
    setFecha(getHoyNegocio())
    setError('')
    setClaveOperacion(null)
  }

  if (resultado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <BotonVolver />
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
              ? 'La salida baja el stock y no resta la ganancia.'
              : 'La entrada vuelve al stock.'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="boton boton-primario flex items-center justify-center"
            onClick={otroAjuste}
          >
            Otro ajuste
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
    <div className="aparece pb-28">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Negocio</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Ajuste de stock</h1>
      <p className="mt-2 max-w-[34ch] text-sm text-[var(--tinta-suave)]">
        Cuando el conteo no coincide, ajusta hacia arriba o abajo y deja el
        motivo.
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
              if (m === 'Otro') {
                setMotivo('')
                document.getElementById('ajuste-motivo')?.focus()
              } else {
                setMotivo(m)
              }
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
          className="boton boton-verde w-full text-lg"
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

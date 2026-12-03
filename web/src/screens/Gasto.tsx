import { useState } from 'react'
import { api } from '../api'
import {
  Advertencias,
  CampoNumero,
  CampoTexto,
  SelectorFecha,
} from '../components/Campo'
import { SelectorCategoria } from '../components/SelectorCategoria'
import { comoGasto } from '../categorias'
import { Monto } from '../components/Monto'
import { BotonVolver, useVolver } from '../navegacion'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { Categoria, MovimientoCreado } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

export function Gasto() {
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [montoTexto, setMontoTexto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<MovimientoCreado | null>(null)

  const montoNumero = Number(montoTexto) || 0
  const volver = useVolver()
  async function guardar() {
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe lo que gastaste.')
      return
    }
    if (!categoria) {
      setError('Elige una categoría.')
      return
    }
    const cuerpo = {
      ...comoGasto(categoria),
      monto_clp: montoNumero,
      fecha,
      nota: nota.trim() || undefined,
    }

    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    const resultado = await ejecutarEscritura<MovimientoCreado>(
      () => api.crearGasto(cuerpo, clave),
      {
        metodo: 'POST',
        ruta: '/api/v1/gastos',
        cuerpo,
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setResultado(r)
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

  function otroGasto() {
    setResultado(null)
    setCategoria(null)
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
          <p className="etiqueta">{categoria?.nombre}</p>
          <Monto valor={montoNumero} cifra className="mt-2" />
          <p className="mt-2 tinta-suave">
            Salió de la caja del negocio.
          </p>
        </div>

        <Advertencias items={resultado.advertencias} />

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="btn btn-primary btn-md"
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

      <h1 className="text-h2 mt-6">Gasto del negocio</h1>
      <p className="mt-2 max-w-[34ch] text-sm tinta-suave">
        Baja la ganancia. No es una compra de inventario.
      </p>

      <SelectorCategoria
        ambito="negocio"
        elegida={categoria}
        onElegir={(c) => {
          setCategoria(c)
          setClaveOperacion(null)
          setError('')
        }}
      />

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

      <div className="sticky bottom-0 mt-6 border-t border-[var(--border)] bg-[var(--surface-raised)] py-3">
        <button
          className="btn btn-primary btn-lg w-full"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Guardar gasto · ${clp(montoNumero)}`}
        </button>
        <p className="mt-1 text-center text-xs tinta-suave">
          El gasto baja la ganancia; no es inventario.
        </p>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { SelectorFecha } from '../components/Campo'
import { ChipSelector } from '../components/ChipSelector'
import { BotonVolver, useVolver } from '../navegacion'
import { gramos, soloDigitos } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { AjusteCreado } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const CHIPS = [1, 2, 3, 5]
// El núcleo cuenta el consumo propio por este motivo (consumo_propio).
const MOTIVO = 'Consumo personal'

// Lo que fumo: una salida de stock que no es venta ni resta la ganancia.
export function Consumo() {
  const [gramosTexto, setGramosTexto] = useState('1')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [mes, setMes] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState<'guardado' | 'en-cola' | null>(null)
  const clave = useRef<string | null>(null)
  const volver = useVolver()
  const g = Number(gramosTexto) || 0

  useEffect(() => {
    api.panel().then((p) => setMes(p.consumo_propio_mes)).catch(() => undefined)
  }, [listo])

  function cambiar(accion: () => void) {
    accion()
    setError('')
    clave.current = null
  }

  async function guardar() {
    if (guardando) return
    if (g <= 0) {
      setError('Escribe los gramos.')
      return
    }
    setGuardando(true)
    clave.current ??= crypto.randomUUID()
    const cuerpo = { tipo: 'faltante', gramos: g, motivo: MOTIVO, fecha }
    const r = await ejecutarEscritura<AjusteCreado>(
      () => api.crearAjuste(cuerpo, clave.current!),
      {
        metodo: 'POST',
        ruta: '/api/v1/ajustes',
        cuerpo,
        claveIdempotencia: clave.current,
      },
    )
    setGuardando(false)
    if (r.ok) setListo('guardado')
    else if (r.error.codigo === 'red') setListo('en-cola')
    else setError(r.error.mensaje)
  }

  if (listo) {
    return (
      <div className="aparece">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">
            {listo === 'guardado' ? 'Anotado' : 'Sin conexión'}
          </p>
        </header>
        <div className="mt-10">
          <h1 className="text-h1 num">{gramos(g)}</h1>
          <p className="mt-2 tinta-suave">
            {listo === 'guardado'
              ? 'Salió del stock. No es venta y no resta la ganancia.'
              : 'Quedó en este teléfono y se envía cuando vuelva la red.'}
          </p>
          {listo === 'guardado' && mes !== null && (
            <p className="mt-4 text-sm">Este mes llevas {gramos(mes)}.</p>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg mt-8 w-full"
          onClick={volver.irAtras}
        >
          {volver.etiqueta}
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="aparece pb-36">
        <header className="fila">
          <BotonVolver />
          <p className="etiqueta">Consumo personal</p>
        </header>

        <h1 className="text-h2 mt-6 mb-4">¿Cuánto fumaste?</h1>
        <ChipSelector
          items={CHIPS.map((c) => ({ value: c, label: `${c} g` }))}
          selected={g}
          onSelect={(c) => cambiar(() => setGramosTexto(String(c)))}
          ariaLabel="Gramos"
        />

        <label htmlFor="consumo-gramos" className="etiqueta mt-5 mb-2 block">
          Gramos
        </label>
        <input
          id="consumo-gramos"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className="input input-mono text-mono-lg"
          value={gramosTexto}
          onChange={(e) => cambiar(() => setGramosTexto(soloDigitos(e.target.value)))}
        />

        <SelectorFecha
          valor={fecha}
          onCambio={(f) => cambiar(() => setFecha(f))}
        />

        {mes !== null && (
          <p className="mt-6 text-sm tinta-suave">
            Este mes llevas {gramos(mes)}.
          </p>
        )}
      </div>

      <div className="barra-accion barra-accion-baja">
        {error && (
          <p className="aviso mb-3 text-sm" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-lg w-full"
          onClick={() => void guardar()}
          disabled={guardando}
        >
          {guardando ? 'Guardando…' : `Anotar ${gramos(g)}`}
        </button>
      </div>
    </>
  )
}

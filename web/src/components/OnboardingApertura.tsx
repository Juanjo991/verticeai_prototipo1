import { useState, type ReactNode } from 'react'
import { Icono } from './Icono'
import { CampoNumero } from './Campo'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'

type PasoOnboarding = 'bienvenida' | 'bolsillo' | 'ahorro' | 'stock' | 'cerrar'

interface OnboardingAperturaProps {
  onCompletar: (datos: {
    bolsillo_clp: number | null
    ahorro_clp: number | null
    stock_gramos: number | null
    stock_costo_clp: number | null
    cerrar: true
  }) => Promise<void>
}

export function OnboardingApertura({ onCompletar }: OnboardingAperturaProps) {
  const [paso, setPaso] = useState<PasoOnboarding>('bienvenida')
  const [bolsillo, setBolsillo] = useState('')
  const [sinBolsillo, setSinBolsillo] = useState(false)
  const [ahorro, setAhorro] = useState('')
  const [sinAhorro, setSinAhorro] = useState(false)
  const [stock, setStock] = useState('')
  const [costo, setCosto] = useState('')
  const [sinPar, setSinPar] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const PASOS_ORDEN: PasoOnboarding[] = ['bienvenida', 'bolsillo', 'ahorro', 'stock', 'cerrar']
  const indicePaso = PASOS_ORDEN.findIndex((p) => p === paso)

  function pasoSiguiente() {
    if (indicePaso < PASOS_ORDEN.length - 1) {
      setPaso(PASOS_ORDEN[indicePaso + 1])
      setError('')
    }
  }

  function pasoAnterior() {
    if (indicePaso > 0) {
      setPaso(PASOS_ORDEN[indicePaso - 1])
      setError('')
    }
  }

  async function manejarGuardar() {
    if (paso === 'bolsillo') {
      if (!sinBolsillo && (!bolsillo.trim() || Number(bolsillo) < 0)) {
        setError('Escribe un monto válido o marca "No lo sé".')
        return
      }
    }
    if (paso === 'ahorro') {
      if (!sinAhorro && (!ahorro.trim() || Number(ahorro) < 0)) {
        setError('Escribe un monto válido o marca "No lo sé".')
        return
      }
    }
    if (paso === 'stock') {
      if (!sinPar) {
        const g = Number(stock)
        const c = Number(costo)
        if (!stock.trim() || !costo.trim() || g < 0 || c < 0) {
          setError('Completa gramos y costo (ambos ≥ 0) o marca "No lo sé".')
          return
        }
        if (g === 0 && c !== 0) {
          setError('Si no hay gramos, el costo debe ser 0.')
          return
        }
        if (g > 0 && c === 0) {
          setError('El costo debe ser > 0 si hay gramos.')
          return
        }
      }
    }
    if (paso === 'cerrar') {
      setGuardando(true)
      setError('')
      try {
        await onCompletar({
          bolsillo_clp: sinBolsillo ? null : Number(bolsillo || 0),
          ahorro_clp: sinAhorro ? null : Number(ahorro || 0),
          stock_gramos: sinPar ? null : Number(stock || 0),
          stock_costo_clp: sinPar ? null : Number(costo || 0),
          cerrar: true,
        })
      } catch (ex) {
        setError(ex instanceof Error ? ex.message : 'No pude guardar la apertura.')
      } finally {
        setGuardando(false)
      }
      return
    }
    pasoSiguiente()
  }

  function renderPaso(): ReactNode {
    switch (paso) {
      case 'bienvenida':
        return (
          <div className="space-y-rhythm text-center">
            <div className="mt-4">
              <Icono nombre="billetera" tamano={64} className="mx-auto text-[var(--signal)]" />
            </div>
            <h2 className="titulo text-2xl">Bienvenido a Vértice</h2>
            <p className="text-[var(--ink-muted)] max-w-prose mx-auto">
              Vamos a cargar la primera carga de datos con la que vas a empezar a trabajar.
              Solo 4 pasos rápidos.
              Si no sabes un dato ahora, márcalo como pendiente y lo completas después.
              <br /><br />
              <strong>Advertencia: para poder vender necesitas el stock y su costo.</strong>
              Sin esos datos no podrás hacer ventas.
            </p>
            <div className="fila" style={{ justifyContent: 'center' }}>
              <p className="etiqueta">Hoy</p>
              <p className="num font-semibold">{getHoyNegocio()}</p>
            </div>
          </div>
        )

      case 'bolsillo':
        return (
          <div className="space-y-rhythm max-w-prose mx-auto">
            <h2 className="titulo text-2xl text-center">¿Cuánto tienes en tu bolsillo?</h2>
            <p className="text-[var(--ink-muted)] text-center">
              Esto es tu plat: efectivo, tarjetas, billeteras digitales. Es el dinero que utilizas a diario.
            </p>
            <CampoNumero
              id="onb-bolsillo"
              etiqueta="Bolsillo"
              valor={bolsillo}
              onValor={(v) => { setBolsillo(v); setError(''); }}
              placeholder="Ej: 50000"
              ayuda="Si no lo sabes, marca la casilla de abajo."
            />
            <label className="flex items-center gap-2 text-sm text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={sinBolsillo}
                onChange={(e) => { setSinBolsillo(e.target.checked); setError(''); }}
              />
              No lo sé todavía
            </label>
          </div>
        )

      case 'ahorro':
        return (
          <div className="space-y-rhythm max-w-prose mx-auto">
            <h2 className="titulo text-2xl text-center">¿Cuánto tienes en el ahorro?</h2>
            <p className="text-[var(--ink-muted)] text-center">
              La plata que tienes guardada, quieta, para imprevistos o metas.
            </p>
            <CampoNumero
              id="onb-ahorro"
              etiqueta="Ahorro"
              valor={ahorro}
              onValor={(v) => { setAhorro(v); setError(''); }}
              placeholder="Ej: 30000"
              ayuda="Si no lo sabes, marca la casilla de abajo."
            />
            <label className="flex items-center gap-2 text-sm text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={sinAhorro}
                onChange={(e) => { setSinAhorro(e.target.checked); setError(''); }}
              />
              No lo sé todavía
            </label>
          </div>
        )

      case 'stock':
        return (
          <div className="space-y-rhythm max-w-prose mx-auto">
            <h2 className="titulo text-2xl text-center">Stock y su costo</h2>
            <p className="text-[var(--ink-muted)] text-center">
              <strong>Advertencia: para poder vender necesitas este dato.</strong> Gramos que tienes y lo que pagaste por ellos (no el precio de venta).
            </p>
            <CampoNumero
              id="onb-stock"
              etiqueta="Stock (gramos)"
              valor={stock}
              onValor={(v) => { setStock(v); setError(''); }}
              placeholder="Ej: 2000"
              ayuda="Gramos totales de tabaco que tienes hoy."
            />
            <CampoNumero
              id="onb-costo"
              etiqueta="Costo del stock ($)"
              valor={costo}
              onValor={(v) => { setCosto(v); setError(''); }}
              placeholder="Ej: 18000"
              ayuda="Lo que pagaste por esos gramos."
            />
            <label className="flex items-center gap-2 text-sm text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={sinPar}
                onChange={(e) => { setSinPar(e.target.checked); setError(''); }}
              />
              No lo sé todavía (stock y costo)
            </label>
            {!sinPar && (
              <p className="text-xs text-[var(--ink-muted)] text-center">
                Stock: {clp(Number(stock || 0))} · Costo: {clp(Number(costo || 0))}
              </p>
            )}
          </div>
        )

      case 'cerrar':
        const bolsilloVal = sinBolsillo ? null : Number(bolsillo || 0)
        const ahorroVal = sinAhorro ? null : Number(ahorro || 0)
        const stockVal = sinPar ? null : Number(stock || 0)
        const costoVal = sinPar ? null : Number(costo || 0)
        const completa = bolsilloVal !== null && ahorroVal !== null && stockVal !== null && costoVal !== null
        return (
          <div className="space-y-rhythm max-w-prose mx-auto">
            <h2 className="titulo text-2xl text-center">Resumen de la apertura</h2>
            <dl className="space-y-2 text-sm">
              <div className="fila">
                <dt>Bolsillo</dt>
                <dd className="num">{bolsilloVal !== null ? clp(bolsilloVal) : 'Pendiente'}</dd>
              </div>
              <div className="fila">
                <dt>Ahorro</dt>
                <dd className="num">{ahorroVal !== null ? clp(ahorroVal) : 'Pendiente'}</dd>
              </div>
              <div className="fila">
                <dt>Stock</dt>
                <dd className="num">{stockVal !== null ? `${stockVal} g` : 'Pendiente'}</dd>
              </div>
              <div className="fila">
                <dt>Costo stock</dt>
                <dd className="num">{costoVal !== null ? clp(costoVal) : 'Pendiente'}</dd>
              </div>
            </dl>
            {!completa && (
              <p className="aviso text-center">
                Faltan datos. Puedes cerrar y completarlos después, pero
                <strong>no podrás vender</strong> hasta tener stock y costo.
              </p>
            )}
          </div>
        )
    }
  }

  return (
    <div className="aparece pb-28">
      <header className="fila">
        {paso !== 'bienvenida' && (
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={pasoAnterior}
            aria-label="Atrás"
          >
            <Icono nombre="atras" tamano={18} />
          </button>
        )}
        <p className="etiqueta">Primera carga</p>
      </header>

      <main className="mt-6 flex-1">
        {renderPaso()}
        {error && (
          <p className="aviso mt-4 text-sm text-center" role="alert">
            {error}
          </p>
        )}
      </main>

      <footer className="sticky bottom-0 mt-6 border-t border-[var(--linea)] bg-[var(--paper)] py-3 px-4">
        {paso === 'bienvenida' ? (
          <button
            className="btn btn-primary btn-lg w-full"
            onClick={pasoSiguiente}
          >
            Empezar
          </button>
        ) : paso === 'cerrar' ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              className="btn btn-ghost btn-lg"
              onClick={pasoAnterior}
            >
              Atrás
            </button>
            <button
              className="btn btn-primary btn-lg"
              onClick={manejarGuardar}
              disabled={guardando}
            >
              {guardando ? 'Guardando…' : 'Guardar y cerrar'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              className="btn btn-ghost btn-lg"
              onClick={pasoAnterior}
            >
              Atrás
            </button>
            <button
              className="btn btn-primary btn-lg"
              onClick={manejarGuardar}
              disabled={guardando}
            >
              Siguiente
            </button>
          </div>
        )}
      </footer>
    </div>
  )
}
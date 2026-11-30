import { useState, useEffect } from 'react'
import { Icono } from './Icono'
import { HttpError } from '../api'
import { CampoNumero, CampoTexto, SelectorFecha } from './Campo'
import { ChipSelector } from './ChipSelector'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'

type CategoriaIngreso = 'trabajo' | 'regalo' | 'otro'

const CATEGORIAS_INGRESO: { value: CategoriaIngreso; label: string }[] = [
  { value: 'trabajo', label: 'Trabajo' },
  { value: 'regalo', label: 'Regalo' },
  { value: 'otro', label: 'Otro' },
]

const AYUDAS_INGRESO: Record<CategoriaIngreso, string> = {
  trabajo: 'Sueldo, freelance, honorarios.',
  regalo: 'Dinero recibido como regalo.',
  otro: 'Nombre libre (máx. 40 caracteres).',
}

interface ModalIngresoPersonalProps {
  abierto: boolean
  onCerrar: () => void
  onConfirmar: (datos: {
    tipo: CategoriaIngreso
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }) => Promise<void>
}

export function ModalIngresoPersonal({
  abierto,
  onCerrar,
  onConfirmar,
}: ModalIngresoPersonalProps) {
  const [categoria, setCategoria] = useState<CategoriaIngreso>('trabajo')
  const [categoriaDetalle, setCategoriaDetalle] = useState('')
  const [monto, setMonto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (abierto) {
      setCategoria('trabajo')
      setCategoriaDetalle('')
      setMonto('')
      setNota('')
      setFecha(getHoyNegocio())
      setError('')
    }
  }, [abierto])

  const montoNum = Number(monto)
  const valido = montoNum > 0 && !cargando && !(categoria === 'otro' && !categoriaDetalle.trim())

  async function manejarConfirmar() {
    if (!valido) return
    setCargando(true)
    setError('')
    try {
      await onConfirmar({
        tipo: categoria,
        categoria_detalle: categoria === 'otro' ? categoriaDetalle.trim() : undefined,
        monto_clp: montoNum,
        fecha,
        nota: nota.trim() || undefined,
      })
      onCerrar()
    } catch (ex) {
      setError(
        ex instanceof HttpError
          ? ex.message
          : 'No pude guardar el ingreso.',
      )
    } finally {
      setCargando(false)
    }
  }

  if (!abierto) return null

  return (
    <>
      <div
        className="modal-overlay"
        onClick={onCerrar}
        aria-hidden="true"
      />
      <div className="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="ingreso-titulo">
        <div className="bottom-sheet-handle" />
        <header className="bottom-sheet-header">
          <h2 id="ingreso-titulo" className="titulo text-lg">
            Ingreso personal
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            className="boton-ghost btn-icon"
            aria-label="Cerrar"
          >
            <Icono nombre="cerrar" tamano={20} />
          </button>
        </header>
        <div className="bottom-sheet-content space-y-rhythm">
          <section>
            <p className="etiqueta mb-2">Categoría</p>
            <ChipSelector<CategoriaIngreso>
              items={CATEGORIAS_INGRESO}
              selected={categoria}
              onSelect={setCategoria}
              className="gap-2"
              chipClassName="text-sm px-3 py-2 border-2 border-[var(--linea)] bg-transparent"
              activeClassName="chip-activo bg-[var(--positive)] text-white border-[var(--positive)]"
              ariaLabel="Categoría de ingreso"
            />
            {categoria === 'otro' && (
              <CampoTexto
                id="modal-ingreso-categoria-detalle"
                etiqueta="Nombre de la categoría"
                valor={categoriaDetalle}
                onValor={setCategoriaDetalle}
                placeholder="Ej: venta usados, premio"
                ayuda="Así aparece en la billetera y reportes. Máx. 40 caracteres."
                autoFocus={true}
              />
            )}
            {categoria !== 'otro' && (
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{AYUDAS_INGRESO[categoria]}</p>
            )}
          </section>

          <section>
            <p className="etiqueta mb-2">Monto</p>
            <CampoNumero
              id="modal-ingreso-monto"
              etiqueta="Monto"
              valor={monto}
              onValor={setMonto}
              placeholder="0"
              ayuda="Ej: 50000"
              min={1}
              grande={true}
              error={montoNum > 0 && montoNum > 999999999 ? 'Monto muy alto' : undefined}
            />
          </section>

          <section>
            <p className="etiqueta mb-2">Nota (opcional)</p>
            <CampoTexto
              id="modal-ingreso-nota"
              etiqueta="Nota"
              valor={nota}
              onValor={setNota}
              placeholder="Detalle adicional..."
              ayuda="Máx. 200 caracteres."
            />
          </section>

          <SelectorFecha
            valor={fecha}
            onCambio={setFecha}
          />

          {error && (
            <div className="aviso" role="alert">
              {error}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCerrar}
              className="btn btn-ghost btn-lg"
              disabled={cargando}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={manejarConfirmar}
              className="btn btn-primary btn-lg"
              disabled={!valido || cargando}
            >
              {cargando ? 'Guardando…' : `Guardar ingreso · ${clp(montoNum || 0)}`}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
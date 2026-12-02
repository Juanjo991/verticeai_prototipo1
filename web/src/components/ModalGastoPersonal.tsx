import { useState, useEffect } from 'react'
import { Hoja } from './Hoja'
import { HttpError } from '../api'
import { CampoNumero, CampoTexto, SelectorFecha } from './Campo'
import { ChipSelector } from './ChipSelector'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'

type CategoriaGasto = 'comida' | 'ocio' | 'salud' | 'ropa' | 'otro'

const CATEGORIAS_GASTO: { value: CategoriaGasto; label: string }[] = [
  { value: 'comida', label: 'Comida' },
  { value: 'ocio', label: 'Ocio' },
  { value: 'salud', label: 'Salud' },
  { value: 'ropa', label: 'Ropa' },
  { value: 'otro', label: 'Otro' },
]

const AYUDAS: Record<CategoriaGasto, string> = {
  comida: 'Almuerzo, café, snacks, delivery.',
  ocio: 'Cine, streaming, videojuegos, salidas.',
  salud: 'Médico, farmacia, seguros, gimnasio.',
  ropa: 'Calzado, prendas, accesorios.',
  otro: 'Nombre libre (máx. 40 caracteres).',
}

interface ModalGastoPersonalProps {
  abierto: boolean
  onCerrar: () => void
  onConfirmar: (datos: {
    categoria: CategoriaGasto
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }) => Promise<void>
}

export function ModalGastoPersonal({
  abierto,
  onCerrar,
  onConfirmar,
}: ModalGastoPersonalProps) {
  const [categoria, setCategoria] = useState<CategoriaGasto>('comida')
  const [categoriaDetalle, setCategoriaDetalle] = useState('')
  const [monto, setMonto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (abierto) {
      setCategoria('comida')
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
        categoria,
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
          : 'No pude guardar el gasto.',
      )
    } finally {
      setCargando(false)
    }
  }

  return (
    <Hoja
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Gasto personal"
      idTitulo="gasto-titulo"
    >
      <div className="space-y-rhythm">
          <section>
            <p className="etiqueta mb-2">Categoría</p>
            <ChipSelector<CategoriaGasto>
              items={CATEGORIAS_GASTO}
              selected={categoria}
              onSelect={setCategoria}
              className="gap-2"
              chipClassName="chip text-sm px-3"
              ariaLabel="Categoría de gasto"
            />
            {categoria === 'otro' && (
              <CampoTexto
                id="modal-gasto-categoria-detalle"
                etiqueta="Nombre de la categoría"
                valor={categoriaDetalle}
                onValor={setCategoriaDetalle}
                placeholder="Ej: pesas, pocillos, permisos"
                ayuda="Así aparece en la billetera y reportes. Máx. 40 caracteres."
                autoFocus={true}
              />
            )}
            {categoria !== 'otro' && (
              <p className="mt-1 text-xs tinta-suave">{AYUDAS[categoria]}</p>
            )}
          </section>

          <section>
            <CampoNumero
              id="modal-gasto-monto"
              etiqueta="Monto"
              valor={monto}
              onValor={setMonto}
              placeholder="0"
              ayuda="Ej: 15000"
              min={1}
              grande={true}
              error={montoNum > 0 && montoNum > 999999999 ? 'Monto muy alto' : undefined}
            />
          </section>

          <section>
            <CampoTexto
              id="modal-gasto-nota"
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
              {cargando ? 'Guardando…' : `Guardar gasto · ${clp(montoNum || 0)}`}
            </button>
          </div>
      </div>
    </Hoja>
  )
}
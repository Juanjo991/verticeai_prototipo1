import { useState, useEffect } from 'react'
import { Hoja } from './Hoja'
import { HttpError } from '../api'
import { CampoNumero, CampoTexto, SelectorFecha } from './Campo'
import { SelectorCategoria } from './SelectorCategoria'
import { comoGasto } from '../categorias'
import type { Categoria } from '../types'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'

interface ModalGastoPersonalProps {
  abierto: boolean
  onCerrar: () => void
  onConfirmar: (datos: {
    categoria: string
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
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [monto, setMonto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (abierto) {
      setCategoria(null)
      setMonto('')
      setNota('')
      setFecha(getHoyNegocio())
      setError('')
    }
  }, [abierto])

  const montoNum = Number(monto)
  const valido = montoNum > 0 && !cargando && categoria !== null

  async function manejarConfirmar() {
    if (!valido || !categoria) return
    setCargando(true)
    setError('')
    try {
      await onConfirmar({
        ...comoGasto(categoria),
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
          <SelectorCategoria
            ambito="personal"
            elegida={categoria}
            onElegir={setCategoria}
          />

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
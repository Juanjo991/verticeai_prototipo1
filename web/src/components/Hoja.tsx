import { useEffect, useRef, type ReactNode } from 'react'
import { Icono } from './Icono'

/**
 * Hoja inferior con <dialog> nativo: showModal trae Escape y foco atrapado
 * sin una dependencia. El fondo se cierra al tocar fuera de la hoja.
 */
export function Hoja({
  abierto,
  onCerrar,
  titulo,
  idTitulo,
  children,
}: {
  abierto: boolean
  onCerrar: () => void
  titulo: string
  idTitulo: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])

  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault()
        onCerrar()
      }}
      onClose={onCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar()
      }}
    >
      <div className="hoja-mango" aria-hidden="true" />
      <header className="hoja-cabecera">
        <h2 id={idTitulo} className="text-h3">
          {titulo}
        </h2>
        <button
          type="button"
          onClick={onCerrar}
          className="btn btn-icon btn-ghost"
          aria-label="Cerrar"
        >
          <Icono nombre="cerrar" tamano={20} />
        </button>
      </header>
      <div className="hoja-cuerpo">{children}</div>
    </dialog>
  )
}
